export type AgentLifecycleState =
  | 'IDLE'
  | 'UNDERSTANDING'
  | 'OBSERVING'
  | 'ANALYZING'
  | 'PLANNING'
  | 'LOCATING_TARGET'
  | 'VALIDATING_ACTION'
  | 'WAITING_FOR_PERMISSION'
  | 'WAITING_FOR_CONFIRMATION'
  | 'EXECUTING'
  | 'VERIFYING'
  | 'CONTINUING'
  | 'COMPLETED'
  | 'FAILED'
  | 'CANCELLED';

export type NativePermissionKey =
  | 'notification_access'
  | 'accessibility'
  | 'internet'
  | 'background_service'
  | 'screen_capture'
  | 'contacts'
  | 'microphone'
  | 'camera'
  | 'media'
  | 'overlay'
  | 'battery_optimization'
  | 'notifications'
  | 'sms'
  | 'app_settings';

export type PermissionEngineState =
  | 'granted'
  | 'not_granted'
  | 'denied'
  | 'permanently_denied'
  | 'not_applicable';

export interface AutoReplyAgentStatus {
  running: boolean;
  startedAt: number;
  requireAccessibility: boolean;
  missingPermissions: NativePermissionKey[];
  lastRevokedPermission?: string;
  lastRevokedReason?: string;
  lastRevokedAt?: number;
  notificationListenerConnected?: boolean;
  batteryOptimizationIgnored?: boolean;
  osRestrictionNote?: string;
  allowedPackages?: string[];
}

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
  cameraPermissionGranted?: boolean;
  camera?: boolean;
  mediaImagesPermissionGranted?: boolean;
  mediaImages?: boolean;
  overlayPermissionGranted: boolean;
  batteryOptimizationIgnored?: boolean;
  notifications?: boolean;
  notificationsPermissionGranted?: boolean;
  backgroundVoiceActive?: boolean;
  floatingOrbActive?: boolean;
}

export interface NativePermissionStatus {
  accessibility: boolean;
  accessibilityConnected: boolean;
  notificationAccess?: boolean;
  notificationListenerConnected?: boolean;
  internet?: boolean;
  networkConnected?: boolean;
  screenCapture: boolean;
  contacts: boolean;
  microphone: boolean;
  camera?: boolean;
  mediaImages?: boolean;
  smsDeclared?: boolean;
  smsGranted?: boolean;
  overlay: boolean;
  batteryOptimizationIgnored?: boolean;
  notifications?: boolean;
  backgroundVoiceActive?: boolean;
  autoReplyRunning?: boolean;
  backgroundServiceActive?: boolean;
  floatingOrbActive?: boolean;
  checkedAt?: number;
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
  screenshotWidth?: number;
  screenshotHeight?: number;
  densityDpi?: number;
  statusBarHeight?: number;
  navigationBarHeight?: number;
  rotationDegrees?: number;
  orientation?: 'portrait' | 'landscape';
  keyboardVisible?: boolean;
  isSensitivePackage?: boolean;
  hasEditableField?: boolean;
  uiAccessible?: boolean;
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

export type KeyboardEditMode =
  | 'type'
  | 'append'
  | 'replace'
  | 'clear'
  | 'delete_last_word'
  | 'newline'
  | 'select_all'
  | 'set_cursor'
  | 'copy'
  | 'paste';

export interface ActiveFieldInspection {
  hasEditableField: boolean;
  accessibilityEnabled: boolean;
  isFocused?: boolean;
  isPassword?: boolean;
  activePackage?: string;
  activeAppName?: string;
  viewId?: string;
  fieldHint?: string;
  currentText?: string;
  textLength?: number;
  selectionStart?: number;
  selectionEnd?: number;
  reason?: string;
}

export interface KeyboardEditResult {
  success: boolean;
  verified: boolean;
  mode?: string;
  isPassword?: boolean;
  activePackage?: string;
  activeAppName?: string;
  fieldHint?: string;
  currentText?: string;
  reason?: string;
}

export type FloatingOrbVisualState =
  | 'IDLE'
  | 'LISTENING'
  | 'THINKING'
  | 'EXECUTING'
  | 'SPEAKING'
  | 'SUCCESS'
  | 'ERROR';

export interface NativeVoiceStatus {
  state: string;
  continuousMode: boolean;
  wakeWordRequired: boolean;
  languageTag: string;
  ttsReady: boolean;
  backgroundServiceRunning?: boolean;
}

export interface AutomationHistoryEntry {
  id: string;
  command: string;
  taskTitle: string;
  targetApp: string;
  state: AgentLifecycleState;
  statusText: string;
  startedAt: string;
  finishedAt: string;
  stepCount: number;
}

export interface AutomationErrorEntry {
  id: string;
  command: string;
  targetApp: string;
  error: string;
  timestamp: string;
}

export interface MessagingDiagnosticsSnapshot {
  notificationAccessGranted: boolean;
  notificationListenerStatus: 'Connected' | 'Disconnected';
  accessibilityServiceStatus: 'Enabled' | 'Disabled';
  incomingDetectionStatus: 'Working' | 'Failed' | 'Idle';
  aiReplyStatus: 'Working' | 'Failed' | 'Idle';
  remoteInputStatus: 'Supported' | 'Unsupported' | 'Unknown';
  messageSendStatus: 'Success' | 'Failure' | 'Idle';
  lastIncomingTimestamp: number;
  lastReplyTimestamp: number;
  lastTargetPackage: string;
  lastTargetAppName: string;
  lastFailureCategory: string;
  lastFailureReason: string;
  lastError: string;
  lastMechanism: string;
  incomingCount: number;
  repliedCount: number;
  failedCount: number;
  duplicateSkippedCount: number;
  sensitiveBlockedCount: number;
  autoReplyServiceRunning: boolean;
  batteryOptimizationIgnored: boolean;
  companionAuthSynced: boolean;
  checkedAt: number;
}
