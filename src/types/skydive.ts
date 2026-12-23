/*
 * FAIZA SKYDIVE MODE — Open Skydive TypeScript Protocol Types
 *
 * Incorporates protocol concepts and command grammar from Open Skydive
 * (https://github.com/Anil-matcha/open-skydive), MIT License:
 * Copyright (c) 2026 Freefall contributors (original work, https://github.com/walidboulanouar/freefall)
 * Copyright (c) 2026 Open Skydive contributors
 * See src/services/skydive/OPEN_SKYDIVE_LICENSE.txt for the full license text.
 */

export type SkydiveMode = 'dry-run' | 'guide' | 'background' | 'drive';

export type SkydivePlatform = 'windows' | 'macos' | 'linux';

export type SkydiveAgentState =
  | 'IDLE'
  | 'LISTENING'
  | 'THINKING'
  | 'EXECUTING'
  | 'PAUSED'
  | 'WAITING_CONFIRMATION'
  | 'COMPLETED'
  | 'STOPPED'
  | 'ERROR';

export type SkydiveVerb =
  | 'move'
  | 'click'
  | 'double'
  | 'drag'
  | 'scroll'
  | 'type'
  | 'press'
  | 'hold'
  | 'release'
  | 'wait'
  | 'inspect'
  | 'say'
  | 'done'
  | 'open'
  | 'close'
  | 'copy'
  | 'point'
  | 'circle'
  | 'arrow'
  | 'highlight'
  | 'clear'
  | 'el_press'
  | 'el_type'
  | 'el_focus'
  | 'el_point';

export interface SkydiveCommand {
  verb: SkydiveVerb;
  raw: string;
  args: {
    x?: number;
    y?: number;
    x2?: number;
    y2?: number;
    w?: number;
    h?: number;
    dx?: number;
    dy?: number;
    r?: number;
    button?: 'left' | 'right' | 'middle';
    clicks?: number;
    text?: string;
    key?: string;
    ms?: number;
    elementId?: number;
  };
}

export interface SkydiveElement {
  id: number;
  role: string;
  name: string;
  x?: number;
  y?: number;
  w?: number;
  h?: number;
  secure?: boolean;
}

export interface SkydiveSafetyVerdict {
  action: 'allow' | 'confirm' | 'deny';
  reason: string;
  risk: number;
  rule: string;
  dryRunLabel?: 'would ask' | 'blocked' | 'simulated';
}

export interface SkydiveActionLogEntry {
  id: string;
  taskId: string;
  timestamp: string;
  stepIndex: number;
  command: string;
  description: string;
  verb: SkydiveVerb;
  verdict: SkydiveSafetyVerdict;
  status: 'planned' | 'pending_confirmation' | 'executed' | 'simulated' | 'skipped' | 'denied' | 'failed';
  output?: string;
}

export interface SkydiveAuditEntry {
  id: string;
  userId: number;
  timestamp: string;
  action: string;
  taskId?: string;
  companionId?: string;
  mode?: SkydiveMode;
  verdict?: 'allow' | 'confirm' | 'deny';
  summary: string;
}

export interface SkydivePendingConfirmation {
  id: string;
  taskId: string;
  stepIndex: number;
  command: string;
  description: string;
  reason: string;
  risk: number;
  requestedAt: string;
}

export interface SkydiveTask {
  id: string;
  userId: number;
  prompt: string;
  mode: SkydiveMode;
  platform: SkydivePlatform;
  model: string;
  state: SkydiveAgentState;
  companionId: string | null;
  boundAppName: string | null;
  progressText: string;
  summary: string;
  error: string | null;
  createdAt: string;
  updatedAt: string;
  completedAt: string | null;
  steps: SkydiveActionLogEntry[];
  pendingConfirmation: SkydivePendingConfirmation | null;
  usedCloudVision: boolean;
}

export interface SkydiveCompanionPublic {
  id: string;
  name: string;
  platform: SkydivePlatform;
  capabilities: string[];
  screenWidth: number | null;
  screenHeight: number | null;
  pairedAt: string;
  lastSeenAt: string | null;
  connected: boolean;
  boundAppName: string | null;
}

export interface SkydivePairingSessionPublic {
  code: string;
  expiresAt: string;
}

export interface SkydiveSettings {
  defaultMode: SkydiveMode;
  platform: SkydivePlatform;
  model: string;
  confirmations: boolean;
  confirmEveryAction: boolean;
  allowScreenshots: boolean;
  cloudVisionConsent: boolean;
  speakProgress: boolean;
  boundAppName: string;
}

export const DEFAULT_SKYDIVE_SETTINGS: SkydiveSettings = {
  defaultMode: 'dry-run',
  platform: 'windows',
  model: 'gemini-3.8-flash',
  confirmations: true,
  confirmEveryAction: false,
  allowScreenshots: true,
  cloudVisionConsent: false,
  speakProgress: true,
  boundAppName: '',
};

export function normalizeSkydiveSettings(raw: unknown): SkydiveSettings {
  const input = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const validModes: SkydiveMode[] = ['dry-run', 'guide', 'background', 'drive'];
  const validPlatforms: SkydivePlatform[] = ['windows', 'macos', 'linux'];

  const mode = validModes.includes(input.defaultMode as SkydiveMode)
    ? (input.defaultMode as SkydiveMode)
    : DEFAULT_SKYDIVE_SETTINGS.defaultMode;
  const platform = validPlatforms.includes(input.platform as SkydivePlatform)
    ? (input.platform as SkydivePlatform)
    : DEFAULT_SKYDIVE_SETTINGS.platform;
  const model =
    typeof input.model === 'string' && input.model.trim().length > 0 && input.model.trim().length <= 64
      ? input.model.trim()
      : DEFAULT_SKYDIVE_SETTINGS.model;
  const boundAppName =
    typeof input.boundAppName === 'string' ? input.boundAppName.trim().slice(0, 80) : '';

  return {
    defaultMode: mode,
    platform,
    model,
    confirmations: typeof input.confirmations === 'boolean' ? input.confirmations : true,
    confirmEveryAction: typeof input.confirmEveryAction === 'boolean' ? input.confirmEveryAction : false,
    allowScreenshots: typeof input.allowScreenshots === 'boolean' ? input.allowScreenshots : true,
    cloudVisionConsent: typeof input.cloudVisionConsent === 'boolean' ? input.cloudVisionConsent : false,
    speakProgress: typeof input.speakProgress === 'boolean' ? input.speakProgress : true,
    boundAppName,
  };
}

export interface SkydiveBootstrapResponse {
  settings: SkydiveSettings;
  companions: SkydiveCompanionPublic[];
  activeCompanionConnected: boolean;
  latestScreenshot: {
    dataUrl: string;
    capturedAt: string;
    companionId: string;
    width: number | null;
    height: number | null;
  } | null;
  tasks: SkydiveTask[];
  auditLogs: SkydiveAuditEntry[];
  pairing: SkydivePairingSessionPublic | null;
  availableModels: Array<{ id: string; label: string; provider: string }>;
  mcpEndpoint: string;
  wsEndpoint: string;
  licenseNotice: string;
}

export interface SkydiveWsEvent {
  type:
    | 'snapshot'
    | 'companion_status'
    | 'screenshot'
    | 'task_update'
    | 'audit_entry'
    | 'emergency_stop'
    | 'error';
  payload: unknown;
}
