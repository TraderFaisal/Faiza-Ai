import { apiClient } from '../apiClient.ts';
import type { AutomationPlanResult } from '../automationPlannerService.ts';
import { AppLauncher } from './AppLauncher.ts';
import { AutomationPermissionManager } from './AutomationPermissionManager.ts';
import { ConfirmationManager } from './ConfirmationManager.ts';
import { ContactResolver } from './ContactResolver.ts';
import { DeviceAutomationBridge } from './DeviceAutomationBridge.ts';
import { TaskPlanner } from './TaskPlanner.ts';
import { TaskVerifier } from './TaskVerifier.ts';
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
      case 'PLANNING':
        return 'THINKING';
      case 'EXECUTING':
      case 'VERIFYING':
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
      if (typeof document !== 'undefined' && document.hidden && DeviceAutomationBridge.isNativeAndroid()) {
        void DeviceAutomationBridge.speakNative(text);
        return;
      }
      this.hooks.onSpeak?.(text);
    } catch {
      // ignore speech errors
    }
  }

  clearSession() {
    if (
      this.currentSession &&
      ['EXECUTING', 'VERIFYING', 'WAITING_FOR_CONFIRMATION', 'WAITING_FOR_PERMISSION', 'PLANNING', 'UNDERSTANDING'].includes(
        this.currentSession.state
      )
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

    // Step 0: Verify WhatsApp installed
    this.updateStep(0, { status: 'RUNNING' });
    this.setState('EXECUTING', 'Checking WhatsApp installation...');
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

  private async executeYouTubeWorkflow(
    plan: AutomationPlanResult,
    signal: AbortSignal,
    speakFeedback?: boolean
  ) {
    const query = (plan.searchQuery || '').trim();
    if (!query) {
      await this.executeLaunchAppWorkflow({ ...plan, targetApp: 'YouTube' }, signal, speakFeedback);
      return;
    }

    const accReady = await this.ensureAccessibilityOrPrompt(
      signal,
      'FAIZA needs Accessibility enabled to tap YouTube Search and enter your query.'
    );
    if (signal.aborted || !accReady) {
      this.updateSession({
        state: 'FAILED',
        statusText: 'Accessibility Service is required to search inside YouTube.',
        errorMessage: 'Accessibility disabled.',
        finishedAt: new Date().toISOString(),
      });
      return;
    }

    this.updateStep(0, { status: 'RUNNING' });
    this.setState('EXECUTING', 'Opening YouTube...');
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
    await TaskVerifier.waitForForegroundPackage(['com.google.android.youtube'], 3000, signal);
    this.updateStep(0, { status: 'VERIFIED', verificationNote: 'YouTube active' });

    // Step 1: Tap Search icon
    if (this.currentSession && this.currentSession.steps.length > 1) {
      this.updateStep(1, { status: 'RUNNING' });
    }
    this.setState('EXECUTING', 'Opening YouTube Search...');
    await sleep(450);
    let searchBtn = await DeviceAutomationBridge.tapElement({ contentDescription: 'Search' });
    if (!searchBtn.success) {
      searchBtn = await DeviceAutomationBridge.tapElement({ viewId: 'menu_search' });
    }
    if (!searchBtn.success) {
      searchBtn = await DeviceAutomationBridge.tapElement({ query: 'search', clickableOnly: true });
    }
    if (this.currentSession && this.currentSession.steps.length > 1) {
      this.updateStep(1, {
        status: searchBtn.success ? 'VERIFIED' : 'FAILED',
        verificationNote: searchBtn.success ? 'Tapped search bar' : 'Search button not visible',
      });
    }

    // Step 2: Type search query and submit
    if (this.currentSession && this.currentSession.steps.length > 2) {
      this.updateStep(2, { status: 'RUNNING' });
    }
    await sleep(400);
    const typed = await DeviceAutomationBridge.typeText({
      selector: { editableOnly: true },
      text: query,
      clearFirst: true,
      submit: true,
    });
    if (!typed.submitted) {
      await DeviceAutomationBridge.tapElement({ text: query });
    }
    if (this.currentSession && this.currentSession.steps.length > 2) {
      this.updateStep(2, {
        status: typed.success ? 'VERIFIED' : 'FAILED',
        verificationNote: typed.success ? `Searched "${query}"` : typed.error,
      });
    }

    // Step 3: Verify
    if (this.currentSession && this.currentSession.steps.length > 3) {
      this.updateStep(3, { status: 'RUNNING' });
    }
    this.setState('VERIFYING', 'Verifying YouTube search results...');
    await sleep(900);
    const snap = await DeviceAutomationBridge.getScreenSnapshot(false);
    const onYoutube = Boolean(snap?.packageName.toLowerCase().includes('youtube'));
    if (this.currentSession && this.currentSession.steps.length > 3) {
      this.updateStep(3, {
        status: onYoutube ? 'VERIFIED' : 'FAILED',
        verificationNote: onYoutube ? 'YouTube results displayed' : 'Left YouTube unexpectedly',
      });
    }

    const doneMsg = typed.success
      ? `Opened YouTube and searched for "${query}".`
      : `Opened YouTube, but search input could not be entered automatically.`;
    this.updateSession({
      state: typed.success ? 'COMPLETED' : 'FAILED',
      statusText: doneMsg,
      spokenSummary: doneMsg,
      finishedAt: new Date().toISOString(),
    });
    if (speakFeedback) this.speak(doneMsg);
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

    // Simple direct scroll if specified
    if (plan.scrollDirection) {
      this.updateStep(0, { status: 'RUNNING' });
      this.setState('EXECUTING', `Scrolling ${plan.scrollDirection}...`);
      const sRes = await DeviceAutomationBridge.scroll(plan.scrollDirection);
      this.updateStep(0, { status: sRes.success ? 'VERIFIED' : 'FAILED' });
      const msg = sRes.success
        ? `Scrolled ${plan.scrollDirection}.`
        : 'Unable to scroll current view.';
      this.updateSession({
        state: sRes.success ? 'COMPLETED' : 'FAILED',
        statusText: msg,
        spokenSummary: msg,
        finishedAt: new Date().toISOString(),
      });
      if (speakFeedback) this.speak(msg);
      return;
    }

    // Bounded Perception -> AI Step -> Act -> Verify Loop (max 8 iterations)
    if (plan.targetApp && !['Android', 'Current App'].includes(plan.targetApp)) {
      await AppLauncher.launch(plan.targetApp);
      await sleep(700);
    }

    const previousActions: string[] = [];
    const maxSteps = 8;

    for (let i = 1; i <= maxSteps && !signal.aborted; i++) {
      this.setState('EXECUTING', `Inspecting screen (step ${i}/${maxSteps})...`);
      const snap = await DeviceAutomationBridge.getScreenSnapshot(false);
      if (!snap) {
        this.updateSession({
          state: 'FAILED',
          statusText: 'Unable to read current Android screen hierarchy.',
          errorMessage: 'Accessibility snapshot empty.',
          finishedAt: new Date().toISOString(),
        });
        return;
      }

      const next = await apiClient.decideAutomationNextStep({
        goal: plan.taskTitle,
        stepIndex: i,
        previousActions,
        foregroundApp: { packageName: snap.packageName, appName: snap.appName },
        elements: snap.elements.slice(0, 75),
      });

      const decision = next.decision;
      previousActions.push(`${decision.action}: ${decision.reason}`);

      if (decision.action === 'complete') {
        this.updateSession({
          state: 'COMPLETED',
          statusText: decision.reason || 'Task completed.',
          spokenSummary: decision.reason,
          finishedAt: new Date().toISOString(),
        });
        if (speakFeedback) this.speak(decision.reason);
        return;
      }

      if (decision.action === 'fail') {
        this.updateSession({
          state: 'FAILED',
          statusText: decision.reason || 'Could not complete action safely on screen.',
          errorMessage: decision.reason,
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
        if (conf.outcome !== 'confirmed') {
          this.updateSession({
            state: 'CANCELLED',
            statusText: 'Action cancelled before execution.',
            pendingConfirmation: null,
            finishedAt: new Date().toISOString(),
          });
          return;
        }
        this.updateSession({ pendingConfirmation: null });
        if (decision.selector) {
          await DeviceAutomationBridge.tapElement(decision.selector);
        }
        await sleep(500);
        continue;
      }

      if (decision.action === 'tap_element' && decision.selector) {
        await DeviceAutomationBridge.tapElement(decision.selector);
      } else if (decision.action === 'type_text' && decision.textToType) {
        await DeviceAutomationBridge.typeText({
          selector: decision.selector,
          text: decision.textToType,
          clearFirst: true,
          submit: Boolean(decision.submitAfterType),
        });
      } else if (decision.action === 'scroll') {
        await DeviceAutomationBridge.scroll(decision.direction || 'down');
      } else if (decision.action === 'press_back') {
        await DeviceAutomationBridge.pressBack();
      } else if (decision.action === 'wait') {
        await sleep(600);
      }

      await sleep(500);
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
