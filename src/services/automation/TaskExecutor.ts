import { apiClient } from '../apiClient.ts';
import type { AutomationPlanResult } from '../automationPlannerService.ts';
import { AppLauncher } from './AppLauncher.ts';
import { evaluateAppCompatibility } from './AppCompatibilityEngine.ts';
import { AutomationPermissionManager } from './AutomationPermissionManager.ts';
import { ConfirmationManager } from './ConfirmationManager.ts';
import { ContactResolver } from './ContactResolver.ts';
import { mapNormalized1000ToDisplay } from './CoordinateMapper.ts';
import { DeviceAutomationBridge } from './DeviceAutomationBridge.ts';
import {
  DuplicateActionGuard,
  buildStructuredError,
  formatStructuredErrorMessage,
  withActionTimeout,
} from './ReliabilityEngine.ts';
import { resolveUiTarget } from './TargetResolver.ts';
import { TaskPlanner } from './TaskPlanner.ts';
import { TaskVerifier } from './TaskVerifier.ts';
import {
  isYouTubePlayerActive,
  pickBestYouTubeVideoElement,
  pickYouTubeSearchSuggestion,
  pickYouTubeSearchTrigger,
} from './youtubeAutomation.ts';
import type {
  AgentLifecycleState,
  AgentTaskSession,
  AgentTaskStep,
  AutomationErrorEntry,
  AutomationHistoryEntry,
  ContactCandidate,
  FloatingOrbVisualState,
} from './types.ts';

const HISTORY_KEY = 'faiza_automation_history_v1';
const ERRORS_KEY = 'faiza_automation_errors_v1';

function readStoredList<T>(key: string): T[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as T[]) : [];
  } catch {
    return [];
  }
}

function writeStoredList<T>(key: string, items: T[]) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, JSON.stringify(items));
  } catch {
    // ignore storage quota errors
  }
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function makeSessionId(): string {
  return `task_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

const CALC_BTN_MAP: Record<string, string[]> = {
  '+': ['plus', 'add', '+'],
  '-': ['minus', 'subtract', '−', '-'],
  '*': ['multiply', '×', '*', 'x'],
  '/': ['divide', '÷', '/'],
  '.': ['point', 'dot', '.'],
  '=': ['equals', 'equal', '='],
  '(': ['left parenthesis', '('],
  ')': ['right parenthesis', ')'],
};

export interface TaskExecutorHooks {
  onSpeak?: (text: string) => void;
  onInAppBrowserFallback?: (query: string) => void;
  onYouTubeFallback?: (query: string, autoPlay: boolean) => Promise<{ played?: boolean; count?: number } | void>;
}

class AutonomousTaskExecutor {
  private currentSession: AgentTaskSession | null = null;
  private listeners = new Set<(session: AgentTaskSession | null) => void>();
  private logListeners = new Set<() => void>();
  private history: AutomationHistoryEntry[] = readStoredList<AutomationHistoryEntry>(HISTORY_KEY);
  private errors: AutomationErrorEntry[] = readStoredList<AutomationErrorEntry>(ERRORS_KEY);
  private confirmationManager = new ConfirmationManager();
  private abortController: AbortController | null = null;
  private hooks: TaskExecutorHooks = {};

  setHooks(hooks: TaskExecutorHooks) {
    this.hooks = hooks;
  }

  subscribe(listener: (session: AgentTaskSession | null) => void): () => void {
    this.listeners.add(listener);
    listener(this.currentSession);
    return () => {
      this.listeners.delete(listener);
    };
  }

  subscribeLogs(listener: () => void): () => void {
    this.logListeners.add(listener);
    return () => {
      this.logListeners.delete(listener);
    };
  }

  getHistory(): AutomationHistoryEntry[] {
    return this.history;
  }

  getErrors(): AutomationErrorEntry[] {
    return this.errors;
  }

  clearLogs() {
    this.history = [];
    this.errors = [];
    writeStoredList(HISTORY_KEY, []);
    writeStoredList(ERRORS_KEY, []);
    this.logListeners.forEach((cb) => cb());
  }

  private recordFinishedSession(session: AgentTaskSession) {
    const entry: AutomationHistoryEntry = {
      id: session.id,
      command: session.command,
      taskTitle: session.taskTitle,
      targetApp: session.targetApp,
      state: session.state,
      statusText: session.statusText,
      startedAt: session.startedAt,
      finishedAt: session.finishedAt || new Date().toISOString(),
      stepCount: session.steps.length,
    };
    this.history = [entry, ...this.history.filter((h) => h.id !== entry.id)].slice(0, 40);
    writeStoredList(HISTORY_KEY, this.history);

    if (session.state === 'FAILED' && session.errorMessage) {
      const errEntry: AutomationErrorEntry = {
        id: `${session.id}_err`,
        command: session.command,
        targetApp: session.targetApp,
        error: session.errorMessage,
        timestamp: entry.finishedAt,
      };
      this.errors = [errEntry, ...this.errors].slice(0, 50);
      writeStoredList(ERRORS_KEY, this.errors);
    }
    this.logListeners.forEach((cb) => cb());
  }

  getSession(): AgentTaskSession | null {
    return this.currentSession;
  }

  getConfirmationManager(): ConfirmationManager {
    return this.confirmationManager;
  }

  private mapOrbState(state: AgentLifecycleState): FloatingOrbVisualState {
    switch (state) {
      case 'UNDERSTANDING':
      case 'OBSERVING':
      case 'ANALYZING':
      case 'PLANNING':
      case 'LOCATING_TARGET':
        return 'THINKING';
      case 'VALIDATING_ACTION':
      case 'EXECUTING':
      case 'VERIFYING':
      case 'CONTINUING':
      case 'WAITING_FOR_CONFIRMATION':
      case 'WAITING_FOR_PERMISSION':
        return 'EXECUTING';
      case 'COMPLETED':
        return 'SUCCESS';
      case 'FAILED':
        return 'ERROR';
      default:
        return 'IDLE';
    }
  }

  private emit(session: AgentTaskSession | null) {
    this.currentSession = session ? { ...session, steps: session.steps.map((s) => ({ ...s })) } : null;
    if (this.currentSession) {
      void DeviceAutomationBridge.setFloatingOrbState(
        this.mapOrbState(this.currentSession.state),
        this.currentSession.taskTitle
      );
      if (['COMPLETED', 'FAILED', 'CANCELLED'].includes(this.currentSession.state)) {
        this.recordFinishedSession(this.currentSession);
        setTimeout(() => {
          if (this.currentSession && ['COMPLETED', 'FAILED', 'CANCELLED'].includes(this.currentSession.state)) {
            void DeviceAutomationBridge.setFloatingOrbState('IDLE', '');
          }
        }, 2800);
      }
    } else {
      void DeviceAutomationBridge.setFloatingOrbState('IDLE', '');
    }
    this.listeners.forEach((cb) => cb(this.currentSession));
  }

  private updateSession(patch: Partial<AgentTaskSession>) {
    if (!this.currentSession) return;
    this.emit({
      ...this.currentSession,
      ...patch,
    });
  }

  private updateStep(stepIdx: number, patch: Partial<AgentTaskStep>) {
    if (!this.currentSession) return;
    const steps = this.currentSession.steps.map((s, idx) =>
      idx === stepIdx ? { ...s, ...patch } : s
    );
    this.emit({
      ...this.currentSession,
      steps,
    });
  }

  private setState(state: AgentLifecycleState, statusText: string) {
    this.updateSession({ state, statusText });
  }

  private speak(text: string) {
    if (!text.trim()) return;
    try {
      // Strictly route through centralized exclusive custom FAIZA voice hook; never native robotic TTS.
      this.hooks.onSpeak?.(text);
    } catch {
      // ignore speech errors
    }
  }

  clearSession() {
    if (
      this.currentSession &&
      [
        'EXECUTING',
        'VERIFYING',
        'OBSERVING',
        'ANALYZING',
        'LOCATING_TARGET',
        'VALIDATING_ACTION',
        'CONTINUING',
        'WAITING_FOR_CONFIRMATION',
        'WAITING_FOR_PERMISSION',
        'PLANNING',
        'UNDERSTANDING',
      ].includes(this.currentSession.state)
    ) {
      void this.stopTask('Dismissed by user');
    } else {
      this.emit(null);
    }
  }

  async stopTask(reason = 'Stopped by user.') {
    this.abortController?.abort();
    this.confirmationManager.cancelPending();
    await DeviceAutomationBridge.emergencyStop();
    if (this.currentSession) {
      const steps = this.currentSession.steps.map((s) =>
        s.status === 'RUNNING' || s.status === 'PENDING'
          ? { ...s, status: 'CANCELLED' as const, verificationNote: reason }
          : s
      );
      this.emit({
        ...this.currentSession,
        state: 'CANCELLED',
        statusText: reason,
        pendingConfirmation: null,
        steps,
        finishedAt: new Date().toISOString(),
      });
    }
  }

  private async ensureAccessibilityOrPrompt(
    signal: AbortSignal,
    reasonPrompt: string
  ): Promise<boolean> {
    let perm = await AutomationPermissionManager.getStatus();
    if (perm.accessibility && perm.accessibilityConnected) return true;

    while (!signal.aborted) {
      this.updateSession({
        state: 'WAITING_FOR_PERMISSION',
        statusText: 'Android Accessibility Service required',
        pendingConfirmation: {
          kind: 'grant_permission',
          permission: 'accessibility',
          title: 'Enable FAIZA Accessibility Service',
          explanation: reasonPrompt,
          buttonLabel: 'Open Accessibility Settings',
          voicePrompt:
            'Please turn on FAIZA Mobile Assistant in Android Accessibility Settings to continue.',
        },
      });
      this.speak(
        'Please turn on FAIZA Mobile Assistant in Android Accessibility Settings, then tap Retry.'
      );

      const decision = await this.confirmationManager.waitForConfirmation(
        this.currentSession!.pendingConfirmation!,
        signal
      );
      if (decision.outcome !== 'permission_retry') {
        return false;
      }
      perm = await AutomationPermissionManager.getStatus();
      if (perm.accessibility && perm.accessibilityConnected) {
        this.updateSession({ pendingConfirmation: null });
        return true;
      }
    }
    return false;
  }

  private async ensureContactsOrPrompt(signal: AbortSignal): Promise<boolean> {
    const check = await AutomationPermissionManager.ensurePermission('contacts');
    if (check.granted) return true;

    this.updateSession({
      state: 'WAITING_FOR_PERMISSION',
      statusText: 'Contacts permission required',
      pendingConfirmation: {
        kind: 'grant_permission',
        permission: 'contacts',
        title: 'Allow Contacts Access (On-Device Only)',
        explanation:
          'FAIZA searches your contacts strictly locally on this device to match the recipient name before opening WhatsApp.',
        buttonLabel: 'Grant Contacts Permission',
        voicePrompt: 'I need Contacts permission to find that contact on your phone.',
      },
    });
    this.speak('I need Contacts permission to look up that person on your phone.');

    const decision = await this.confirmationManager.waitForConfirmation(
      this.currentSession!.pendingConfirmation!,
      signal
    );
    if (decision.outcome !== 'permission_retry') return false;
    const retry = await AutomationPermissionManager.ensurePermission('contacts');
    this.updateSession({ pendingConfirmation: null });
    return retry.granted;
  }

  async runCommand(
    command: string,
    opts?: { precomputedPlan?: AutomationPlanResult; speakFeedback?: boolean }
  ): Promise<AgentTaskSession> {
    if (this.abortController) {
      this.abortController.abort();
      this.confirmationManager.cancelPending();
    }

    const controller = new AbortController();
    this.abortController = controller;
    const signal = controller.signal;

    const initialSession: AgentTaskSession = {
      id: makeSessionId(),
      command,
      taskTitle: command.slice(0, 64),
      targetApp: 'Android',
      state: 'UNDERSTANDING',
      statusText: 'Understanding command...',
      steps: [],
      pendingConfirmation: null,
      errorMessage: null,
      startedAt: new Date().toISOString(),
    };
    this.emit(initialSession);

    try {
      this.setState('PLANNING', 'Planning steps...');
      const plan = opts?.precomputedPlan || (await TaskPlanner.plan(command));
      if (signal.aborted) return this.currentSession!;

      const steps: AgentTaskStep[] = (
        plan.steps.length > 0
          ? plan.steps
          : [
              {
                actionType: plan.intentType,
                description: plan.taskTitle,
                target: plan.targetApp,
                requiresConfirmation: plan.requiresConfirmation,
              },
            ]
      ).map((st, idx) => ({
        id: `step_${idx}`,
        label: st.description,
        actionType: st.actionType,
        target: st.target,
        status: 'PENDING',
      }));

      this.updateSession({
        taskTitle: plan.taskTitle,
        targetApp: plan.targetApp,
        steps,
        statusText: plan.spokenAck,
      });

      const isNative = DeviceAutomationBridge.isNativeAndroid();

      if (plan.intentType === 'screen_explain') {
        await this.executeScreenExplain(plan, signal, opts?.speakFeedback);
        return this.currentSession!;
      }

      if (!isNative) {
        if (plan.intentType === 'browser_search' && plan.searchQuery) {
          this.hooks.onInAppBrowserFallback?.(plan.searchQuery);
          this.updateSession({
            state: 'COMPLETED',
            statusText: `Searched "${plan.searchQuery}" inside FAIZA Inbuilt Browser.`,
            finishedAt: new Date().toISOString(),
          });
          return this.currentSession!;
        }

        if (plan.intentType === 'youtube_search_play' && plan.searchQuery && this.hooks.onYouTubeFallback) {
          this.setState('EXECUTING', `Searching YouTube for "${plan.searchQuery}"...`);
          this.updateStep(0, { status: 'RUNNING' });
          const fallbackRes = await this.hooks.onYouTubeFallback(
            plan.searchQuery,
            Boolean(plan.autoPlay)
          );
          const summary =
            plan.autoPlay && fallbackRes?.played
              ? `Playing top YouTube result for "${plan.searchQuery}".`
              : `Opened YouTube search results for "${plan.searchQuery}".`;
          this.updateStep(0, { status: 'VERIFIED', verificationNote: summary });
          this.updateSession({
            state: 'COMPLETED',
            statusText: summary,
            spokenSummary: summary,
            steps: steps.map((s) => ({ ...s, status: 'VERIFIED' })),
            finishedAt: new Date().toISOString(),
          });
          if (opts?.speakFeedback) this.speak(summary);
          return this.currentSession!;
        }

        const msg =
          'Real external Android app & UI automation runs inside the FAIZA Android APK with Android Accessibility enabled. In a web browser sandbox, FAIZA can control the Inbuilt Browser or Screen Vision tab.';
        this.updateSession({
          state: 'FAILED',
          statusText: msg,
          errorMessage: msg,
          steps: steps.map((s, idx) =>
            idx === 0 ? { ...s, status: 'FAILED', verificationNote: 'Requires Android APK runtime' } : s
          ),
          finishedAt: new Date().toISOString(),
        });
        return this.currentSession!;
      }

      switch (plan.intentType) {
        case 'send_whatsapp_message':
          await this.executeWhatsAppWorkflow(plan, signal, opts?.speakFeedback);
          break;
        case 'launch_app':
          await this.executeLaunchAppWorkflow(plan, signal, opts?.speakFeedback);
          break;
        case 'youtube_search_play':
          await this.executeYouTubeWorkflow(plan, signal, opts?.speakFeedback);
          break;
        case 'chrome_search':
          await this.executeChromeWorkflow(plan, signal, opts?.speakFeedback);
          break;
        case 'keyboard_edit':
          await this.executeKeyboardWorkflow(plan, signal, opts?.speakFeedback);
          break;
        case 'calculator_compute':
          await this.executeCalculatorWorkflow(plan, signal, opts?.speakFeedback);
          break;
        case 'navigate_system':
        case 'settings_open':
          await this.executeSystemWorkflow(plan, signal, opts?.speakFeedback);
          break;
        case 'ui_interact':
          await this.executeAdaptiveUiWorkflow(plan, signal, opts?.speakFeedback);
          break;
        default:
          await this.executeAdaptiveUiWorkflow(plan, signal, opts?.speakFeedback);
          break;
      }

      // Sync lightweight audit log to server if online (never uploads contacts or raw screenshots)
      if (this.currentSession && this.currentSession.state === 'COMPLETED') {
        void apiClient
          .createAutomationTask({
            title: this.currentSession.taskTitle,
            goal: this.currentSession.command,
            steps: [
              {
                actionType: 'browser_search',
                target: `${this.currentSession.targetApp}: ${this.currentSession.statusText}`.slice(0, 120),
              },
            ],
          })
          .catch(() => undefined);
      }

      return this.currentSession!;
    } catch (err) {
      if (signal.aborted) return this.currentSession!;
      const errMsg = err instanceof Error ? err.message : 'Device task failed.';
      this.updateSession({
        state: 'FAILED',
        statusText: errMsg,
        errorMessage: errMsg,
        pendingConfirmation: null,
        finishedAt: new Date().toISOString(),
      });
      return this.currentSession!;
    }
  }

  private async executeLaunchAppWorkflow(
    plan: AutomationPlanResult,
    signal: AbortSignal,
    speakFeedback?: boolean
  ) {
    this.updateStep(0, { status: 'RUNNING' });
    this.setState('EXECUTING', `Opening ${plan.targetApp}...`);
    if (speakFeedback) this.speak(`Opening ${plan.targetApp}.`);

    const launchRes = await AppLauncher.launch(plan.targetApp);
    if (signal.aborted) return;

    if (!launchRes.launched) {
      const msg = launchRes.installed
        ? launchRes.error || `Failed to launch ${launchRes.appName}.`
        : `${launchRes.appName} is not installed on this phone.`;
      this.updateStep(0, { status: 'FAILED', verificationNote: msg });
      this.updateSession({
        state: 'FAILED',
        statusText: msg,
        errorMessage: msg,
        finishedAt: new Date().toISOString(),
      });
      if (speakFeedback) this.speak(msg);
      return;
    }

    this.updateStep(0, { status: 'VERIFIED', verificationNote: `Launched ${launchRes.appName}` });
    if (this.currentSession && this.currentSession.steps.length > 1) {
      this.updateStep(1, { status: 'RUNNING' });
    }
    this.setState('VERIFYING', `Verifying ${launchRes.appName} is active...`);

    let verified = Boolean(launchRes.verifiedForeground);
    if (!verified && launchRes.packageName) {
      const fgCheck = await TaskVerifier.waitForForegroundPackage([launchRes.packageName], 2000, signal);
      verified = fgCheck.verified;
    }

    if (this.currentSession && this.currentSession.steps.length > 1) {
      this.updateStep(1, {
        status: 'VERIFIED',
        verificationNote: verified
          ? `Confirmed ${launchRes.appName} is in foreground`
          : `Launch intent dispatched for ${launchRes.appName}`,
      });
    }

    const doneMsg = `${launchRes.appName} opened.`;
    this.updateSession({
      state: 'COMPLETED',
      statusText: doneMsg,
      spokenSummary: doneMsg,
      finishedAt: new Date().toISOString(),
    });
    if (speakFeedback) this.speak(doneMsg);
  }

  private async executeWhatsAppWorkflow(
    plan: AutomationPlanResult,
    signal: AbortSignal,
    speakFeedback?: boolean
  ) {
    const recipientQuery = (plan.contactQuery || '').trim();
    const initialMsg = (plan.messageText || 'Hi').trim();
    if (!recipientQuery) {
      this.updateSession({
        state: 'FAILED',
        statusText: 'Please mention which contact to message on WhatsApp.',
        errorMessage: 'Missing recipient contact name.',
        finishedAt: new Date().toISOString(),
      });
      return;
    }

    const targetApp = (plan.targetApp || 'WhatsApp').trim();
    const isWhatsAppFamily = targetApp === 'WhatsApp' || targetApp === 'WhatsApp Business';
    if (!isWhatsAppFamily) {
      await this.executeOtherAppMessageWorkflow(plan, targetApp, signal, speakFeedback);
      return;
    }

    // Step 0: Verify WhatsApp installed
    this.updateStep(0, { status: 'RUNNING' });
    this.setState('EXECUTING', `Checking ${targetApp} installation...`);
    const waApps = await AppLauncher.listInstalledApps();
    const hasWhatsApp =
      waApps.length === 0 ||
      waApps.some(
        (a) =>
          a.packageName === 'com.whatsapp' ||
          a.packageName === 'com.whatsapp.w4b' ||
          a.appName.toLowerCase().includes('whatsapp')
      );
    if (!hasWhatsApp) {
      const msg = 'WhatsApp is not installed on this Android device.';
      this.updateStep(0, { status: 'FAILED', verificationNote: msg });
      this.updateSession({
        state: 'FAILED',
        statusText: msg,
        errorMessage: msg,
        finishedAt: new Date().toISOString(),
      });
      if (speakFeedback) this.speak(msg);
      return;
    }
    this.updateStep(0, { status: 'VERIFIED', verificationNote: 'WhatsApp detected' });

    // Step 1: On-device contact resolution
    this.updateStep(1, { status: 'RUNNING' });
    this.setState('EXECUTING', `Searching local contacts for "${recipientQuery}"...`);
    const contactsOk = await this.ensureContactsOrPrompt(signal);
    if (signal.aborted) return;
    if (!contactsOk) {
      this.updateStep(1, { status: 'FAILED', verificationNote: 'Contacts permission denied' });
      this.updateSession({
        state: 'FAILED',
        statusText: 'Contacts permission is required to find the recipient safely.',
        errorMessage: 'Contacts permission denied.',
        finishedAt: new Date().toISOString(),
      });
      return;
    }

    const resolution = await ContactResolver.resolveOnDevice(recipientQuery);
    if (signal.aborted) return;

    let chosenContact: ContactCandidate | null = null;
    if (resolution.status === 'NOT_FOUND') {
      const notFoundMsg = `I could not find "${recipientQuery}" in your phone contacts.`;
      this.updateStep(1, { status: 'FAILED', verificationNote: 'No matching contact found' });
      this.updateSession({
        state: 'FAILED',
        statusText: notFoundMsg,
        errorMessage: notFoundMsg,
        finishedAt: new Date().toISOString(),
      });
      if (speakFeedback) this.speak(notFoundMsg);
      return;
    } else if (resolution.status === 'AMBIGUOUS') {
      const promptText = `Multiple contacts matched "${recipientQuery}". Select the exact recipient:`;
      this.updateSession({
        state: 'WAITING_FOR_CONFIRMATION',
        statusText: promptText,
        pendingConfirmation: {
          kind: 'choose_contact',
          app: 'WhatsApp',
          query: recipientQuery,
          candidates: resolution.candidates,
          messageText: initialMsg,
          voicePrompt: `I found multiple contacts matching ${recipientQuery}. Please tap the right contact.`,
        },
      });
      if (speakFeedback) {
        this.speak(`I found multiple contacts matching ${recipientQuery}. Please choose the right person.`);
      }
      const pick = await this.confirmationManager.waitForConfirmation(
        this.currentSession!.pendingConfirmation!,
        signal
      );
      if (pick.outcome !== 'contact_selected') {
        this.updateStep(1, { status: 'CANCELLED', verificationNote: 'Recipient selection cancelled' });
        this.updateSession({
          state: 'CANCELLED',
          statusText: 'WhatsApp message cancelled before selecting recipient.',
          pendingConfirmation: null,
          finishedAt: new Date().toISOString(),
        });
        return;
      }
      chosenContact = pick.contact;
    } else if (resolution.status === 'EXACT') {
      chosenContact = resolution.contact;
    }

    if (!chosenContact) return;
    this.updateStep(1, {
      status: 'VERIFIED',
      verificationNote: `Matched ${chosenContact.displayName} (${chosenContact.phoneNumber})`,
    });

    // Require Accessibility before opening & confirming send inside WhatsApp
    const accReady = await this.ensureAccessibilityOrPrompt(
      signal,
      'FAIZA needs Android Accessibility enabled to verify the recipient chat in WhatsApp, prepare your message, and press Send only after you confirm.'
    );
    if (signal.aborted || !accReady) {
      this.updateSession({
        state: 'FAILED',
        statusText: 'Accessibility Service is needed to interact with WhatsApp.',
        errorMessage: 'Accessibility Service disabled.',
        pendingConfirmation: null,
        finishedAt: new Date().toISOString(),
      });
      return;
    }

    // Step 2: Open chat & populate draft without sending
    this.updateStep(2, { status: 'RUNNING' });
    this.setState('EXECUTING', `Opening WhatsApp chat with ${chosenContact.displayName}...`);

    const openChatRes = await DeviceAutomationBridge.openWhatsAppChat(
      chosenContact.normalizedPhone,
      initialMsg
    );
    if (!openChatRes.opened) {
      const msg = openChatRes.error || 'Could not open WhatsApp chat.';
      this.updateStep(2, { status: 'FAILED', verificationNote: msg });
      this.updateSession({
        state: 'FAILED',
        statusText: msg,
        errorMessage: msg,
        finishedAt: new Date().toISOString(),
      });
      return;
    }

    // Wait and verify WhatsApp chat opened for the recipient
    this.setState('VERIFYING', `Verifying ${chosenContact.displayName}'s WhatsApp chat...`);
    const chatCheck = await TaskVerifier.verifyWhatsAppChatOpened(
      chosenContact.displayName,
      chosenContact.normalizedPhone,
      4500,
      signal
    );
    if (signal.aborted) return;

    if (!chatCheck.verified) {
      const msg =
        chatCheck.reason ||
        'WhatsApp opened, but the message was not sent because the target chat could not be verified.';
      this.updateStep(2, { status: 'FAILED', verificationNote: msg });
      this.updateSession({
        state: 'FAILED',
        statusText: msg,
        errorMessage: msg,
        finishedAt: new Date().toISOString(),
      });
      if (speakFeedback) this.speak(msg);
      return;
    }

    // Ensure message text is actually populated in the editable compose box
    const composeField = chatCheck.snapshot?.elements.find(
      (e) => e.editable || e.viewId.toLowerCase().endsWith(':id/entry')
    );
    if (!composeField || !composeField.text.toLowerCase().includes(initialMsg.toLowerCase())) {
      await DeviceAutomationBridge.typeText({
        selector: { viewId: 'entry', editableOnly: true },
        text: initialMsg,
        clearFirst: true,
        submit: false,
      });
    }

    this.updateStep(2, {
      status: 'VERIFIED',
      verificationNote: `Chat opened & draft "${initialMsg}" ready`,
    });

    // Step 3: Mandatory Interactive Confirmation Gate before tapping Send!
    this.updateStep(3, { status: 'RUNNING' });
    const confirmVoice = `I found ${chosenContact.displayName}. Your message is ready: ${initialMsg}. Would you like me to send it?`;
    this.updateSession({
      state: 'WAITING_FOR_CONFIRMATION',
      statusText: `Confirm sending WhatsApp message to ${chosenContact.displayName}`,
      pendingConfirmation: {
        kind: 'send_message',
        app: 'WhatsApp',
        recipientName: chosenContact.displayName,
        recipientPhone: chosenContact.phoneNumber,
        messageText: initialMsg,
        voicePrompt: confirmVoice,
      },
    });
    if (speakFeedback) this.speak(confirmVoice);

    const confirmDecision = await this.confirmationManager.waitForConfirmation(
      this.currentSession!.pendingConfirmation!,
      signal
    );
    if (signal.aborted || confirmDecision.outcome !== 'confirmed') {
      const cancelNote = 'WhatsApp opened with draft prepared, but message was not sent.';
      this.updateStep(3, { status: 'CANCELLED', verificationNote: 'Cancelled by user' });
      this.updateSession({
        state: 'CANCELLED',
        statusText: cancelNote,
        pendingConfirmation: null,
        finishedAt: new Date().toISOString(),
      });
      if (speakFeedback) this.speak('Okay, I cancelled sending the message.');
      return;
    }

    const finalMessage = (confirmDecision.editedMessage ?? initialMsg).trim() || initialMsg;
    if (finalMessage !== initialMsg) {
      await DeviceAutomationBridge.typeText({
        selector: { viewId: 'entry', editableOnly: true },
        text: finalMessage,
        clearFirst: true,
        submit: false,
      });
      await sleep(220);
    }
    this.updateStep(3, { status: 'VERIFIED', verificationNote: 'Confirmed by user' });

    // Step 4: Tap Send semantically & Verify message actually sent
    this.updateStep(4, { status: 'RUNNING' });
    this.setState('EXECUTING', 'Sending message...');

    let tapSend = await DeviceAutomationBridge.tapElement({
      viewId: 'send',
      clickableOnly: true,
    });
    if (!tapSend.success) {
      tapSend = await DeviceAutomationBridge.tapElement({
        contentDescription: 'Send',
        clickableOnly: true,
      });
    }
    if (!tapSend.success) {
      tapSend = await DeviceAutomationBridge.tapElement({
        query: 'send',
        clickableOnly: true,
      });
    }

    if (!tapSend.success) {
      const failSend = `WhatsApp opened for ${chosenContact.displayName}, but the message was not sent because the Send button could not be pressed.`;
      this.updateStep(4, { status: 'FAILED', verificationNote: failSend });
      this.updateSession({
        state: 'FAILED',
        statusText: failSend,
        errorMessage: failSend,
        pendingConfirmation: null,
        finishedAt: new Date().toISOString(),
      });
      if (speakFeedback) this.speak(failSend);
      return;
    }

    this.setState('VERIFYING', 'Verifying message delivery in WhatsApp UI...');
    const sentVerify = await TaskVerifier.verifyMessageSentInChat(finalMessage, 3200, signal);
    if (signal.aborted) return;

    if (!sentVerify.verified) {
      const uncertainMsg = `Tapped Send in ${chosenContact.displayName}'s chat, but could not verify the message left the compose box.`;
      this.updateStep(4, { status: 'FAILED', verificationNote: sentVerify.reason });
      this.updateSession({
        state: 'FAILED',
        statusText: uncertainMsg,
        errorMessage: sentVerify.reason,
        pendingConfirmation: null,
        finishedAt: new Date().toISOString(),
      });
      if (speakFeedback) this.speak(uncertainMsg);
      return;
    }

    const successMsg = `Message sent to ${chosenContact.displayName} on WhatsApp.`;
    this.updateStep(4, { status: 'VERIFIED', verificationNote: sentVerify.reason });
    this.updateSession({
      state: 'COMPLETED',
      statusText: successMsg,
      spokenSummary: successMsg,
      pendingConfirmation: null,
      finishedAt: new Date().toISOString(),
    });
    if (speakFeedback) this.speak(successMsg);
  }

  private async executeOtherAppMessageWorkflow(
    plan: AutomationPlanResult,
    targetApp: string,
    signal: AbortSignal,
    speakFeedback?: boolean
  ) {
    const recipientQuery = (plan.contactQuery || '').trim();
    const initialMsg = (plan.messageText || '').trim();

    this.updateStep(0, { status: 'RUNNING' });
    this.setState('EXECUTING', `Checking ${targetApp} availability...`);
    const apps = await AppLauncher.listInstalledApps();
    const lowerTarget = targetApp.toLowerCase();
    const matchedApp = apps.find((a) => {
      const n = a.appName.toLowerCase();
      const p = a.packageName.toLowerCase();
      if (lowerTarget === 'telegram') return p.includes('telegram') || n.includes('telegram');
      if (lowerTarget === 'messenger') return p.includes('orca') || p.includes('mlite') || n.includes('messenger');
      if (lowerTarget === 'imo') return p.includes('imo') || n.includes('imo');
      if (lowerTarget === 'signal') return p.includes('securesms') || n.includes('signal');
      if (lowerTarget === 'sms') return p.includes('messaging') || p.includes('mms') || n.includes('messages');
      return n.includes(lowerTarget);
    });
    if (apps.length > 0 && !matchedApp) {
      const missingMsg = `${targetApp} is not installed on this Android device.`;
      this.updateStep(0, { status: 'FAILED', verificationNote: missingMsg });
      this.updateSession({
        state: 'FAILED',
        statusText: missingMsg,
        errorMessage: missingMsg,
        finishedAt: new Date().toISOString(),
      });
      if (speakFeedback) this.speak(missingMsg);
      return;
    }
    this.updateStep(0, { status: 'VERIFIED', verificationNote: `${targetApp} detected` });

    // Resolve contact locally when Contacts permission is available
    this.updateStep(1, { status: 'RUNNING' });
    let resolvedName = recipientQuery;
    let resolvedPhone = '';
    const contactsOk = await this.ensureContactsOrPrompt(signal);
    if (signal.aborted) return;
    if (contactsOk && recipientQuery) {
      const resolution = await ContactResolver.resolveOnDevice(recipientQuery);
      if (signal.aborted) return;
      if (resolution.status === 'EXACT') {
        resolvedName = resolution.contact.displayName;
        resolvedPhone = resolution.contact.phoneNumber;
      } else if (resolution.status === 'AMBIGUOUS') {
        this.updateSession({
          state: 'WAITING_FOR_CONFIRMATION',
          statusText: `Multiple contacts matched "${recipientQuery}". Select the recipient:`,
          pendingConfirmation: {
            kind: 'choose_contact',
            app: targetApp,
            query: recipientQuery,
            candidates: resolution.candidates,
            messageText: initialMsg,
            voicePrompt: `Multiple contacts matched ${recipientQuery}. Please choose the right person.`,
          },
        });
        const pick = await this.confirmationManager.waitForConfirmation(
          this.currentSession!.pendingConfirmation!,
          signal
        );
        if (pick.outcome !== 'contact_selected') {
          this.updateStep(1, { status: 'CANCELLED', verificationNote: 'Recipient selection cancelled' });
          this.updateSession({
            state: 'CANCELLED',
            statusText: `${targetApp} message cancelled before selecting recipient.`,
            pendingConfirmation: null,
            finishedAt: new Date().toISOString(),
          });
          return;
        }
        resolvedName = pick.contact.displayName;
        resolvedPhone = pick.contact.phoneNumber;
      }
    }
    this.updateStep(1, {
      status: 'VERIFIED',
      verificationNote: resolvedPhone
        ? `Matched ${resolvedName} (${resolvedPhone})`
        : `Using recipient label "${resolvedName}"`,
    });

    // Confirmation gate before opening external app
    this.updateStep(2, { status: 'VERIFIED', verificationNote: `Prepared draft for ${targetApp}` });
    this.updateStep(3, { status: 'RUNNING' });
    const confirmVoice = `Ready to open ${targetApp} for ${resolvedName}. Automatic background sending without an active incoming notification is not supported for ${targetApp}. Would you like me to open ${targetApp}?`;
    this.updateSession({
      state: 'WAITING_FOR_CONFIRMATION',
      statusText: `Confirm opening ${targetApp} for ${resolvedName}`,
      pendingConfirmation: {
        kind: 'send_message',
        app: targetApp,
        recipientName: resolvedName,
        recipientPhone: resolvedPhone || undefined,
        messageText: initialMsg,
        voicePrompt: confirmVoice,
      },
    });
    if (speakFeedback) this.speak(confirmVoice);
    const confirmDecision = await this.confirmationManager.waitForConfirmation(
      this.currentSession!.pendingConfirmation!,
      signal
    );
    if (signal.aborted || confirmDecision.outcome !== 'confirmed') {
      this.updateStep(3, { status: 'CANCELLED', verificationNote: 'Cancelled by user' });
      this.updateSession({
        state: 'CANCELLED',
        statusText: `${targetApp} message cancelled. Nothing was sent.`,
        pendingConfirmation: null,
        finishedAt: new Date().toISOString(),
      });
      return;
    }
    this.updateStep(3, { status: 'VERIFIED', verificationNote: 'User confirmed opening app' });

    // Launch app honestly and report clearly that message was NOT auto-sent
    await AppLauncher.launch(matchedApp?.packageName || targetApp);
    const honestNote = `Opened ${targetApp}. FAIZA did NOT auto-send "${initialMsg}" because ${targetApp} does not expose a verified outgoing send intent without an active RemoteInput notification. Please verify recipient "${resolvedName}" and send manually.`;
    this.updateStep(4, { status: 'FAILED', verificationNote: 'Manual send required — never falsely reported sent.' });
    this.updateSession({
      state: 'FAILED',
      statusText: honestNote,
      errorMessage: `Automated outgoing delivery is not verified for ${targetApp}; opened app for manual sending.`,
      pendingConfirmation: null,
      finishedAt: new Date().toISOString(),
    });
    if (speakFeedback) this.speak(`Opened ${targetApp}. Please send the message manually to ${resolvedName}.`);
  }

  private async executeYouTubeWorkflow(
    plan: AutomationPlanResult,
    signal: AbortSignal,
    speakFeedback?: boolean
  ) {
    const query = (plan.searchQuery || '').trim();
    const shouldAutoPlay = Boolean(plan.autoPlay);
    if (!query) {
      await this.executeLaunchAppWorkflow({ ...plan, targetApp: 'YouTube' }, signal, speakFeedback);
      return;
    }

    // Check accessibility status (needed for UI fallback and clicking video cards to play)
    const perm = await AutomationPermissionManager.getStatus();
    let hasAcc = Boolean(perm.accessibility && perm.accessibilityConnected);
    if (shouldAutoPlay && !hasAcc) {
      hasAcc = await this.ensureAccessibilityOrPrompt(
        signal,
        'FAIZA needs Accessibility enabled to tap YouTube videos and verify playback automatically.'
      );
      if (signal.aborted) return;
    }

    // Step 0: Open YouTube directly to the search results page via native Android intent (most reliable)
    this.updateStep(0, { status: 'RUNNING' });
    this.setState('EXECUTING', `Opening YouTube search for "${query}"...`);
    let usedIntentSearch = false;
    let openedApp = false;
    let searchReady = false;

    const intentRes = await DeviceAutomationBridge.openYouTubeSearch(query);
    if (signal.aborted) return;
    if (intentRes.launched) {
      openedApp = true;
      usedIntentSearch = !intentRes.usedFallbackBrowser;
      if (hasAcc) {
        const fg = await TaskVerifier.waitForForegroundPackage(
          ['com.google.android.youtube'],
          3500,
          signal
        );
        if (fg.verified) {
          await sleep(1100);
          searchReady = true;
        }
      } else {
        searchReady = true;
      }
    }

    // Fallback: Launch YouTube app & use Accessibility UI to open Search bar, type query, and submit
    if (!searchReady) {
      if (!hasAcc) {
        hasAcc = await this.ensureAccessibilityOrPrompt(
          signal,
          'FAIZA needs Accessibility enabled to tap YouTube Search and enter your query.'
        );
        if (signal.aborted || !hasAcc) {
          this.updateStep(0, { status: 'FAILED', verificationNote: 'Accessibility disabled' });
          this.updateSession({
            state: 'FAILED',
            statusText: 'Accessibility Service is required to search inside YouTube.',
            errorMessage: 'Accessibility disabled.',
            finishedAt: new Date().toISOString(),
          });
          return;
        }
      }

      if (!openedApp) {
        const launchRes = await AppLauncher.launch('YouTube');
        if (!launchRes.launched) {
          this.updateStep(0, { status: 'FAILED', verificationNote: launchRes.error });
          this.updateSession({
            state: 'FAILED',
            statusText: launchRes.error || 'YouTube is not installed.',
            errorMessage: launchRes.error,
            finishedAt: new Date().toISOString(),
          });
          return;
        }
        await TaskVerifier.waitForForegroundPackage(['com.google.android.youtube'], 3500, signal);
        await sleep(750);
      }

      // Retry tapping the YouTube search trigger up to 3 times while cold-start toolbar renders
      let openedSearchInput = false;
      for (let attempt = 0; attempt < 3 && !signal.aborted; attempt++) {
        const snap = await DeviceAutomationBridge.getScreenSnapshot(false);
        const searchBtn = pickYouTubeSearchTrigger(snap);
        if (searchBtn) {
          const tapRes = await DeviceAutomationBridge.tapElement({ nodePath: searchBtn.nodePath });
          if (tapRes.success) {
            openedSearchInput = true;
            break;
          }
          const coordRes = await DeviceAutomationBridge.tapCoordinates(
            searchBtn.bounds.centerX,
            searchBtn.bounds.centerY
          );
          if (coordRes.success) {
            openedSearchInput = true;
            break;
          }
        }
        const fallbackBtn = await DeviceAutomationBridge.tapElement({ viewId: 'menu_search' });
        if (fallbackBtn.success) {
          openedSearchInput = true;
          break;
        }
        await sleep(450);
      }

      if (openedSearchInput) {
        await DeviceAutomationBridge.waitForElement({ editableOnly: true }, 2500);
      }
      const typed = await DeviceAutomationBridge.typeText({
        selector: { editableOnly: true },
        text: query,
        clearFirst: true,
        submit: true,
      });

      if (typed.success && !typed.submitted) {
        await sleep(450);
        const sugSnap = await DeviceAutomationBridge.getScreenSnapshot(false);
        const suggestion = pickYouTubeSearchSuggestion(sugSnap, query);
        if (suggestion) {
          const sugTap = await DeviceAutomationBridge.tapElement({ nodePath: suggestion.nodePath });
          if (!sugTap.success) {
            await DeviceAutomationBridge.tapCoordinates(
              suggestion.bounds.centerX,
              suggestion.bounds.centerY
            );
          }
        }
      }
      searchReady = Boolean(typed.success);
    }

    this.updateStep(0, {
      status: searchReady ? 'VERIFIED' : 'FAILED',
      verificationNote: usedIntentSearch
        ? `Opened YouTube search for "${query}" via intent`
        : searchReady
          ? `Searched "${query}" via YouTube UI`
          : 'Could not open YouTube search',
    });

    if (!searchReady) {
      const failMsg = `Opened YouTube, but could not enter "${query}" in Search automatically.`;
      this.updateSession({
        state: 'FAILED',
        statusText: failMsg,
        errorMessage: failMsg,
        finishedAt: new Date().toISOString(),
      });
      if (speakFeedback) this.speak(failMsg);
      return;
    }

    // Step 1: Verify search results loaded in YouTube
    if (this.currentSession && this.currentSession.steps.length > 1) {
      this.updateStep(1, { status: 'RUNNING' });
    }
    this.setState('VERIFYING', 'Verifying YouTube search results...');

    let resultsSnap = null;
    if (hasAcc) {
      const deadline = Date.now() + 4500;
      while (Date.now() < deadline && !signal.aborted) {
        const snap = await DeviceAutomationBridge.getScreenSnapshot(false);
        if (snap && snap.packageName.toLowerCase().includes('youtube')) {
          resultsSnap = snap;
          const candidate = pickBestYouTubeVideoElement(snap, query);
          if (candidate) break;
        }
        await sleep(420);
      }
    }

    const onYoutube = !hasAcc || Boolean(resultsSnap?.packageName.toLowerCase().includes('youtube'));
    if (this.currentSession && this.currentSession.steps.length > 1) {
      this.updateStep(1, {
        status: onYoutube ? 'VERIFIED' : 'FAILED',
        verificationNote: onYoutube ? 'YouTube search results loaded' : 'Left YouTube unexpectedly',
      });
    }

    if (!shouldAutoPlay) {
      const doneMsg = `Opened YouTube and searched for "${query}".`;
      this.updateSession({
        state: onYoutube ? 'COMPLETED' : 'FAILED',
        statusText: doneMsg,
        spokenSummary: doneMsg,
        finishedAt: new Date().toISOString(),
      });
      if (speakFeedback) this.speak(doneMsg);
      return;
    }

    // Step 2: Click best matching video result & verify playback actually started
    if (this.currentSession && this.currentSession.steps.length > 2) {
      this.updateStep(2, { status: 'RUNNING' });
    }
    this.setState('EXECUTING', `Clicking top video for "${query}"...`);

    const triedNodePaths = new Set<string>();
    let played = false;
    let clickedTitle = '';

    for (let attempt = 0; attempt < 3 && !signal.aborted && !played; attempt++) {
      let snap = await DeviceAutomationBridge.getScreenSnapshot(false);
      if (!snap || !snap.packageName.toLowerCase().includes('youtube')) {
        await sleep(450);
        continue;
      }

      if (isYouTubePlayerActive(snap)) {
        played = true;
        break;
      }

      let videoNode = pickBestYouTubeVideoElement(snap, query, triedNodePaths);
      if (!videoNode) {
        // Scroll slightly to reveal full video cards below filter/shorts banners
        await DeviceAutomationBridge.scroll('down');
        await sleep(650);
        snap = await DeviceAutomationBridge.getScreenSnapshot(false);
        videoNode = pickBestYouTubeVideoElement(snap, query, triedNodePaths);
      }

      if (!videoNode) break;
      triedNodePaths.add(videoNode.nodePath);
      const label = (videoNode.text || videoNode.contentDescription || '').trim();
      clickedTitle = label.slice(0, 72);

      // Prefer semantic click (walks up to 7 clickable parents), fallback to direct gesture tap on center bounds
      const tapRes = await DeviceAutomationBridge.tapElement({ nodePath: videoNode.nodePath });
      if (!tapRes.success) {
        await DeviceAutomationBridge.tapCoordinates(
          videoNode.bounds.centerX,
          videoNode.bounds.centerY
        );
      }

      // Wait for YouTube watch player to transition in
      this.setState('VERIFYING', 'Verifying video started playing...');
      const prevGen = snap?.generation ?? 0;
      const playDeadline = Date.now() + 2600;
      while (Date.now() < playDeadline && !signal.aborted) {
        await sleep(420);
        const afterSnap = await DeviceAutomationBridge.getScreenSnapshot(false);
        if (isYouTubePlayerActive(afterSnap)) {
          played = true;
          break;
        }
        // Fallback confirmation: if node disappeared and screen generation jumped after clicking a real video card
        if (
          afterSnap &&
          afterSnap.generation > prevGen + 1 &&
          !afterSnap.elements.some(
            (e) => e.nodePath === videoNode!.nodePath && e.text === videoNode!.text
          )
        ) {
          played = true;
          break;
        }
      }
    }

    if (this.currentSession && this.currentSession.steps.length > 2) {
      this.updateStep(2, {
        status: played ? 'VERIFIED' : 'FAILED',
        verificationNote: played
          ? `Playing ${clickedTitle || 'selected YouTube video'}`
          : 'Could not confirm video playback started',
      });
    }

    const finalMsg = played
      ? clickedTitle
        ? `Opened YouTube, searched for "${query}", and started playing "${clickedTitle}".`
        : `Opened YouTube, searched for "${query}", and started playing the video.`
      : `Opened YouTube and searched for "${query}", but could not click a playable video automatically.`;

    this.updateSession({
      state: played ? 'COMPLETED' : 'FAILED',
      statusText: finalMsg,
      spokenSummary: finalMsg,
      errorMessage: played ? null : 'Video click could not be verified.',
      finishedAt: new Date().toISOString(),
    });
    if (speakFeedback) this.speak(finalMsg);
  }

  private async executeCalculatorWorkflow(
    plan: AutomationPlanResult,
    signal: AbortSignal,
    speakFeedback?: boolean
  ) {
    const expr = (plan.mathExpression || '').replace(/\s+/g, '');
    const accReady = await this.ensureAccessibilityOrPrompt(
      signal,
      'FAIZA needs Accessibility enabled to enter calculations into your Calculator app.'
    );
    if (signal.aborted || !accReady) {
      this.updateSession({
        state: 'FAILED',
        statusText: 'Accessibility Service is required to operate Calculator.',
        errorMessage: 'Accessibility disabled.',
        finishedAt: new Date().toISOString(),
      });
      return;
    }

    this.updateStep(0, { status: 'RUNNING' });
    this.setState('EXECUTING', 'Opening Calculator...');
    const launchRes = await AppLauncher.launch('Calculator');
    if (!launchRes.launched) {
      this.updateStep(0, { status: 'FAILED', verificationNote: launchRes.error });
      this.updateSession({
        state: 'FAILED',
        statusText: launchRes.error || 'Calculator app not found.',
        errorMessage: launchRes.error,
        finishedAt: new Date().toISOString(),
      });
      return;
    }
    await sleep(700);
    this.updateStep(0, { status: 'VERIFIED', verificationNote: `Opened ${launchRes.appName}` });

    if (this.currentSession && this.currentSession.steps.length > 1) {
      this.updateStep(1, { status: 'RUNNING' });
    }
    this.setState('EXECUTING', `Entering ${expr} on Calculator...`);

    const clearBtn = await DeviceAutomationBridge.tapElement({ query: 'clear' });
    if (!clearBtn.success) {
      await DeviceAutomationBridge.tapElement({ text: 'AC' });
    }

    for (const ch of expr) {
      if (signal.aborted) return;
      const aliases = CALC_BTN_MAP[ch] || [ch];
      let clicked = false;
      for (const alias of aliases) {
        const res = await DeviceAutomationBridge.tapElement({
          text: alias,
          exact: alias.length === 1,
        });
        if (res.success) {
          clicked = true;
          break;
        }
        const descRes = await DeviceAutomationBridge.tapElement({
          contentDescription: alias,
        });
        if (descRes.success) {
          clicked = true;
          break;
        }
      }
      if (!clicked && ch === '*') {
        await DeviceAutomationBridge.tapElement({ viewId: 'op_mul' });
      }
      await sleep(90);
    }

    // Press equals
    for (const eqAlias of ['equals', 'equal', '=']) {
      const r = await DeviceAutomationBridge.tapElement({ query: eqAlias });
      if (r.success) break;
    }

    if (this.currentSession && this.currentSession.steps.length > 1) {
      this.updateStep(1, { status: 'VERIFIED', verificationNote: `Entered ${expr}` });
    }

    if (this.currentSession && this.currentSession.steps.length > 2) {
      this.updateStep(2, { status: 'RUNNING' });
    }
    this.setState('VERIFYING', 'Reading Calculator result...');
    await sleep(400);
    const snap = await DeviceAutomationBridge.getScreenSnapshot(false);
    const resultNode = snap?.elements.find(
      (e) =>
        e.viewId.toLowerCase().includes('result') ||
        e.viewId.toLowerCase().includes('formula') ||
        (/^-?[\d,]+(\.\d+)?$/.test(e.text.trim()) && e.text.trim().length > 0)
    );
    const resultVal = resultNode?.text?.trim();
    const summary = resultVal
      ? `Calculated ${expr} in ${launchRes.appName}: ${resultVal}`
      : `Entered ${expr} in ${launchRes.appName}.`;

    if (this.currentSession && this.currentSession.steps.length > 2) {
      this.updateStep(2, {
        status: 'VERIFIED',
        verificationNote: resultVal ? `Result: ${resultVal}` : 'Completed calculation',
      });
    }

    this.updateSession({
      state: 'COMPLETED',
      statusText: summary,
      spokenSummary: summary,
      finishedAt: new Date().toISOString(),
    });
    if (speakFeedback) this.speak(summary);
  }

  private async executeChromeWorkflow(
    plan: AutomationPlanResult,
    signal: AbortSignal,
    speakFeedback?: boolean
  ) {
    const query = (plan.searchQuery || '').trim();
    this.updateStep(0, { status: 'RUNNING' });
    this.setState('EXECUTING', query ? `Opening Chrome to search "${query}"...` : 'Opening Chrome...');

    const res = await DeviceAutomationBridge.openChromeSearch(query);
    if (signal.aborted) return;

    if (!res.launched) {
      const msg = res.error || 'Unable to open Chrome browser on this device.';
      this.updateStep(0, { status: 'FAILED', verificationNote: msg });
      this.updateSession({
        state: 'FAILED',
        statusText: msg,
        errorMessage: msg,
        finishedAt: new Date().toISOString(),
      });
      if (speakFeedback) this.speak(msg);
      return;
    }

    this.updateStep(0, { status: 'VERIFIED', verificationNote: `Opened ${res.packageName || 'Chrome'}` });
    if (this.currentSession && this.currentSession.steps.length > 1) {
      this.updateStep(1, {
        status: 'VERIFIED',
        verificationNote: query ? `Loaded Google search for "${query}"` : 'Opened Google homepage',
      });
    }

    const doneMsg = query ? `Chrome opened with Google search for "${query}".` : 'Chrome opened on Google.';
    this.updateSession({
      state: 'COMPLETED',
      statusText: doneMsg,
      spokenSummary: doneMsg,
      finishedAt: new Date().toISOString(),
    });
    if (speakFeedback) this.speak(doneMsg);
  }

  private async executeKeyboardWorkflow(
    plan: AutomationPlanResult,
    signal: AbortSignal,
    speakFeedback?: boolean
  ) {
    const accReady = await this.ensureAccessibilityOrPrompt(
      signal,
      'FAIZA needs Accessibility enabled to detect active text fields and safely edit or verify keyboard input.'
    );
    if (signal.aborted || !accReady) {
      this.updateSession({
        state: 'FAILED',
        statusText: 'Accessibility Service is required for keyboard control.',
        errorMessage: 'Accessibility disabled.',
        finishedAt: new Date().toISOString(),
      });
      return;
    }

    this.updateStep(0, { status: 'RUNNING' });
    this.setState('EXECUTING', 'Inspecting focused Android input field...');
    const field = await DeviceAutomationBridge.inspectActiveField();
    if (signal.aborted) return;

    if (!field.hasEditableField) {
      const msg = field.reason || 'No editable text field is currently focused.';
      this.updateStep(0, { status: 'FAILED', verificationNote: msg });
      this.updateSession({
        state: 'FAILED',
        statusText: msg,
        errorMessage: msg,
        finishedAt: new Date().toISOString(),
      });
      if (speakFeedback) this.speak(msg);
      return;
    }

    if (field.isPassword) {
      const msg = 'Protected password fields cannot be modified by FAIZA for security.';
      this.updateStep(0, { status: 'FAILED', verificationNote: msg });
      this.updateSession({
        state: 'FAILED',
        statusText: msg,
        errorMessage: msg,
        finishedAt: new Date().toISOString(),
      });
      if (speakFeedback) this.speak(msg);
      return;
    }

    this.updateStep(0, {
      status: 'VERIFIED',
      verificationNote: `Focused field in ${field.activeAppName || field.activePackage || 'Active App'}`,
    });

    if (this.currentSession && this.currentSession.steps.length > 1) {
      this.updateStep(1, { status: 'RUNNING' });
    }

    const mode = plan.keyboardMode || 'replace';
    const text = (plan.messageText || '').trim();
    const res = await DeviceAutomationBridge.keyboardEdit({
      mode,
      text,
      submit: false,
    });
    if (signal.aborted) return;

    if (!res.success || !res.verified) {
      const msg = res.reason || 'Active input field did not accept the keyboard edit.';
      if (this.currentSession && this.currentSession.steps.length > 1) {
        this.updateStep(1, { status: 'FAILED', verificationNote: msg });
      }
      this.updateSession({
        state: 'FAILED',
        statusText: msg,
        errorMessage: msg,
        finishedAt: new Date().toISOString(),
      });
      if (speakFeedback) this.speak(msg);
      return;
    }

    if (this.currentSession && this.currentSession.steps.length > 1) {
      this.updateStep(1, {
        status: 'VERIFIED',
        verificationNote: res.reason || 'Verified live readback',
      });
    }

    if (plan.draftOnly) {
      const reviewMsg = `Draft ready (${res.currentText || text}). Would you like me to submit or keep editing?`;
      this.updateSession({
        state: 'WAITING_FOR_CONFIRMATION',
        statusText: 'Review drafted text before sending',
        pendingConfirmation: {
          kind: 'generic_action',
          title: 'Draft Prepared — Review Before Sending',
          description: `Active App: ${res.activeAppName || 'Active Field'}\nText: "${res.currentText || text}"`,
          voicePrompt: reviewMsg,
        },
      });
      if (speakFeedback) this.speak(reviewMsg);
      const decision = await this.confirmationManager.waitForConfirmation(
        this.currentSession!.pendingConfirmation!,
        signal
      );
      if (decision.outcome !== 'confirmed') {
        this.updateSession({
          state: 'COMPLETED',
          statusText: 'Draft kept in active field without sending.',
          pendingConfirmation: null,
          finishedAt: new Date().toISOString(),
        });
        return;
      }
      await DeviceAutomationBridge.tapElement({ query: 'send', clickableOnly: true });
    }

    const doneMsg = res.reason || 'Keyboard input updated and verified.';
    this.updateSession({
      state: 'COMPLETED',
      statusText: doneMsg,
      spokenSummary: doneMsg,
      pendingConfirmation: null,
      finishedAt: new Date().toISOString(),
    });
    if (speakFeedback) this.speak(doneMsg);
  }

  private async executeSystemWorkflow(
    plan: AutomationPlanResult,
    signal: AbortSignal,
    speakFeedback?: boolean
  ) {
    const act = plan.systemAction || 'back';
    if (['wifi', 'bluetooth', 'display', 'accessibility', 'sound', 'battery', 'apps'].includes(act)) {
      this.updateStep(0, { status: 'RUNNING' });
      const res = await DeviceAutomationBridge.openSystemSetting(act);
      this.updateStep(0, { status: res.opened ? 'VERIFIED' : 'FAILED' });
      const msg = res.opened ? `Opened Android Settings (${act}).` : `Unable to open Android ${act} settings.`;
      this.updateSession({
        state: res.opened ? 'COMPLETED' : 'FAILED',
        statusText: msg,
        spokenSummary: msg,
        finishedAt: new Date().toISOString(),
      });
      if (speakFeedback) this.speak(msg);
      return;
    }

    const accReady = await this.ensureAccessibilityOrPrompt(
      signal,
      'FAIZA needs Accessibility enabled to press Back, Home, Recents, or Notifications.'
    );
    if (signal.aborted || !accReady) {
      this.updateSession({
        state: 'FAILED',
        statusText: 'Accessibility Service is disabled.',
        errorMessage: 'Accessibility disabled.',
        finishedAt: new Date().toISOString(),
      });
      return;
    }

    this.updateStep(0, { status: 'RUNNING' });
    this.setState('EXECUTING', `Executing ${act}...`);
    const res =
      act === 'home'
        ? await DeviceAutomationBridge.pressHome()
        : act === 'recents'
          ? await DeviceAutomationBridge.openRecents()
          : act === 'notifications'
            ? await DeviceAutomationBridge.openNotifications()
            : await DeviceAutomationBridge.pressBack();

    this.updateStep(0, { status: res.success ? 'VERIFIED' : 'FAILED' });
    const msg = res.success ? `Executed Android ${act} action.` : `Failed to execute ${act}.`;
    this.updateSession({
      state: res.success ? 'COMPLETED' : 'FAILED',
      statusText: msg,
      spokenSummary: msg,
      finishedAt: new Date().toISOString(),
    });
    if (speakFeedback) this.speak(msg);
  }

  private async executeScreenExplain(
    plan: AutomationPlanResult,
    signal: AbortSignal,
    speakFeedback?: boolean
  ) {
    this.updateStep(0, { status: 'RUNNING' });
    this.setState('EXECUTING', 'Inspecting current screen...');

    const isNative = DeviceAutomationBridge.isNativeAndroid();
    let snap = null;
    if (isNative) {
      const perm = await AutomationPermissionManager.getStatus();
      if (perm.accessibility && perm.accessibilityConnected) {
        snap = await DeviceAutomationBridge.getScreenSnapshot(true);
      }
    }

    if (signal.aborted) return;

    if (snap?.screenshotDataUrl) {
      this.setState('VERIFYING', 'Analyzing captured screen with FAIZA Vision...');
      try {
        const vision = await apiClient.analyzeScreenFrame({
          imageBase64: snap.screenshotDataUrl,
          mimeType: 'image/jpeg',
          prompt: plan.screenQuestion || plan.taskTitle || 'Explain what is visible on this screen.',
        });
        const summary = vision.analysis.summary;
        this.updateStep(0, { status: 'VERIFIED', verificationNote: `Analyzed ${snap.appName || 'screen'}` });
        this.updateSession({
          state: 'COMPLETED',
          statusText: summary,
          spokenSummary: summary,
          finishedAt: new Date().toISOString(),
        });
        if (speakFeedback) this.speak(summary);
        return;
      } catch {
        // Fall back to Accessibility UI tree summary below
      }
    }

    if (snap && snap.elements.length > 0) {
      const visibleTexts = snap.elements
        .map((e) => e.text || e.contentDescription)
        .filter(Boolean)
        .slice(0, 12)
        .join(' · ');
      const msg = `Active app: ${snap.appName || snap.packageName}. Visible text: ${visibleTexts}`;
      this.updateStep(0, { status: 'VERIFIED', verificationNote: 'Read Accessibility hierarchy' });
      this.updateSession({
        state: 'COMPLETED',
        statusText: msg,
        spokenSummary: msg,
        finishedAt: new Date().toISOString(),
      });
      if (speakFeedback) this.speak(msg);
      return;
    }

    const failMsg = isNative
      ? 'Enable Accessibility Service or Screen Capture in Permissions Center so FAIZA can inspect your active screen.'
      : 'Start Screen Share in Screen Vision so FAIZA can analyze what is on your screen.';
    this.updateStep(0, { status: 'FAILED', verificationNote: failMsg });
    this.updateSession({
      state: 'FAILED',
      statusText: failMsg,
      errorMessage: failMsg,
      finishedAt: new Date().toISOString(),
    });
    if (speakFeedback) this.speak(failMsg);
  }

  private appendLiveStep(step: AgentTaskStep): number {
    if (!this.currentSession) return -1;
    const steps = [...this.currentSession.steps, step];
    this.emit({ ...this.currentSession, steps });
    return steps.length - 1;
  }

  private async executeAdaptiveUiWorkflow(
    plan: AutomationPlanResult,
    signal: AbortSignal,
    speakFeedback?: boolean
  ) {
    const accReady = await this.ensureAccessibilityOrPrompt(
      signal,
      'FAIZA needs Accessibility enabled to inspect UI controls and perform interactions safely.'
    );
    if (signal.aborted || !accReady) {
      this.updateSession({
        state: 'FAILED',
        statusText: 'Accessibility Service is required.',
        errorMessage: 'Accessibility disabled.',
        finishedAt: new Date().toISOString(),
      });
      return;
    }

    // 1. Direct deterministic scroll
    if (plan.scrollDirection) {
      this.updateStep(0, { status: 'RUNNING' });
      this.setState('EXECUTING', `Scrolling ${plan.scrollDirection}...`);
      const sRes = await withActionTimeout(
        DeviceAutomationBridge.scroll(plan.scrollDirection),
        8000,
        `Scroll ${plan.scrollDirection}`
      );
      this.updateStep(0, {
        status: sRes.success ? 'VERIFIED' : 'FAILED',
        verificationNote: sRes.method || (sRes.success ? 'Scrolled' : 'Failed'),
      });
      const msg = sRes.success
        ? `Scrolled ${plan.scrollDirection}.`
        : 'Unable to scroll current view.';
      this.updateSession({
        state: sRes.success ? 'COMPLETED' : 'FAILED',
        statusText: msg,
        spokenSummary: msg,
        errorMessage: sRes.success ? null : msg,
        finishedAt: new Date().toISOString(),
      });
      if (speakFeedback) this.speak(msg);
      return;
    }

    // 2. Direct deterministic button click ("click Search", "tap OK", etc.)
    if (plan.elementTarget && (!plan.targetApp || ['Android', 'Current App'].includes(plan.targetApp))) {
      this.setState('OBSERVING', `Inspecting screen for "${plan.elementTarget}"...`);
      this.updateStep(0, { status: 'RUNNING' });
      const snap = await DeviceAutomationBridge.getScreenSnapshot(false);
      const compat = evaluateAppCompatibility(snap);
      if (compat.protectionKind === 'banking_or_auth' || compat.protectionKind === 'system_lock_or_keyguard') {
        const blockMsg = compat.warnings[0] || 'Protected screen detected. Action blocked for your security.';
        this.updateStep(0, { status: 'FAILED', verificationNote: blockMsg });
        this.updateSession({
          state: 'FAILED',
          statusText: blockMsg,
          errorMessage: blockMsg,
          finishedAt: new Date().toISOString(),
        });
        if (speakFeedback) this.speak(blockMsg);
        return;
      }

      this.setState('LOCATING_TARGET', `Resolving "${plan.elementTarget}"...`);
      const resolved = resolveUiTarget(snap, {
        text: plan.elementTarget,
        contentDescription: plan.elementTarget,
        query: plan.elementTarget,
      });

      if (resolved.found && resolved.element) {
        this.updateStep(0, {
          status: 'VERIFIED',
          verificationNote: `Located via ${resolved.method} (${Math.round(resolved.confidence * 100)}%)`,
        });

        // Confirmation gate for destructive / consequential taps
        if (plan.requiresConfirmation) {
          this.setState('WAITING_FOR_CONFIRMATION', `Confirm tapping "${plan.elementTarget}"`);
          this.updateSession({
            pendingConfirmation: {
              kind: 'generic_action',
              title: `Confirm Tap: ${plan.elementTarget}`,
              description: `Target: ${resolved.element.text || resolved.element.contentDescription || resolved.element.viewId}`,
              voicePrompt: `Are you sure you want me to tap ${plan.elementTarget}?`,
            },
          });
          if (speakFeedback) this.speak(`Are you sure you want me to tap ${plan.elementTarget}?`);
          const conf = await this.confirmationManager.waitForConfirmation(
            this.currentSession!.pendingConfirmation!,
            signal
          );
          this.updateSession({ pendingConfirmation: null });
          if (conf.outcome !== 'confirmed') {
            this.updateSession({
              state: 'CANCELLED',
              statusText: `Cancelled before tapping "${plan.elementTarget}".`,
              finishedAt: new Date().toISOString(),
            });
            return;
          }
        }

        if (this.currentSession && this.currentSession.steps.length > 1) {
          this.updateStep(1, { status: 'RUNNING' });
        }
        this.setState('EXECUTING', `Clicking "${plan.elementTarget}"...`);

        const tapRes = await withActionTimeout(
          DeviceAutomationBridge.tapElement(resolved.recommendedSelector || { nodePath: resolved.element.nodePath }),
          8000,
          `Tap ${plan.elementTarget}`
        );

        let finalOk = tapRes.success;
        let finalMethod = tapRes.method || 'ACTION_CLICK';
        let screenChanged = Boolean(tapRes.screenChanged);

        // Coordinate fallback if Accessibility click failed
        if (!finalOk) {
          this.setState('EXECUTING', `Retrying "${plan.elementTarget}" with coordinate tap...`);
          const coordRes = await withActionTimeout(
            DeviceAutomationBridge.tapCoordinates(
              resolved.element.bounds.centerX,
              resolved.element.bounds.centerY
            ),
            8000,
            `Coordinate tap ${plan.elementTarget}`
          );
          finalOk = coordRes.success;
          finalMethod = coordRes.method || 'GESTURE_TAP_FALLBACK';
          screenChanged = Boolean(coordRes.screenChanged);
        }

        if (finalOk) {
          const okMsg = screenChanged
            ? `Clicked "${plan.elementTarget}" via ${finalMethod} (UI updated).`
            : `Clicked "${plan.elementTarget}" via ${finalMethod}.`;
          if (this.currentSession && this.currentSession.steps.length > 1) {
            this.updateStep(1, { status: 'VERIFIED', verificationNote: okMsg });
          }
          this.updateSession({
            state: 'COMPLETED',
            statusText: okMsg,
            spokenSummary: okMsg,
            errorMessage: null,
            finishedAt: new Date().toISOString(),
          });
          if (speakFeedback) this.speak(okMsg);
          return;
        }
      }
      // Fall through to full Vision + AI perception-action loop if Accessibility target wasn't found or failed
    }

    // 3. Bounded Perception -> Vision + Accessibility -> AI Decision -> Validate -> Execute -> Verify Loop
    if (plan.targetApp && !['Android', 'Current App'].includes(plan.targetApp)) {
      this.setState('EXECUTING', `Opening ${plan.targetApp}...`);
      const launchRes = await AppLauncher.launch(plan.targetApp);
      if (!launchRes.launched) {
        const err = formatStructuredErrorMessage(
          buildStructuredError({
            target: plan.targetApp,
            method: 'ANDROID_LAUNCH_INTENT',
            reason: launchRes.error || `${plan.targetApp} could not be launched.`,
          })
        );
        this.updateSession({
          state: 'FAILED',
          statusText: err,
          errorMessage: err,
          finishedAt: new Date().toISOString(),
        });
        if (speakFeedback) this.speak(err);
        return;
      }
      await sleep(750);
    }

    const previousActions: string[] = [];
    const duplicateGuard = new DuplicateActionGuard(2);
    const maxSteps = 10;
    const overallDeadline = Date.now() + 90_000;
    let requestFreshScreenshot = false;
    let consecutiveFailures = 0;

    for (let i = 1; i <= maxSteps && !signal.aborted; i++) {
      if (Date.now() > overallDeadline) {
        this.updateSession({
          state: 'FAILED',
          statusText: 'Task timed out safely after 90 seconds.',
          errorMessage: 'Overall task timeout exceeded.',
          finishedAt: new Date().toISOString(),
        });
        return;
      }

      this.setState('OBSERVING', `Observing screen (step ${i}/${maxSteps})...`);
      const snap = await withActionTimeout(
        DeviceAutomationBridge.getScreenSnapshot(requestFreshScreenshot, requestFreshScreenshot),
        10000,
        'Screen observation'
      );
      if (!snap) {
        this.updateSession({
          state: 'FAILED',
          statusText: 'Unable to read current Android screen hierarchy.',
          errorMessage: 'Accessibility snapshot empty.',
          finishedAt: new Date().toISOString(),
        });
        return;
      }

      // If UI tree is sparse, automatically capture a fresh screenshot so Vision can resolve visual targets
      let activeSnap = snap;
      if (!activeSnap.screenshotDataUrl && (activeSnap.elements.length < 3 || requestFreshScreenshot)) {
        const visualSnap = await DeviceAutomationBridge.getScreenSnapshot(true, true).catch(() => null);
        if (visualSnap) activeSnap = visualSnap;
      }
      requestFreshScreenshot = false;

      // App compatibility & security gate
      const compat = evaluateAppCompatibility(activeSnap);
      if (compat.protectionKind === 'banking_or_auth' || compat.protectionKind === 'system_lock_or_keyguard') {
        const msg = compat.warnings[0] || 'Protected screen detected. Stopping automation for security.';
        this.updateSession({
          state: 'FAILED',
          statusText: msg,
          errorMessage: msg,
          finishedAt: new Date().toISOString(),
        });
        if (speakFeedback) this.speak(msg);
        return;
      }

      this.setState('ANALYZING', `Analyzing ${activeSnap.appName || 'screen'} (step ${i}/${maxSteps})...`);
      const next = await withActionTimeout(
        apiClient.decideAutomationNextStep({
          goal: plan.taskTitle,
          stepIndex: i,
          previousActions,
          foregroundApp: { packageName: activeSnap.packageName, appName: activeSnap.appName },
          elements: activeSnap.elements.slice(0, 75),
          screenshotBase64: activeSnap.screenshotDataUrl,
        }),
        25000,
        'AI step reasoning'
      );

      if (signal.aborted) return;
      const decision = next.decision;
      const actionSig = `${decision.action}:${JSON.stringify(decision.selector || {})}:${decision.normalizedX ?? ''},${decision.normalizedY ?? ''}:${decision.textToType ?? ''}:${decision.direction ?? ''}:${decision.appToLaunch ?? ''}`;
      const dupCheck = duplicateGuard.recordAndCheck(actionSig);
      if (dupCheck.isDuplicateLoop && decision.action !== 'wait') {
        const loopErr = formatStructuredErrorMessage(
          buildStructuredError({
            target: plan.taskTitle,
            method: decision.action,
            reason: 'Detected repeated identical action without progress; stopping loop safely.',
            explicitCategory: 'duplicate_action',
          })
        );
        this.updateSession({
          state: 'FAILED',
          statusText: loopErr,
          errorMessage: loopErr,
          finishedAt: new Date().toISOString(),
        });
        if (speakFeedback) this.speak('I stopped because the screen was not responding to the same action.');
        return;
      }

      if (decision.action === 'complete') {
        this.updateSession({
          state: 'COMPLETED',
          statusText: decision.reason || 'Task completed and verified on screen.',
          spokenSummary: decision.reason,
          errorMessage: null,
          finishedAt: new Date().toISOString(),
        });
        if (speakFeedback) this.speak(decision.reason);
        return;
      }

      if (decision.action === 'fail') {
        const failErr = formatStructuredErrorMessage(
          buildStructuredError({
            target: plan.taskTitle,
            method: 'PERCEPTION_LOOP',
            reason: decision.reason || 'Could not complete action safely on screen.',
          })
        );
        this.updateSession({
          state: 'FAILED',
          statusText: decision.reason || failErr,
          errorMessage: failErr,
          finishedAt: new Date().toISOString(),
        });
        if (speakFeedback) this.speak(decision.reason);
        return;
      }

      if (decision.action === 'ask_confirmation') {
        this.updateSession({
          state: 'WAITING_FOR_CONFIRMATION',
          statusText: decision.reason,
          pendingConfirmation: {
            kind: 'generic_action',
            title: `Confirm: ${plan.taskTitle}`,
            description: decision.reason,
            voicePrompt: `${decision.reason}. Would you like me to proceed?`,
          },
        });
        if (speakFeedback) this.speak(`${decision.reason}. Should I proceed?`);
        const conf = await this.confirmationManager.waitForConfirmation(
          this.currentSession!.pendingConfirmation!,
          signal
        );
        this.updateSession({ pendingConfirmation: null });
        if (conf.outcome !== 'confirmed') {
          this.updateSession({
            state: 'CANCELLED',
            statusText: 'Action cancelled before execution.',
            finishedAt: new Date().toISOString(),
          });
          return;
        }
        if (decision.selector) {
          await DeviceAutomationBridge.tapElement(decision.selector);
        } else if (typeof decision.normalizedX === 'number' && typeof decision.normalizedY === 'number') {
          const pt = mapNormalized1000ToDisplay(decision.normalizedX, decision.normalizedY, {
            realWidth: activeSnap.screenWidth,
            realHeight: activeSnap.screenHeight,
            statusBarHeight: activeSnap.statusBarHeight,
            navigationBarHeight: activeSnap.navigationBarHeight,
          });
          await DeviceAutomationBridge.tapCoordinates(pt.x, pt.y);
        }
        await sleep(550);
        continue;
      }

      // Append live execution step
      const stepIdx = this.appendLiveStep({
        id: `auto_${i}`,
        label: `${decision.action}: ${decision.reason.slice(0, 60)}`,
        actionType: decision.action,
        target: decision.selector?.text || decision.selector?.contentDescription || decision.appToLaunch || decision.direction || '',
        status: 'RUNNING',
      });

      this.setState('VALIDATING_ACTION', `Validating ${decision.action}...`);
      let actionOk = false;
      let actionMethod: string = decision.action;
      let actionErr = '';
      let screenChanged = false;
      const beforeGen = activeSnap.generation;

      try {
        this.setState('EXECUTING', decision.reason || `Executing ${decision.action}...`);
        if (decision.action === 'tap_element' && decision.selector) {
          this.setState('LOCATING_TARGET', `Resolving ${decision.selector.text || decision.selector.viewId || decision.selector.nodePath}...`);
          const resolved = resolveUiTarget(activeSnap, decision.selector);
          const selToUse = resolved.recommendedSelector || decision.selector;
          const r = await withActionTimeout(DeviceAutomationBridge.tapElement(selToUse), 8000, 'tap_element');
          actionOk = r.success;
          actionMethod = r.method || 'ACTION_CLICK';
          screenChanged = Boolean(r.screenChanged);
          actionErr = r.error || '';
          if (!actionOk && resolved.element) {
            const fb = await DeviceAutomationBridge.tapCoordinates(
              resolved.element.bounds.centerX,
              resolved.element.bounds.centerY
            );
            actionOk = fb.success;
            actionMethod = 'GESTURE_TAP_FALLBACK';
            screenChanged = Boolean(fb.screenChanged);
            actionErr = fb.error || actionErr;
          }
          if (!actionOk) requestFreshScreenshot = true;
        } else if (
          decision.action === 'tap_coordinates' &&
          typeof decision.normalizedX === 'number' &&
          typeof decision.normalizedY === 'number'
        ) {
          const pt = mapNormalized1000ToDisplay(decision.normalizedX, decision.normalizedY, {
            realWidth: activeSnap.screenWidth,
            realHeight: activeSnap.screenHeight,
            statusBarHeight: activeSnap.statusBarHeight,
            navigationBarHeight: activeSnap.navigationBarHeight,
          });
          const r = await withActionTimeout(DeviceAutomationBridge.tapCoordinates(pt.x, pt.y), 8000, 'tap_coordinates');
          actionOk = r.success;
          actionMethod = `GESTURE_TAP (${pt.x},${pt.y})`;
          screenChanged = Boolean(r.screenChanged);
          actionErr = r.error || '';
        } else if (decision.action === 'long_press') {
          if (decision.selector) {
            const r = await withActionTimeout(DeviceAutomationBridge.longPressElement(decision.selector), 8000, 'long_press');
            actionOk = r.success;
            actionMethod = r.method || 'ACTION_LONG_CLICK';
            screenChanged = Boolean(r.screenChanged);
            actionErr = r.error || '';
          } else if (typeof decision.normalizedX === 'number' && typeof decision.normalizedY === 'number') {
            const pt = mapNormalized1000ToDisplay(decision.normalizedX, decision.normalizedY, {
              realWidth: activeSnap.screenWidth,
              realHeight: activeSnap.screenHeight,
            });
            const r = await withActionTimeout(DeviceAutomationBridge.longPressCoordinates(pt.x, pt.y), 8000, 'long_press');
            actionOk = r.success;
            actionMethod = 'GESTURE_LONG_PRESS';
            screenChanged = Boolean(r.screenChanged);
            actionErr = r.error || '';
          } else {
            actionErr = 'No selector or coordinates provided for long_press.';
          }
        } else if (
          decision.action === 'double_tap' &&
          typeof decision.normalizedX === 'number' &&
          typeof decision.normalizedY === 'number'
        ) {
          const pt = mapNormalized1000ToDisplay(decision.normalizedX, decision.normalizedY, {
            realWidth: activeSnap.screenWidth,
            realHeight: activeSnap.screenHeight,
          });
          const r = await withActionTimeout(DeviceAutomationBridge.doubleTapCoordinates(pt.x, pt.y), 8000, 'double_tap');
          actionOk = r.success;
          actionMethod = 'GESTURE_DOUBLE_TAP';
          screenChanged = Boolean(r.screenChanged);
          actionErr = r.error || '';
        } else if (
          decision.action === 'drag' &&
          typeof decision.normalizedX === 'number' &&
          typeof decision.normalizedY === 'number' &&
          typeof decision.endNormalizedX === 'number' &&
          typeof decision.endNormalizedY === 'number'
        ) {
          const s = mapNormalized1000ToDisplay(decision.normalizedX, decision.normalizedY, {
            realWidth: activeSnap.screenWidth,
            realHeight: activeSnap.screenHeight,
          });
          const e = mapNormalized1000ToDisplay(decision.endNormalizedX, decision.endNormalizedY, {
            realWidth: activeSnap.screenWidth,
            realHeight: activeSnap.screenHeight,
          });
          const r = await withActionTimeout(
            DeviceAutomationBridge.dragCoordinates(s.x, s.y, e.x, e.y, 320),
            8000,
            'drag'
          );
          actionOk = r.success;
          actionMethod = 'GESTURE_DRAG';
          screenChanged = Boolean(r.screenChanged);
          actionErr = r.error || '';
        } else if (decision.action === 'type_text' && decision.textToType) {
          const r = await withActionTimeout(
            DeviceAutomationBridge.typeText({
              selector: decision.selector,
              text: decision.textToType,
              clearFirst: true,
              submit: Boolean(decision.submitAfterType),
            }),
            8000,
            'type_text'
          );
          actionOk = r.success;
          actionMethod = 'ACTION_SET_TEXT';
          actionErr = r.error || '';
        } else if (decision.action === 'scroll') {
          const r = await withActionTimeout(
            DeviceAutomationBridge.scroll(decision.direction || 'down'),
            8000,
            'scroll'
          );
          actionOk = r.success;
          actionMethod = r.method || 'ACCESSIBILITY_SCROLL';
        } else if (decision.action === 'launch_app' && decision.appToLaunch) {
          const r = await AppLauncher.launch(decision.appToLaunch);
          actionOk = r.launched;
          actionMethod = 'ANDROID_LAUNCH_INTENT';
          actionErr = r.error || '';
          screenChanged = Boolean(r.verifiedForeground);
        } else if (decision.action === 'press_back') {
          const r = await DeviceAutomationBridge.pressBack();
          actionOk = r.success;
          actionMethod = 'GLOBAL_ACTION_BACK';
        } else if (decision.action === 'press_home') {
          const r = await DeviceAutomationBridge.pressHome();
          actionOk = r.success;
          actionMethod = 'GLOBAL_ACTION_HOME';
        } else if (decision.action === 'open_recents') {
          const r = await DeviceAutomationBridge.openRecents();
          actionOk = r.success;
          actionMethod = 'GLOBAL_ACTION_RECENTS';
        } else if (decision.action === 'open_notifications') {
          const r = await DeviceAutomationBridge.openNotifications();
          actionOk = r.success;
          actionMethod = 'GLOBAL_ACTION_NOTIFICATIONS';
        } else if (decision.action === 'wait') {
          await sleep(600);
          actionOk = true;
          actionMethod = 'WAIT';
        } else {
          actionErr = `Unsupported or incomplete action payload for "${decision.action}".`;
        }
      } catch (err) {
        actionOk = false;
        actionErr = err instanceof Error ? err.message : 'Action execution error.';
      }

      this.setState('VERIFYING', `Verifying ${actionMethod}...`);
      await sleep(420);
      const afterSnap = await DeviceAutomationBridge.getScreenSnapshot(false).catch(() => null);
      if (afterSnap && afterSnap.generation > beforeGen) {
        screenChanged = true;
      }

      previousActions.push(
        `${decision.action}(${actionOk ? 'OK' : 'FAIL'}${screenChanged ? ',UI_CHANGED' : ''}): ${decision.reason}`
      );

      if (stepIdx >= 0) {
        this.updateStep(stepIdx, {
          status: actionOk ? 'VERIFIED' : 'FAILED',
          verificationNote: actionOk
            ? `${actionMethod}${screenChanged ? ' · UI updated' : ''}`
            : actionErr || 'Action rejected',
        });
      }

      if (!actionOk) {
        consecutiveFailures++;
        if (consecutiveFailures >= 3) {
          const failMsg = formatStructuredErrorMessage(
            buildStructuredError({
              target: decision.selector?.text || plan.taskTitle,
              method: actionMethod,
              reason: actionErr || 'Target unavailable after 3 consecutive failures.',
            })
          );
          this.updateSession({
            state: 'FAILED',
            statusText: failMsg,
            errorMessage: failMsg,
            finishedAt: new Date().toISOString(),
          });
          if (speakFeedback) this.speak('I could not complete that action after multiple attempts. Please try manually.');
          return;
        }
        requestFreshScreenshot = true;
      } else {
        consecutiveFailures = 0;
      }

      this.setState('CONTINUING', `Continuing task (step ${i}/${maxSteps})...`);
    }

    if (!signal.aborted) {
      this.updateSession({
        state: 'FAILED',
        statusText: 'Stopped after maximum step limit to keep your device safe.',
        errorMessage: 'Step limit reached.',
        finishedAt: new Date().toISOString(),
      });
    }
  }
}

export const taskExecutor = new AutonomousTaskExecutor();
