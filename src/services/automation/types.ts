export type AgentLifecycleState =
  | 'IDLE'
  | 'UNDERSTANDING'
  | 'PLANNING'
  | 'WAITING_FOR_PERMISSION'
  | 'WAITING_FOR_CONFIRMATION'
  | 'EXECUTING'
  | 'VERIFYING'
  | 'COMPLETED'
  | 'FAILED'
  | 'CANCELLED';

export type NativePermissionKey =
  | 'accessibility'
  | 'screen_capture'
  | 'contacts'
  | 'microphone'
  | 'overlay';

export interface NativeCapabilities {
  isNativeAndroid: boolean;
  sdkInt: number;
  manufacturer: string;
  model: string;
  accessibilityEnabled: boolean;
  accessibilityServiceConnected: boolean;
  screenCaptureActive: boolean;
  canTakeAccessibilityScreenshot: boolean;
  contactsPermissionGranted: boolean;
  microphonePermissionGranted: boolean;
  overlayPermissionGranted: boolean;
}

export interface NativePermissionStatus {
  accessibility: boolean;
  accessibilityConnected: boolean;
  screenCapture: boolean;
  contacts: boolean;
  microphone: boolean;
  overlay: boolean;
  sdkInt: number;
}

export interface AccessibilityNodeItem {
  nodePath: string;
  text: string;
  contentDescription: string;
  viewId: string;
  className: string;
  packageName: string;
  clickable: boolean;
  editable: boolean;
  scrollable: boolean;
  checked: boolean;
  focused: boolean;
  enabled: boolean;
  selected: boolean;
  bounds: {
    left: number;
    top: number;
    right: number;
    bottom: number;
    centerX: number;
    centerY: number;
  };
}

export interface ScreenSnapshot {
  packageName: string;
  appName: string;
  windowTitle: string;
  generation: number;
  screenWidth: number;
  screenHeight: number;
  elementCount: number;
  elements: AccessibilityNodeItem[];
  screenshotDataUrl?: string;
}

export interface UiSelector {
  nodePath?: string;
  text?: string;
  contentDescription?: string;
  viewId?: string;
  className?: string;
  query?: string;
  clickableOnly?: boolean;
  editableOnly?: boolean;
  scrollableOnly?: boolean;
  exact?: boolean;
}

export interface InstalledAppInfo {
  appName: string;
  packageName: string;
}

export interface ContactCandidate {
  id: string;
  displayName: string;
  phoneNumber: string;
  normalizedPhone: string;
  hasWhatsApp: boolean;
}

export type AgentStepStatus = 'PENDING' | 'RUNNING' | 'VERIFIED' | 'FAILED' | 'SKIPPED' | 'CANCELLED';

export interface AgentTaskStep {
  id: string;
  label: string;
  actionType: string;
  target?: string;
  status: AgentStepStatus;
  verificationNote?: string;
}

export type PendingConfirmationRequest =
  | {
      kind: 'send_message';
      app: string;
      recipientName: string;
      recipientPhone?: string;
      messageText: string;
      voicePrompt: string;
    }
  | {
      kind: 'choose_contact';
      app: string;
      query: string;
      candidates: ContactCandidate[];
      messageText?: string;
      voicePrompt: string;
    }
  | {
      kind: 'grant_permission';
      permission: NativePermissionKey;
      title: string;
      explanation: string;
      buttonLabel: string;
      voicePrompt: string;
    }
  | {
      kind: 'generic_action';
      title: string;
      description: string;
      voicePrompt: string;
    };

export interface AgentTaskSession {
  id: string;
  command: string;
  taskTitle: string;
  targetApp: string;
  state: AgentLifecycleState;
  statusText: string;
  spokenSummary?: string;
  steps: AgentTaskStep[];
  pendingConfirmation?: PendingConfirmationRequest | null;
  errorMessage?: string | null;
  startedAt: string;
  finishedAt?: string | null;
}
