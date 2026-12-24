import { DeviceAutomationBridge } from '../automation/DeviceAutomationBridge.ts';
import {
  evaluateAgentActivation,
  loadAutoReplyPreferences,
} from '../automation/permissionCenterEngine.ts';
import { autoReplyClient } from './autoReplyClient.ts';
import { getPackagesForEnabledAppIds, resolveAppByPackage } from './appRegistry.ts';
import {
  clearLocalAutoReplyLogs,
  loadLocalLogs,
  loadLocalRules,
  saveLocalLogs,
  saveLocalRules,
} from './autoReplyStore.ts';
import { evaluateIncomingMessage, sanitizeMessageForStorage } from './ruleEngine.ts';
import {
  type AutoReplyLogEntry,
  type AutoReplyQuotaEntry,
  type AutoReplyRules,
  type IncomingMessageEvent,
  type ReplyFailureCategory,
} from '../../types/autoReply.ts';
import type { AutoReplyAgentStatus, NativePermissionStatus } from '../automation/types.ts';

export interface AutoReplySnapshot {
  rules: AutoReplyRules;
  history: AutoReplyLogEntry[];
  processing: boolean;
  activeSender: string | null;
  nativeStatus: AutoReplyAgentStatus | null;
  permissionStatus: NativePermissionStatus | null;
  quota: {
    hasHealthyProvider: boolean;
    activeProviders: AutoReplyQuotaEntry[];
    summary: string;
  };
  lastError: string | null;
}

type Listener = (snapshot: AutoReplySnapshot) => void;

class AutoReplyOrchestrator {
  private rules: AutoReplyRules = loadLocalRules();
  private history: AutoReplyLogEntry[] = loadLocalLogs(this.rules.retentionDays);
  private processing = false;
  private activeSender: string | null = null;
  private nativeStatus: AutoReplyAgentStatus | null = null;
  private permissionStatus: NativePermissionStatus | null = null;
  private quota: AutoReplySnapshot['quota'] = {
    hasHealthyProvider: false,
    activeProviders: [],
    summary: 'Quota status not checked yet.',
  };
  private lastError: string | null = null;
  private listeners = new Set<Listener>();
  private initialized = false;

  init(): void {
    if (this.initialized || typeof window === 'undefined') return;
    this.initialized = true;
    window.addEventListener('faiza-incoming-message', this.handleIncomingWindowEvent as EventListener);
    window.addEventListener('faiza-auto-reply-revoked', this.handleRevokedEvent as EventListener);
    window.addEventListener('faiza-permissions-changed', this.handlePermissionsChangedEvent as EventListener);
    void this.refreshAll();
  }

  destroy(): void {
    if (!this.initialized || typeof window === 'undefined') return;
    this.initialized = false;
    window.removeEventListener('faiza-incoming-message', this.handleIncomingWindowEvent as EventListener);
    window.removeEventListener('faiza-auto-reply-revoked', this.handleRevokedEvent as EventListener);
    window.removeEventListener('faiza-permissions-changed', this.handlePermissionsChangedEvent as EventListener);
  }

  subscribe(fn: Listener): () => void {
    this.init();
    this.listeners.add(fn);
    fn(this.getSnapshot());
    return () => {
      this.listeners.delete(fn);
    };
  }

  getSnapshot(): AutoReplySnapshot {
    return {
      rules: this.rules,
      history: this.history,
      processing: this.processing,
      activeSender: this.activeSender,
      nativeStatus: this.nativeStatus,
      permissionStatus: this.permissionStatus,
      quota: this.quota,
      lastError: this.lastError,
    };
  }

  private emit(): void {
    const snap = this.getSnapshot();
    this.listeners.forEach((fn) => {
      try {
        fn(snap);
      } catch {
        // isolate subscriber errors
      }
    });
  }

  async refreshAll(): Promise<void> {
    try {
      const [perm, nativeSt] = await Promise.all([
        DeviceAutomationBridge.getPermissionStatus().catch(() => null),
        DeviceAutomationBridge.getAutoReplyStatus().catch(() => null),
      ]);
      this.permissionStatus = perm;
      this.nativeStatus = nativeSt;
    } catch {
      // ignore offline
    }

    try {
      const status = await autoReplyClient.getStatus();
      this.rules = saveLocalRules(status.rules);
      this.quota = status.quota;
      const histRes = await autoReplyClient.getHistory();
      this.history = saveLocalLogs(histRes.entries, this.rules.retentionDays);
      this.lastError = null;
    } catch {
      // Keep local sanitized state when offline or unauthenticated
    }
    this.emit();
  }

  async updateRules(patch: Partial<AutoReplyRules>): Promise<AutoReplyRules> {
    const next = saveLocalRules({
      ...this.rules,
      ...patch,
      workingHours: patch.workingHours
        ? { ...this.rules.workingHours, ...patch.workingHours }
        : this.rules.workingHours,
    });
    this.rules = next;
    this.emit();

    try {
      const saved = await autoReplyClient.saveRules(next);
      this.rules = saveLocalRules(saved.rules);
      this.lastError = null;
    } catch {
      // Local rules remain active
    }
    this.emit();
    return this.rules;
  }

  async enableAgent(): Promise<{ ok: boolean; needsWizard: boolean; message?: string }> {
    const perm = await DeviceAutomationBridge.getPermissionStatus();
    this.permissionStatus = perm;
    const isNative = DeviceAutomationBridge.isNativeAndroid();
    const prefs = loadAutoReplyPreferences();
    const evalResult = evaluateAgentActivation(perm, isNative, prefs);

    if (isNative && !evalResult.canActivate) {
      const msg = evalResult.summaryMessage || 'Grant required permissions first in the Setup Wizard.';
      this.lastError = msg;
      this.emit();
      return { ok: false, needsWizard: true, message: msg };
    }

    const allowedPackages = getPackagesForEnabledAppIds(this.rules.enabledAppIds);
    if (isNative) {
      const res = await DeviceAutomationBridge.startAutoReplyAgent({
        allowedPackages,
        requireAccessibility: false,
      });
      if (!res.started) {
        this.lastError = res.error || 'Could not start Android Auto Reply foreground service.';
        this.emit();
        return { ok: false, needsWizard: true, message: this.lastError };
      }
    }

    await this.updateRules({ masterEnabled: true, masterKillSwitch: false });
    this.nativeStatus = await DeviceAutomationBridge.getAutoReplyStatus().catch(() => this.nativeStatus);
    this.lastError = null;
    this.emit();
    return { ok: true, needsWizard: false };
  }

  async disableAgent(killSwitch = false): Promise<void> {
    if (DeviceAutomationBridge.isNativeAndroid()) {
      await DeviceAutomationBridge.stopAutoReplyAgent();
    }
    await this.updateRules({
      masterEnabled: false,
      masterKillSwitch: killSwitch ? true : this.rules.masterKillSwitch,
    });
    this.nativeStatus = await DeviceAutomationBridge.getAutoReplyStatus().catch(() => this.nativeStatus);
    this.processing = false;
    this.activeSender = null;
    this.emit();
  }

  async triggerKillSwitch(): Promise<void> {
    await this.disableAgent(true);
    this.lastError = 'Master Kill Switch engaged. Auto Reply is completely paused.';
    this.emit();
  }

  async releaseKillSwitch(): Promise<void> {
    await this.updateRules({ masterKillSwitch: false });
    this.lastError = null;
    this.emit();
  }

  private async recordEntry(entry: AutoReplyLogEntry): Promise<void> {
    const sanitized: AutoReplyLogEntry = {
      ...entry,
      messagePreview: sanitizeMessageForStorage(
        entry.messagePreview,
        entry.failureCategory === 'sensitive_message_blocked'
      ),
    };
    this.history = saveLocalLogs(
      [sanitized, ...this.history.filter((e) => e.id !== sanitized.id)],
      this.rules.retentionDays
    );
    this.emit();
    try {
      await autoReplyClient.recordHistory(sanitized);
    } catch {
      // preserved locally until next sync
    }
  }

  async processIncomingMessage(event: IncomingMessageEvent): Promise<void> {
    const evaluation = evaluateIncomingMessage({
      rules: this.rules,
      event,
      history: this.history,
    });

    const baseId = `ar_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const app = evaluation.app;

    if (evaluation.action === 'ignore' || evaluation.action === 'fail') {
      await this.recordEntry({
        id: baseId,
        timestamp: new Date().toISOString(),
        appId: app.id,
        appName: app.name,
        packageName: event.packageName,
        sender: event.isSensitive ? 'Protected Sender' : event.sender || 'Unknown',
        messagePreview: event.isSensitive ? '' : event.messagePreview,
        replyDraft: '',
        status: evaluation.status,
        failureCategory: evaluation.failureCategory,
        reason: evaluation.reason,
        retryEligible: evaluation.action === 'fail' && evaluation.failureCategory !== 'notification_content_hidden',
        notificationKey: event.notificationKey,
        mechanism: 'DRAFT_ONLY',
        isGroup: event.isGroup,
      });
      return;
    }

    this.processing = true;
    this.activeSender = event.sender || app.name;
    this.emit();

    let draftText = evaluation.customReplyText || '';
    let providerUsed: string | undefined;
    let modelUsed: string | undefined;

    try {
      if (evaluation.action === 'ai_reply' || !draftText) {
        const aiRes = await autoReplyClient.generateReply({
          appId: app.id,
          appName: app.name,
          packageName: event.packageName,
          sender: event.sender || 'Contact',
          messageText: event.messagePreview,
          contextMessages: event.contextMessages,
          isGroup: event.isGroup,
          language: evaluation.language,
          personality: evaluation.personality,
          allowSavageMode: this.rules.allowSavageMode,
        });

        if (!aiRes.ok || !aiRes.replyText) {
          await this.recordEntry({
            id: baseId,
            timestamp: new Date().toISOString(),
            appId: app.id,
            appName: app.name,
            packageName: event.packageName,
            sender: event.sender || 'Unknown',
            messagePreview: event.messagePreview,
            replyDraft: '',
            status: 'failed',
            failureCategory: aiRes.failureCategory || 'ai_generation_failed',
            reason: aiRes.reason || 'AI failed to generate a reply.',
            technicalDetails: aiRes.technicalDetails,
            retryEligible: aiRes.retryEligible !== false,
            notificationKey: event.notificationKey,
            mechanism: 'DRAFT_ONLY',
            isGroup: event.isGroup,
          });
          return;
        }
        draftText = aiRes.replyText;
        providerUsed = aiRes.provider;
        modelUsed = aiRes.model;
      }

      // If manual approval is required or inline sending is unsupported, save honestly as pending draft
      const canSendNow =
        app.canSendInlineReply &&
        event.hasReplyAction &&
        !evaluation.requiresManualApproval &&
        DeviceAutomationBridge.isNativeAndroid();

      if (!canSendNow) {
        const reason = !app.canSendInlineReply
          ? `${app.name} supports notification detection only. Reply saved as draft — use Open App to send.`
          : !event.hasReplyAction
            ? 'Notification does not include an inline RemoteInput reply action. Reply saved as draft.'
            : evaluation.requiresManualApproval
              ? 'Manual approval mode saved this reply draft for your review.'
              : 'Android APK required to dispatch inline replies. Draft saved safely.';
        const failureCategory: ReplyFailureCategory = !app.canSendInlineReply
          ? 'app_unsupported'
          : !event.hasReplyAction
            ? 'no_reply_action'
            : evaluation.requiresManualApproval
              ? 'manual_approval_required'
              : 'permission_missing';

        await this.recordEntry({
          id: baseId,
          timestamp: new Date().toISOString(),
          appId: app.id,
          appName: app.name,
          packageName: event.packageName,
          sender: event.sender || 'Unknown',
          messagePreview: event.messagePreview,
          replyDraft: draftText,
          status: 'pending',
          failureCategory,
          reason,
          retryEligible: true,
          notificationKey: event.notificationKey,
          mechanism: 'DRAFT_ONLY',
          providerUsed,
          modelUsed,
          isGroup: event.isGroup,
        });
        return;
      }

      // Attempt genuine official RemoteInput inline reply
      const sendRes = await DeviceAutomationBridge.sendAutoReplyInline(event.notificationKey, draftText);
      if (sendRes.sent) {
        await this.recordEntry({
          id: baseId,
          timestamp: new Date().toISOString(),
          appId: app.id,
          appName: app.name,
          packageName: event.packageName,
          sender: event.sender || 'Unknown',
          messagePreview: event.messagePreview,
          replyDraft: draftText,
          status: 'replied',
          reason: 'Dispatched via Android inline RemoteInput reply action.',
          retryEligible: false,
          notificationKey: event.notificationKey,
          mechanism: 'REMOTE_INPUT',
          providerUsed,
          modelUsed,
          isGroup: event.isGroup,
        });
      } else {
        const failCat = (sendRes.failureCategory as ReplyFailureCategory) || 'send_rejected';
        await this.recordEntry({
          id: baseId,
          timestamp: new Date().toISOString(),
          appId: app.id,
          appName: app.name,
          packageName: event.packageName,
          sender: event.sender || 'Unknown',
          messagePreview: event.messagePreview,
          replyDraft: draftText,
          status: 'failed',
          failureCategory: failCat,
          reason: sendRes.error || 'Inline reply dispatch was not confirmed by Android.',
          retryEligible: failCat === 'notification_access_disabled' || failCat === 'permission_missing',
          notificationKey: event.notificationKey,
          mechanism: 'DRAFT_ONLY',
          providerUsed,
          modelUsed,
          isGroup: event.isGroup,
        });
      }
    } finally {
      this.processing = false;
      this.activeSender = null;
      this.emit();
    }
  }

  async approveAndSendEntry(entry: AutoReplyLogEntry, editedText?: string): Promise<{ ok: boolean; message: string }> {
    const replyText = (editedText ?? entry.replyDraft).trim();
    if (!replyText) return { ok: false, message: 'Reply text is empty.' };
    if (!entry.notificationKey) {
      return { ok: false, message: 'Original notification key expired. Use Open App to send manually.' };
    }
    const res = await DeviceAutomationBridge.sendAutoReplyInline(entry.notificationKey, replyText);
    if (res.sent) {
      await this.recordEntry({
        ...entry,
        replyDraft: replyText,
        status: 'replied',
        failureCategory: undefined,
        reason: 'Approved and dispatched via Android inline RemoteInput.',
        mechanism: 'REMOTE_INPUT',
        retryEligible: false,
        timestamp: new Date().toISOString(),
      });
      return { ok: true, message: 'Reply dispatched via inline notification action.' };
    }
    await this.recordEntry({
      ...entry,
      replyDraft: replyText,
      status: 'failed',
      failureCategory: (res.failureCategory as ReplyFailureCategory) || 'send_rejected',
      reason: res.error || 'Inline reply could not be dispatched. Open App to reply manually.',
      mechanism: 'DRAFT_ONLY',
      retryEligible: false,
    });
    return { ok: false, message: res.error || 'Could not dispatch inline reply.' };
  }

  async retryEntry(entry: AutoReplyLogEntry): Promise<{ ok: boolean; message: string }> {
    if (entry.replyDraft && entry.notificationKey) {
      return this.approveAndSendEntry(entry);
    }
    // Re-run AI generation if the draft failed to generate earlier
    const app = resolveAppByPackage(entry.packageName);
    const aiRes = await autoReplyClient.generateReply({
      appId: app.id,
      appName: app.name,
      packageName: entry.packageName,
      sender: entry.sender,
      messageText: entry.messagePreview,
      isGroup: entry.isGroup,
      language: this.rules.language,
      personality: this.rules.personality,
      allowSavageMode: this.rules.allowSavageMode,
    });
    if (!aiRes.ok || !aiRes.replyText) {
      await this.recordEntry({
        ...entry,
        status: 'failed',
        failureCategory: aiRes.failureCategory || 'ai_generation_failed',
        reason: aiRes.reason || 'Retry failed.',
        technicalDetails: aiRes.technicalDetails,
        retryEligible: aiRes.retryEligible !== false,
      });
      return { ok: false, message: aiRes.reason || 'Retry failed.' };
    }
    await this.recordEntry({
      ...entry,
      replyDraft: aiRes.replyText,
      status: 'pending',
      failureCategory: entry.notificationKey ? 'manual_approval_required' : 'reply_action_expired',
      reason: 'Draft regenerated. Review and send via inline action or Open App.',
      providerUsed: aiRes.provider,
      modelUsed: aiRes.model,
      retryEligible: true,
    });
    return { ok: true, message: 'Draft regenerated.' };
  }

  async dismissEntry(id: string): Promise<void> {
    this.history = saveLocalLogs(
      this.history.map((e) => (e.id === id ? { ...e, dismissed: true } : e)),
      this.rules.retentionDays
    );
    this.emit();
    try {
      await autoReplyClient.dismissEntry(id);
    } catch {
      // ignore offline
    }
  }

  async openAppForEntry(entry: AutoReplyLogEntry): Promise<void> {
    const target = entry.packageName || resolveAppByPackage(entry.packageName).primaryPackage || entry.appName;
    if (!target) return;
    await DeviceAutomationBridge.launchApp(target);
  }

  async clearHistory(): Promise<void> {
    this.history = [];
    clearLocalAutoReplyLogs();
    this.emit();
    try {
      await autoReplyClient.clearHistory();
    } catch {
      // ignore offline
    }
  }

  private handleIncomingWindowEvent = (ev: Event) => {
    const custom = ev as CustomEvent<IncomingMessageEvent>;
    if (!custom.detail || !custom.detail.packageName) return;
    void this.processIncomingMessage(custom.detail);
  };

  private handleRevokedEvent = (ev: Event) => {
    const custom = ev as CustomEvent<{ reason?: string }>;
    this.rules = saveLocalRules({ ...this.rules, masterEnabled: false });
    this.lastError =
      custom.detail?.reason || 'A required permission was revoked. Universal Auto Reply stopped safely.';
    void this.refreshAll();
  };

  private handlePermissionsChangedEvent = () => {
    void this.refreshAll();
  };
}

export const autoReplyOrchestrator = new AutoReplyOrchestrator();
