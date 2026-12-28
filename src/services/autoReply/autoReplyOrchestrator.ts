import { DeviceAutomationBridge } from '../automation/DeviceAutomationBridge.ts';
import { automationQueue } from '../automation/AutomationQueue.ts';
import {
  evaluateAgentActivation,
  loadAutoReplyPreferences,
  saveAutoReplyPreferences,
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
import {
  applyReplySignature,
  classifyMessageSafety,
  detectMessageLanguage,
} from './languageAndSafety.ts';
import { evaluateIncomingMessage, sanitizeMessageForStorage } from './ruleEngine.ts';
import {
  type AutoReplyLanguage,
  type AutoReplyLogEntry,
  type AutoReplyMode,
  type AutoReplyQuotaEntry,
  type AutoReplyRules,
  type DetectedAppCapabilitiesResponse,
  type DiagnosticTestResponse,
  type GenerateSmartReplyRequest,
  type GenerateSmartReplyResponse,
  type IncomingMessageEvent,
  type PerAppAutoReplyOverride,
  type ReplyFailureCategory,
  type SafetyClassificationResult,
} from '../../types/autoReply.ts';
import type {
  AutoReplyAgentStatus,
  MessagingDiagnosticsSnapshot,
  NativePermissionStatus,
} from '../automation/types.ts';

export interface AutoReplySnapshot {
  rules: AutoReplyRules;
  history: AutoReplyLogEntry[];
  processing: boolean;
  activeSender: string | null;
  nativeStatus: AutoReplyAgentStatus | null;
  permissionStatus: NativePermissionStatus | null;
  detectedCapabilities: DetectedAppCapabilitiesResponse | null;
  messagingDiagnostics: MessagingDiagnosticsSnapshot | null;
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
  private detectedCapabilities: DetectedAppCapabilitiesResponse | null = null;
  private messagingDiagnostics: MessagingDiagnosticsSnapshot | null = null;
  private activeFaizaPersonalityHint: string | null = null;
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
      detectedCapabilities: this.detectedCapabilities,
      messagingDiagnostics: this.messagingDiagnostics,
      quota: this.quota,
      lastError: this.lastError,
    };
  }

  private async syncRulesToNative(rules: AutoReplyRules = this.rules): Promise<void> {
    if (!DeviceAutomationBridge.isNativeAndroid()) return;
    const payload = buildNativeSyncPayload(rules, this.buildCustomInstruction() || '');
    await DeviceAutomationBridge.syncAutoReplyRules(payload).catch(() => undefined);
  }

  async refreshDiagnostics(): Promise<MessagingDiagnosticsSnapshot | null> {
    const diag = await DeviceAutomationBridge.getMessagingDiagnostics().catch(() => null);
    this.messagingDiagnostics = diag;
    this.emit();
    return diag;
  }

  async rebindNotificationListener(): Promise<{ ok: boolean; message: string }> {
    const res = await DeviceAutomationBridge.requestNotificationListenerRebind();
    await this.refreshDiagnostics();
    if (res.requested) {
      return { ok: true, message: 'Requested Android Notification Listener rebind.' };
    }
    return {
      ok: false,
      message: res.error || 'Could not rebind listener. Ensure Notification Access is enabled.',
    };
  }

  setActiveFaizaPersonalityHint(hint: string | null): void {
    this.activeFaizaPersonalityHint = hint ? String(hint).trim().slice(0, 120) : null;
  }

  private buildCustomInstruction(): string | undefined {
    const parts: string[] = [];
    if (this.rules.preserveActiveFaizaPersonality && this.activeFaizaPersonalityHint) {
      parts.push(`Match active FAIZA persona: ${this.activeFaizaPersonalityHint}`);
    }
    if (this.rules.customPersonalityPrompt?.trim()) {
      parts.push(this.rules.customPersonalityPrompt.trim());
    }
    if (parts.length === 0) return undefined;
    return parts.join(' | ').slice(0, 400);
  }

  async inspectActiveNotificationCapabilities(): Promise<DetectedAppCapabilitiesResponse> {
    const res = await DeviceAutomationBridge.getDetectedAppCapabilities();
    this.detectedCapabilities = res;
    this.emit();
    return res;
  }

  async grantConsent(): Promise<AutoReplyRules> {
    return this.updateRules({
      consentAccepted: true,
      consentAcceptedAt: Date.now(),
    });
  }

  async revokeConsent(): Promise<void> {
    await this.updateRules({
      consentAccepted: false,
      consentAcceptedAt: undefined,
      masterEnabled: false,
    });
    if (DeviceAutomationBridge.isNativeAndroid()) {
      await DeviceAutomationBridge.stopAutoReplyAgent();
    }
    this.nativeStatus = await DeviceAutomationBridge.getAutoReplyStatus().catch(() => this.nativeStatus);
    this.emit();
  }

  async previewReply(input: {
    appId: string;
    sender: string;
    messageText: string;
  }): Promise<GenerateSmartReplyResponse> {
    const app = resolveAppByPackage(
      input.appId === 'whatsapp'
        ? 'com.whatsapp'
        : input.appId === 'whatsapp_business'
          ? 'com.whatsapp.w4b'
          : input.appId === 'telegram'
            ? 'org.telegram.messenger'
            : input.appId === 'messenger'
              ? 'com.facebook.orca'
              : input.appId === 'instagram'
                ? 'com.instagram.android'
                : input.appId === 'signal'
                  ? 'org.thoughtcrime.securesms'
                  : input.appId === 'imo'
                    ? 'com.imo.android.imoim'
                    : ''
    );
    const reqPayload: GenerateSmartReplyRequest = {
      appId: app.id,
      appName: app.name,
      packageName: app.primaryPackage,
      sender: input.sender.trim() || 'Contact',
      messageText: input.messageText.trim(),
      isGroup: false,
      language: this.rules.language,
      autoMatchLanguage: this.rules.autoMatchLanguage,
      personality: this.rules.personality,
      replyTone: this.rules.replyTone,
      replyLength: this.rules.replyLength,
      contextWindowSize: this.rules.contextWindowSize,
      signatureEnabled: this.rules.signatureEnabled,
      signatureText: this.rules.signatureText,
      allowSavageMode: this.rules.allowSavageMode,
      customInstruction: this.buildCustomInstruction(),
      preferredProvider: this.rules.providerSettings.primaryProvider,
      secondaryProvider: this.rules.providerSettings.secondaryProvider,
      fallbackChain: this.rules.providerSettings.fallbackChain,
      aiFallbackEnabled: this.rules.aiFallbackEnabled,
      timeoutMs: this.rules.providerSettings.timeoutMs,
      retryAttempts: this.rules.providerSettings.retryAttempts,
    };
    return autoReplyClient.generateReply(reqPayload);
  }

  async classifySafetyPreview(input: {
    sender?: string;
    messageText: string;
  }): Promise<{ safety: SafetyClassificationResult; detectedLanguage: AutoReplyLanguage }> {
    try {
      return await autoReplyClient.classifySafety(input);
    } catch {
      return {
        safety: classifyMessageSafety(input.sender || '', input.messageText),
        detectedLanguage: detectMessageLanguage(input.messageText, this.rules.language),
      };
    }
  }

  async runDiagnosticTest(): Promise<DiagnosticTestResponse> {
    try {
      return await autoReplyClient.runDiagnosticTest();
    } catch {
      // Honest offline fallback: only test local pure checks and report backend unreachable
      const t0 = Date.now();
      const otpCheck = classifyMessageSafety('BankAlert', 'Your OTP verification code is 482910. Do not share.');
      const safeCheck = classifyMessageSafety('Friend', 'Hey, are we meeting at 5pm?');
      const langBn = detectMessageLanguage('আমি এখন মিটিংয়ে আছি', 'english');
      const langBg = detectMessageLanguage('Vai kemon achen?', 'english');
      const checks = [
        {
          id: 'local_safety',
          label: 'Local OTP & Safety Classifier',
          ok: otpCheck.hardBlock && !safeCheck.hardBlock,
          detail: `OTP blocked: ${otpCheck.hardBlock ? 'YES' : 'NO'} · Safe passed: ${!safeCheck.hardBlock ? 'YES' : 'NO'}`,
          latencyMs: Date.now() - t0,
        },
        {
          id: 'local_language',
          label: 'Local Language Auto-Detection',
          ok: langBn === 'bangla' && langBg === 'banglish',
          detail: `Bangla -> ${langBn}, Banglish -> ${langBg}`,
          latencyMs: 1,
        },
        {
          id: 'backend_connectivity',
          label: 'Backend & AI Provider Health',
          ok: false,
          detail: 'Could not reach authenticated backend API (sign in or check connectivity).',
          latencyMs: Date.now() - t0,
        },
      ];
      const passed = checks.filter((c) => c.ok).length;
      return {
        ok: false,
        testedAt: new Date().toISOString(),
        checks,
        hasHealthyProvider: false,
        summary: `${passed}/${checks.length} checks passed (backend unreachable).`,
      };
    }
  }

  async setAutoReplyMode(mode: AutoReplyMode): Promise<AutoReplyRules> {
    const patch: Partial<AutoReplyRules> = { autoReplyMode: mode };
    if (mode === 'OFF') {
      patch.masterEnabled = false;
    } else if (mode === 'MANUAL_APPROVAL') {
      patch.manualApprovalMode = true;
      patch.replyMode = 'ai';
    } else if (mode === 'SMART_AUTO_REPLY') {
      patch.manualApprovalMode = false;
      patch.replyMode = 'ai';
    } else if (mode === 'CUSTOM_RULES') {
      patch.replyMode = 'custom_only';
    }
    return this.updateRules(patch);
  }

  async pauseAutomation(): Promise<void> {
    await this.updateRules({ globalAutomationPaused: true });
    this.lastError = 'Global automation paused. Auto-replies and task queue are held safely.';
    this.emit();
  }

  async resumeAutomation(): Promise<void> {
    await this.updateRules({ globalAutomationPaused: false });
    this.lastError = null;
    this.emit();
  }

  async setAppOverride(appId: string, override: PerAppAutoReplyOverride): Promise<AutoReplyRules> {
    const nextOverrides = {
      ...this.rules.perAppSettings,
      [appId]: {
        ...(this.rules.perAppSettings?.[appId] || {}),
        ...override,
      },
    };
    return this.updateRules({ perAppSettings: nextOverrides });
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
      const [perm, nativeSt, diag] = await Promise.all([
        DeviceAutomationBridge.getPermissionStatus().catch(() => null),
        DeviceAutomationBridge.getAutoReplyStatus().catch(() => null),
        DeviceAutomationBridge.getMessagingDiagnostics().catch(() => null),
      ]);
      this.permissionStatus = perm;
      this.nativeStatus = nativeSt;
      this.messagingDiagnostics = diag;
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
    void this.syncRulesToNative(this.rules);
    this.emit();
  }

  async updateRules(patch: Partial<AutoReplyRules>): Promise<AutoReplyRules> {
    const next = saveLocalRules({
      ...this.rules,
      ...patch,
      workingHours: patch.workingHours
        ? { ...this.rules.workingHours, ...patch.workingHours }
        : this.rules.workingHours,
      quietHours: patch.quietHours
        ? { ...this.rules.quietHours, ...patch.quietHours }
        : this.rules.quietHours,
      taskSettings: patch.taskSettings
        ? { ...this.rules.taskSettings, ...patch.taskSettings }
        : this.rules.taskSettings,
      providerSettings: patch.providerSettings
        ? { ...this.rules.providerSettings, ...patch.providerSettings }
        : this.rules.providerSettings,
      perAppSettings: patch.perAppSettings
        ? { ...this.rules.perAppSettings, ...patch.perAppSettings }
        : this.rules.perAppSettings,
    });
    this.rules = next;
    if (typeof patch.enableAccessibilityFallback === 'boolean') {
      const prefs = loadAutoReplyPreferences();
      if (prefs.requireAccessibilityFeature !== patch.enableAccessibilityFallback) {
        saveAutoReplyPreferences({
          ...prefs,
          requireAccessibilityFeature: patch.enableAccessibilityFallback,
        });
      }
    }
    this.emit();

    try {
      const saved = await autoReplyClient.saveRules(next);
      this.rules = saveLocalRules(saved.rules);
      this.lastError = null;
    } catch {
      // Local rules remain active
    }
    void this.syncRulesToNative(this.rules);
    this.emit();
    return this.rules;
  }

  async enableAgent(): Promise<{
    ok: boolean;
    needsWizard: boolean;
    needsConsent?: boolean;
    message?: string;
  }> {
    if (!this.rules.consentAccepted) {
      const msg = 'Explicit user consent is required before enabling Universal Auto Reply.';
      this.lastError = msg;
      this.emit();
      return { ok: false, needsWizard: false, needsConsent: true, message: msg };
    }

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
    const allowOtherCompatible =
      this.rules.allowOtherCompatibleApps || this.rules.enabledAppIds.includes('other');
    if (isNative) {
      const res = await DeviceAutomationBridge.startAutoReplyAgent({
        allowedPackages,
        requireAccessibility: this.rules.enableAccessibilityFallback,
        allowOtherCompatible,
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
    automationQueue.cancelAllActive('Master Kill Switch engaged.');
    await this.disableAgent(true);
    this.lastError = 'Master Kill Switch engaged. Auto Reply and queued tasks are completely stopped.';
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
        sender: event.isSensitive || evaluation.safety.hardBlock ? 'Protected Sender' : event.sender || 'Unknown',
        messagePreview: event.isSensitive || evaluation.safety.hardBlock ? '' : event.messagePreview,
        replyDraft: '',
        status: evaluation.status,
        failureCategory: evaluation.failureCategory,
        reason: evaluation.reason,
        retryEligible: evaluation.action === 'fail' && evaluation.failureCategory !== 'notification_content_hidden',
        notificationKey: event.notificationKey,
        mechanism: 'DRAFT_ONLY',
        isGroup: event.isGroup,
        detectedLanguage: evaluation.language,
        safetyLevel: evaluation.safety.level,
        safetyCategories: evaluation.safety.categories,
        pipelineStage: evaluation.safety.hardBlock ? 'safety_classified' : 'rules_evaluated',
        messageFingerprint: evaluation.messageFingerprint,
      });
      return;
    }

    this.processing = true;
    this.activeSender = event.sender || app.name;
    this.emit();

    let draftText = evaluation.customReplyText
      ? applyReplySignature(
          evaluation.customReplyText,
          this.rules.signatureEnabled,
          this.rules.signatureText
        )
      : '';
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
          contextWindowSize: this.rules.contextWindowSize,
          isGroup: event.isGroup,
          language: evaluation.language,
          autoMatchLanguage: this.rules.autoMatchLanguage,
          personality: evaluation.personality,
          replyTone: this.rules.replyTone,
          replyLength: this.rules.replyLength,
          signatureEnabled: this.rules.signatureEnabled,
          signatureText: this.rules.signatureText,
          allowSavageMode: this.rules.allowSavageMode,
          customInstruction: this.buildCustomInstruction(),
          preferredProvider: this.rules.providerSettings.primaryProvider,
          secondaryProvider: this.rules.providerSettings.secondaryProvider,
          fallbackChain: this.rules.providerSettings.fallbackChain,
          aiFallbackEnabled: this.rules.aiFallbackEnabled,
          timeoutMs: this.rules.providerSettings.timeoutMs,
          retryAttempts: this.rules.providerSettings.retryAttempts,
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
            detectedLanguage: aiRes.detectedLanguage ?? evaluation.language,
            safetyLevel: aiRes.safetyClassification?.level ?? evaluation.safety.level,
            safetyCategories: aiRes.safetyClassification?.categories ?? evaluation.safety.categories,
            pipelineStage: 'ai_generated',
            messageFingerprint: evaluation.messageFingerprint,
          });
          return;
        }
        draftText = applyReplySignature(
          aiRes.replyText,
          this.rules.signatureEnabled,
          this.rules.signatureText
        );
        providerUsed = aiRes.provider;
        modelUsed = aiRes.model;
      }

      // Prefer official RemoteInput first; only use Accessibility fallback when explicitly enabled by the user
      const appInlineCapable =
        app.canSendInlineReply || (app.id === 'other' && this.rules.allowOtherCompatibleApps);
      const useRemoteInput = appInlineCapable && event.hasReplyAction;
      const useAccessibilityFallback = !useRemoteInput && this.rules.enableAccessibilityFallback;
      const canSendNow =
        (useRemoteInput || useAccessibilityFallback) &&
        !evaluation.requiresManualApproval &&
        this.rules.consentAccepted &&
        DeviceAutomationBridge.isNativeAndroid();

      if (!canSendNow) {
        const reason = !useRemoteInput && !useAccessibilityFallback
          ? !appInlineCapable
            ? `${app.name} supports notification detection only. Enable Accessibility Fallback or use Open App to send.`
            : 'Notification does not include an inline RemoteInput reply action. Enable Accessibility Fallback or send manually.'
          : !this.rules.consentAccepted
            ? 'Explicit user consent is required before sending automatic replies. Draft saved.'
            : evaluation.requiresManualApproval
              ? 'Manual approval mode saved this reply draft for your review.'
              : 'Android APK required to dispatch replies. Draft saved safely.';
        const failureCategory: ReplyFailureCategory = !useRemoteInput && !useAccessibilityFallback
          ? !appInlineCapable
            ? 'app_unsupported'
            : 'no_reply_action'
          : !this.rules.consentAccepted || evaluation.requiresManualApproval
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

      // Honor configured reply delay with emergency stop cancellation check
      const delaySec = Math.max(0, Math.min(120, Number(this.rules.replyDelaySeconds) || 0));
      if (delaySec > 0) {
        await new Promise((resolve) => setTimeout(resolve, delaySec * 1000));
        if (!this.rules.masterEnabled || this.rules.masterKillSwitch || !this.rules.consentAccepted) {
          await this.recordEntry({
            id: baseId,
            timestamp: new Date().toISOString(),
            appId: app.id,
            appName: app.name,
            packageName: event.packageName,
            sender: event.sender || 'Unknown',
            messagePreview: event.messagePreview,
            replyDraft: draftText,
            status: 'ignored',
            failureCategory: 'auto_reply_disabled',
            reason: 'Cancelled during reply delay because Auto Reply was stopped or Kill Switch was engaged.',
            retryEligible: false,
            notificationKey: event.notificationKey,
            mechanism: 'DRAFT_ONLY',
            providerUsed,
            modelUsed,
            isGroup: event.isGroup,
          });
          return;
        }
      }

      if (useRemoteInput) {
        // Attempt genuine official RemoteInput inline reply first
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
          return;
        }
        // If RemoteInput failed solely because no action was available and fallback is enabled, try Accessibility
        if (
          this.rules.enableAccessibilityFallback &&
          (sendRes.failureCategory === 'no_reply_action' || sendRes.failureCategory === 'app_unsupported')
        ) {
          const accRes = await DeviceAutomationBridge.sendAutoReplyViaAccessibility(
            event.notificationKey,
            event.packageName,
            draftText
          );
          if (accRes.sent && accRes.verified === true) {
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
              reason: 'Sent via Accessibility fallback (input cleared and verified).',
              retryEligible: false,
              notificationKey: event.notificationKey,
              mechanism: 'ACCESSIBILITY_FALLBACK',
              providerUsed,
              modelUsed,
              isGroup: event.isGroup,
            });
            return;
          }
          const accFail = (accRes.failureCategory as ReplyFailureCategory) || 'send_rejected';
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
            failureCategory: accFail,
            reason: accRes.error || 'Accessibility fallback could not send this reply.',
            retryEligible: accFail === 'permission_missing' || accFail === 'notification_access_disabled',
            notificationKey: event.notificationKey,
            mechanism: 'DRAFT_ONLY',
            providerUsed,
            modelUsed,
            isGroup: event.isGroup,
          });
          return;
        }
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
      } else {
        // Explicit opt-in Accessibility fallback path for IMO, TikTok & non-RemoteInput apps
        const accRes = await DeviceAutomationBridge.sendAutoReplyViaAccessibility(
          event.notificationKey,
          event.packageName,
          draftText
        );
        if (accRes.sent && accRes.verified === true) {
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
            reason: 'Sent via Accessibility fallback (input cleared and verified).',
            retryEligible: false,
            notificationKey: event.notificationKey,
            mechanism: 'ACCESSIBILITY_FALLBACK',
            providerUsed,
            modelUsed,
            isGroup: event.isGroup,
          });
        } else {
          const accFail = (accRes.failureCategory as ReplyFailureCategory) || 'send_rejected';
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
            failureCategory: accFail,
            reason: accRes.error || 'Accessibility fallback could not send this reply.',
            retryEligible: accFail === 'permission_missing' || accFail === 'notification_access_disabled',
            notificationKey: event.notificationKey,
            mechanism: 'DRAFT_ONLY',
            providerUsed,
            modelUsed,
            isGroup: event.isGroup,
          });
        }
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
    if (
      this.rules.enableAccessibilityFallback &&
      (res.failureCategory === 'no_reply_action' || res.failureCategory === 'app_unsupported')
    ) {
      const accRes = await DeviceAutomationBridge.sendAutoReplyViaAccessibility(
        entry.notificationKey,
        entry.packageName,
        replyText
      );
      if (accRes.sent && accRes.verified === true) {
        await this.recordEntry({
          ...entry,
          replyDraft: replyText,
          status: 'replied',
          failureCategory: undefined,
          reason: 'Approved and sent via Accessibility fallback (verified).',
          mechanism: 'ACCESSIBILITY_FALLBACK',
          retryEligible: false,
          timestamp: new Date().toISOString(),
        });
        return { ok: true, message: 'Reply sent via Accessibility fallback.' };
      }
      await this.recordEntry({
        ...entry,
        replyDraft: replyText,
        status: 'failed',
        failureCategory: (accRes.failureCategory as ReplyFailureCategory) || 'send_rejected',
        reason: accRes.error || 'Accessibility fallback could not send this reply.',
        mechanism: 'DRAFT_ONLY',
        retryEligible: false,
      });
      return { ok: false, message: accRes.error || 'Accessibility fallback failed.' };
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
      customInstruction: this.buildCustomInstruction(),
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

export function buildNativeSyncPayload(
  rules: AutoReplyRules,
  customInstruction = ''
): Record<string, unknown> {
  const allowOther = Boolean(rules.allowOtherCompatibleApps || rules.enabledAppIds.includes('other'));
  return {
    consentAccepted: rules.consentAccepted,
    masterKillSwitch: rules.masterKillSwitch,
    masterEnabled: rules.masterEnabled && !rules.globalAutomationPaused,
    masterAppAutomationEnabled: rules.masterAppAutomationEnabled,
    autoReplyMode: rules.autoReplyMode,
    paused: rules.globalAutomationPaused,
    globalAutomationPaused: rules.globalAutomationPaused,
    manualApprovalMode: rules.manualApprovalMode,
    // Send BOTH keys so older and newer Android APK builds stay 100% compatible
    allowOtherCompatible: allowOther,
    allowOtherCompatibleApps: allowOther,
    allowedPackages: getPackagesForEnabledAppIds(rules.enabledAppIds),
    language: rules.language,
    autoMatchLanguage: rules.autoMatchLanguage,
    personality: rules.personality,
    allowSavageMode: rules.allowSavageMode,
    replyLength: rules.replyLength,
    contextWindowSize: rules.contextWindowSize,
    smartDelayEnabled: rules.smartDelayEnabled,
    sensitiveMessageApproval: rules.sensitiveMessageApproval,
    financialProtectionEnabled: rules.financialProtectionEnabled,
    signatureEnabled: rules.signatureEnabled,
    signatureText: rules.signatureText,
    customInstruction,
    ignoreGroupChats: rules.ignoreGroupChats,
    ignoreOtpAndSecurity: rules.ignoreOtpAndSecurity,
    ignoreSpamAndSuspicious: rules.ignoreSpamAndSuspicious,
    preventAutomatedLoops: rules.preventAutomatedLoops,
    preventDuplicateReplies: rules.preventDuplicateReplies,
    cooldownSeconds: rules.cooldownSeconds,
    replyDelaySeconds: rules.replyDelaySeconds,
    maxRepliesPerConversation: rules.maxRepliesPerConversation,
    // Nested format expected by FaizaAutoReplyService.kt
    workingHours: {
      enabled: rules.workingHours.enabled,
      startHour: rules.workingHours.startHour,
      startMinute: rules.workingHours.startMinute,
      endHour: rules.workingHours.endHour,
      endMinute: rules.workingHours.endMinute,
      days: [...rules.workingHours.days],
    },
    quietHours: {
      enabled: rules.quietHours.enabled,
      startHour: rules.quietHours.startHour,
      startMinute: rules.quietHours.startMinute,
      endHour: rules.quietHours.endHour,
      endMinute: rules.quietHours.endMinute,
      days: [...rules.quietHours.days],
    },
    // Flat format kept for backward compatibility
    workingHoursEnabled: rules.workingHours.enabled,
    workingStartHour: rules.workingHours.startHour,
    workingStartMinute: rules.workingHours.startMinute,
    workingEndHour: rules.workingHours.endHour,
    workingEndMinute: rules.workingHours.endMinute,
    workingDaysCsv: rules.workingHours.days.join(','),
    quietHoursEnabled: rules.quietHours.enabled,
    quietStartHour: rules.quietHours.startHour,
    quietStartMinute: rules.quietHours.startMinute,
    quietEndHour: rules.quietHours.endHour,
    quietEndMinute: rules.quietHours.endMinute,
    quietDaysCsv: rules.quietHours.days.join(','),
  };
}

export const autoReplyOrchestrator = new AutoReplyOrchestrator();
