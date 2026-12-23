/*
 * FAIZA SKYDIVE MODE — Real-Time WebSocket Companion Bridge & Planner Runner
 *
 * Adapted from Open Skydive (https://github.com/Anil-matcha/open-skydive), MIT License:
 * Copyright (c) 2026 Freefall contributors (original work, https://github.com/walidboulanouar/freefall)
 * Copyright (c) 2026 Open Skydive contributors
 * See OPEN_SKYDIVE_LICENSE.txt in this directory for the full license text.
 */

import crypto from 'crypto';
import type WebSocket from 'ws';
import {
  getTextFallbackChain,
  isGeminiConfigured,
  runWithGeminiFailover,
  withRetryAndTimeout,
} from '../gemini/serverClient.ts';
import type {
  SkydiveActionLogEntry,
  SkydiveCommand,
  SkydiveElement,
  SkydiveMode,
  SkydivePlatform,
  SkydiveTask,
  SkydiveWsEvent,
} from '../../types/skydive.ts';
import { describeCommand, GUIDE_VERBS, parseSkydiveScript } from './commands.ts';
import { evaluateSkydiveSafety } from './safetyGate.ts';
import {
  appendUserAuditLog,
  getUserSkydiveSettings,
  getUserSkydiveTask,
  listUserCompanions,
  saveUserSkydiveTask,
  toPublicCompanion,
  updateCompanionHeartbeat,
} from './skydiveStore.ts';

interface LiveCompanionSocket {
  companionId: string;
  userId: number;
  ws: WebSocket;
  platform: SkydivePlatform;
  capabilities: string[];
  screenWidth: number | null;
  screenHeight: number | null;
  boundAppName: string | null;
  connectedAt: string;
}

interface LatestScreenshot {
  dataUrl: string;
  capturedAt: string;
  companionId: string;
  width: number | null;
  height: number | null;
}

interface TaskRuntimeController {
  taskId: string;
  userId: number;
  paused: boolean;
  stopped: boolean;
  emergencyStopped: boolean;
  pendingConfirmResolve: ((approved: boolean) => void) | null;
  pendingConfirmId: string | null;
}

const companionSockets = new Map<string, LiveCompanionSocket>();
const uiSubscribers = new Map<number, Set<WebSocket>>();
const userScreenshots = new Map<number, LatestScreenshot>();
const userElements = new Map<number, SkydiveElement[]>();
const activeTasks = new Map<string, TaskRuntimeController>();
const userActiveTaskId = new Map<number, string>();
const lastCommandAck = new Map<string, (result: { ok: boolean; output?: string }) => void>();

export function isCompanionConnected(companionId: string): boolean {
  const entry = companionSockets.get(companionId);
  return Boolean(entry && entry.ws.readyState === 1);
}

export function getConnectedCompanionForUser(userId: number): LiveCompanionSocket | null {
  for (const sock of companionSockets.values()) {
    if (sock.userId === userId && sock.ws.readyState === 1) {
      return sock;
    }
  }
  return null;
}

export function getLatestScreenshot(userId: number): LatestScreenshot | null {
  return userScreenshots.get(userId) || null;
}

function sendJson(ws: WebSocket, event: SkydiveWsEvent | Record<string, unknown>): void {
  if (ws.readyState === 1) {
    try {
      ws.send(JSON.stringify(event));
    } catch {
      // socket closed mid-send
    }
  }
}

export function broadcastToUserUi(userId: number, event: SkydiveWsEvent): void {
  const set = uiSubscribers.get(userId);
  if (!set) return;
  for (const ws of set) {
    sendJson(ws, event);
  }
}

export function registerUiSubscriber(userId: number, ws: WebSocket): void {
  let set = uiSubscribers.get(userId);
  if (!set) {
    set = new Set();
    uiSubscribers.set(userId, set);
  }
  set.add(ws);
}

export function unregisterUiSubscriber(userId: number, ws: WebSocket): void {
  const set = uiSubscribers.get(userId);
  if (!set) return;
  set.delete(ws);
  if (set.size === 0) uiSubscribers.delete(userId);
}

export function registerCompanionSocket(params: {
  companionId: string;
  userId: number;
  ws: WebSocket;
  platform: SkydivePlatform;
  capabilities: string[];
  screenWidth: number | null;
  screenHeight: number | null;
  boundAppName: string | null;
}): void {
  const existing = companionSockets.get(params.companionId);
  if (existing && existing.ws !== params.ws) {
    try {
      existing.ws.close(1000, 'Replaced by newer connection');
    } catch {
      // ignore
    }
  }
  companionSockets.set(params.companionId, {
    ...params,
    connectedAt: new Date().toISOString(),
  });
  void emitCompanionStatus(params.userId);
}

export function unregisterCompanionSocket(companionId: string, ws: WebSocket): void {
  const current = companionSockets.get(companionId);
  if (!current || current.ws !== ws) return;
  companionSockets.delete(companionId);
  void emitCompanionStatus(current.userId);
}

export function disconnectCompanionById(companionId: string): void {
  const current = companionSockets.get(companionId);
  if (!current) return;
  companionSockets.delete(companionId);
  try {
    current.ws.close(4001, 'Pairing revoked by user');
  } catch {
    // ignore
  }
  void emitCompanionStatus(current.userId);
}

async function emitCompanionStatus(userId: number): Promise<void> {
  const list = await listUserCompanions(userId);
  const publicList = list.map((rec) => toPublicCompanion(rec, isCompanionConnected(rec.id)));
  broadcastToUserUi(userId, {
    type: 'companion_status',
    payload: {
      companions: publicList,
      activeCompanionConnected: publicList.some((c) => c.connected),
    },
  });
}

export async function handleCompanionMessage(
  companionId: string,
  userId: number,
  raw: string
): Promise<void> {
  let msg: Record<string, unknown>;
  try {
    msg = JSON.parse(raw) as Record<string, unknown>;
  } catch {
    return;
  }

  const type = typeof msg.type === 'string' ? msg.type : '';

  if (type === 'heartbeat' || type === 'client.state') {
    const screenWidth =
      typeof msg.screenWidth === 'number' && Number.isFinite(msg.screenWidth)
        ? Math.max(100, Math.min(16000, Math.round(msg.screenWidth)))
        : undefined;
    const screenHeight =
      typeof msg.screenHeight === 'number' && Number.isFinite(msg.screenHeight)
        ? Math.max(100, Math.min(16000, Math.round(msg.screenHeight)))
        : undefined;
    const boundAppName =
      typeof msg.boundAppName === 'string'
        ? msg.boundAppName.trim().slice(0, 80)
        : msg.boundAppName === null
          ? null
          : undefined;
    const sock = companionSockets.get(companionId);
    if (sock) {
      if (screenWidth !== undefined) sock.screenWidth = screenWidth;
      if (screenHeight !== undefined) sock.screenHeight = screenHeight;
      if (boundAppName !== undefined) sock.boundAppName = boundAppName;
    }
    await updateCompanionHeartbeat(userId, companionId, {
      screenWidth,
      screenHeight,
      boundAppName,
    });
    return;
  }

  if (type === 'screen.frame' || type === 'screenshot') {
    const dataUrl = typeof msg.dataUrl === 'string' ? msg.dataUrl : '';
    // Strictly allow safe raster image data URLs up to ~4MB
    if (!/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(dataUrl) || dataUrl.length > 5_500_000) {
      return;
    }
    const settings = await getUserSkydiveSettings(userId);
    if (!settings.allowScreenshots) return;

    const frame: LatestScreenshot = {
      dataUrl,
      capturedAt: new Date().toISOString(),
      companionId,
      width: typeof msg.width === 'number' ? Math.round(msg.width) : null,
      height: typeof msg.height === 'number' ? Math.round(msg.height) : null,
    };
    userScreenshots.set(userId, frame);
    broadcastToUserUi(userId, { type: 'screenshot', payload: frame });
    return;
  }

  if (type === 'elements' && Array.isArray(msg.elements)) {
    const safeElements: SkydiveElement[] = [];
    for (const item of msg.elements.slice(0, 120)) {
      if (!item || typeof item !== 'object') continue;
      const el = item as Record<string, unknown>;
      const isSecure = Boolean(el.secure);
      safeElements.push({
        id: typeof el.id === 'number' ? Math.round(el.id) : safeElements.length + 1,
        role: typeof el.role === 'string' ? el.role.slice(0, 40) : 'element',
        // Never expose text or names from password/secure fields
        name: isSecure ? '' : typeof el.name === 'string' ? el.name.slice(0, 120) : '',
        x: typeof el.x === 'number' ? Math.round(el.x) : undefined,
        y: typeof el.y === 'number' ? Math.round(el.y) : undefined,
        w: typeof el.w === 'number' ? Math.round(el.w) : undefined,
        h: typeof el.h === 'number' ? Math.round(el.h) : undefined,
        secure: isSecure,
      });
    }
    userElements.set(userId, safeElements);
    return;
  }

  if (type === 'computer.input.nack' && msg.scope === 'escape') {
    await triggerEmergencyStop(userId, 'Desktop companion reported double-Esc emergency stop.');
    return;
  }

  if (type === 'command.ack' && typeof msg.id === 'string') {
    const resolver = lastCommandAck.get(msg.id);
    if (resolver) {
      lastCommandAck.delete(msg.id);
      resolver({
        ok: Boolean(msg.ok),
        output: typeof msg.output === 'string' ? msg.output.slice(0, 400) : undefined,
      });
    }
  }
}

async function dispatchToCompanion(
  sock: LiveCompanionSocket,
  cmd: SkydiveCommand,
  taskId: string,
  timeoutMs = 8000
): Promise<{ ok: boolean; output?: string }> {
  if (sock.ws.readyState !== 1) {
    return { ok: false, output: 'Desktop companion disconnected.' };
  }
  const id = `cmd_${crypto.randomUUID().slice(0, 10)}`;
  return new Promise((resolve) => {
    const timer = setTimeout(() => {
      lastCommandAck.delete(id);
      resolve({ ok: false, output: 'Companion acknowledgement timed out.' });
    }, timeoutMs);

    lastCommandAck.set(id, (result) => {
      clearTimeout(timer);
      resolve(result);
    });

    sendJson(sock.ws, {
      type: 'command.execute',
      id,
      session: taskId,
      ts: new Date().toISOString(),
      data: {
        verb: cmd.verb,
        raw: cmd.raw,
        args: cmd.args,
      },
    });
  });
}

function buildFallbackPlan(prompt: string, platform: SkydivePlatform, mode: SkydiveMode): SkydiveCommand[] {
  const lower = prompt.toLowerCase();
  const isMac = platform === 'macos';
  const openBrowser = isMac ? 'press cmd+space' : 'open "browser"';
  const focusBar = isMac ? 'press cmd+l' : 'press control+l';

  if (mode === 'guide') {
    return parseSkydiveScript(
      [
        `say "I'm in Guide mode — I'll walk you through this without clicking or typing."`,
        `point 640 120 "Target address or search bar"`,
        `done "Ready for you to follow the highlighted guidance for: ${prompt.replace(/"/g, "'")}"`,
      ].join('\n')
    );
  }

  const ytMatch = prompt.match(/youtube.*?(?:search|for|play|খুঁজো|সার্চ)\s+(.+)$/i);
  if (ytMatch && ytMatch[1]) {
    const query = ytMatch[1].replace(/[."']+$/g, '').trim();
    return parseSkydiveScript(
      [
        `say "Okay, I'm opening YouTube and searching for ${query}."`,
        openBrowser,
        'wait 600',
        focusBar,
        `type "https://www.youtube.com/results?search_query=${encodeURIComponent(query)}"`,
        'press return',
        'wait 1500',
        `say "Search results are ready for ${query}."`,
        `done "Opened YouTube search for ${query}."`,
      ].join('\n')
    );
  }

  if (lower.includes('google') || lower.includes('search')) {
    const cleaned = prompt
      .replace(/^(faiza\s*,?\s*)?(skydive\s*,?\s*)?(please\s*)?(open\s+google\s+and\s+)?(search\s+(for)?)/i, '')
      .replace(/"/g, "'")
      .trim();
    return parseSkydiveScript(
      [
        `say "Opening browser to search for ${cleaned || prompt.replace(/"/g, "'")}."`,
        openBrowser,
        'wait 500',
        focusBar,
        `type "https://www.google.com/search?q=${encodeURIComponent(cleaned || prompt)}"`,
        'press return',
        `done "Search completed for ${cleaned || prompt.replace(/"/g, "'")}."`,
      ].join('\n')
    );
  }

  return parseSkydiveScript(
    [
      `say "Planning your desktop task: ${prompt.replace(/"/g, "'")}."`,
      'inspect 0 0 1280 720',
      'wait 300',
      `done "Prepared safe plan for: ${prompt.replace(/"/g, "'")}"`,
    ].join('\n')
  );
}

async function planSkydiveSteps(params: {
  userId: number;
  prompt: string;
  platform: SkydivePlatform;
  mode: SkydiveMode;
  model: string;
  elements: SkydiveElement[];
  screenshot: LatestScreenshot | null;
  cloudVisionConsent: boolean;
}): Promise<{ commands: SkydiveCommand[]; usedCloudVision: boolean }> {
  const sendScreenshot =
    Boolean(params.screenshot && params.cloudVisionConsent && params.model.includes('gemini'));

  if (!isGeminiConfigured()) {
    return {
      commands: buildFallbackPlan(params.prompt, params.platform, params.mode),
      usedCloudVision: false,
    };
  }

  const shortcutGuide =
    params.platform === 'macos'
      ? 'Use cmd+l, cmd+t, cmd+space on macOS.'
      : 'Use control+l, control+t on Windows/Linux.';
  const modeRule =
    params.mode === 'guide'
      ? 'GUIDE MODE: Output ONLY non-mutating verbs (say, done, wait, inspect, point, circle, arrow, highlight, clear).'
      : 'Output valid Open Skydive grammar lines only (say, open, click, double, move, scroll, type, press, wait, inspect, point, highlight, done).';

  const safeElementsText = params.elements
    .filter((el) => !el.secure)
    .slice(0, 25)
    .map((el) => `#${el.id} ${el.role} "${el.name}" (${el.x ?? '?'},${el.y ?? '?'})`)
    .join('\n');

  const systemText = [
    'You are FAIZA SKYDIVE, an autonomous desktop computer-use planner using the Open Skydive protocol.',
    `Target OS: ${params.platform}. ${shortcutGuide}`,
    modeRule,
    'NEVER output destructive shell commands (rm -rf, sudo, format, del, diskpart, reg delete).',
    'NEVER type into or read password/OTP/credential fields.',
    'Keep plans concise (3 to 9 lines). One command per line. No markdown fences or prose.',
    safeElementsText ? `Visible non-secure UI elements:\n${safeElementsText}` : '',
  ]
    .filter(Boolean)
    .join('\n');

  const parts: Array<Record<string, unknown>> = [
    { text: `${systemText}\n\nUser request: ${params.prompt}` },
  ];

  if (sendScreenshot && params.screenshot) {
    const match = params.screenshot.dataUrl.match(/^data:(image\/(?:png|jpeg|webp));base64,(.+)$/);
    if (match) {
      parts.push({
        inlineData: {
          mimeType: match[1],
          data: match[2],
        },
      });
    }
  }

  try {
    const preferredChain = getTextFallbackChain(params.model);
    for (const modelId of preferredChain) {
      try {
        const result = await runWithGeminiFailover(
          params.userId,
          async ({ ai }) => {
            return withRetryAndTimeout(
              () =>
                ai.models.generateContent({
                  model: modelId,
                  contents: [{ role: 'user', parts: parts as never }],
                }),
              { timeoutMs: 18_000, maxRetries: 1 }
            );
          },
          { endpoint: '/api/skydive/tasks', model: modelId }
        );
        const text = (result.text || '').replace(/```[a-z]*\n?|```/gi, '').trim();
        const parsed = parseSkydiveScript(text, 14);
        if (parsed.length > 0) {
          return { commands: parsed, usedCloudVision: sendScreenshot };
        }
      } catch {
        // try next fallback model in chain
      }
    }
  } catch {
    // Fall back safely to deterministic grammar plan
  }

  return {
    commands: buildFallbackPlan(params.prompt, params.platform, params.mode),
    usedCloudVision: false,
  };
}

export async function startSkydiveTask(params: {
  userId: number;
  prompt: string;
  mode?: SkydiveMode;
  companionId?: string | null;
  boundAppName?: string | null;
}): Promise<SkydiveTask> {
  const settings = await getUserSkydiveSettings(params.userId);
  const mode: SkydiveMode = params.mode || settings.defaultMode;
  const connectedCompanion = params.companionId && isCompanionConnected(params.companionId)
    ? companionSockets.get(params.companionId) || null
    : getConnectedCompanionForUser(params.userId);

  const taskId = `skd_${crypto.randomUUID().slice(0, 12)}`;
  const now = new Date().toISOString();

  // Honest guard: Drive mode MUST refuse execution if no desktop companion is actually connected.
  if (mode === 'drive' && !connectedCompanion) {
    const blockedTask: SkydiveTask = {
      id: taskId,
      userId: params.userId,
      prompt: params.prompt.trim().slice(0, 500),
      mode,
      platform: settings.platform,
      model: settings.model,
      state: 'ERROR',
      companionId: null,
      boundAppName: params.boundAppName || settings.boundAppName || null,
      progressText: 'No desktop companion connected.',
      summary:
        'Drive mode requires a paired and online desktop companion. Connect your Windows, macOS, or Linux Open Skydive companion or switch to Dry-Run / Guide mode.',
      error: 'Desktop companion is offline. Live mouse/keyboard control cannot run without a paired companion.',
      createdAt: now,
      updatedAt: now,
      completedAt: now,
      steps: [],
      pendingConfirmation: null,
      usedCloudVision: false,
    };
    await saveUserSkydiveTask(params.userId, blockedTask);
    await appendUserAuditLog(params.userId, {
      action: 'task.blocked_offline',
      taskId,
      mode,
      verdict: 'deny',
      summary: `Drive mode refused because no desktop companion is connected (${params.prompt.slice(0, 80)}).`,
    });
    broadcastToUserUi(params.userId, { type: 'task_update', payload: blockedTask });
    return blockedTask;
  }

  // Stop any previously running task for this user to avoid overlapping inputs.
  const prevId = userActiveTaskId.get(params.userId);
  if (prevId && activeTasks.has(prevId)) {
    await controlSkydiveTask(params.userId, prevId, 'stop');
  }

  const task: SkydiveTask = {
    id: taskId,
    userId: params.userId,
    prompt: params.prompt.trim().slice(0, 500),
    mode,
    platform: connectedCompanion?.platform || settings.platform,
    model: settings.model,
    state: 'THINKING',
    companionId: connectedCompanion?.companionId || null,
    boundAppName: params.boundAppName || settings.boundAppName || connectedCompanion?.boundAppName || null,
    progressText: 'FAIZA SKYDIVE is planning steps safely...',
    summary: '',
    error: null,
    createdAt: now,
    updatedAt: now,
    completedAt: null,
    steps: [],
    pendingConfirmation: null,
    usedCloudVision: false,
  };

  const controller: TaskRuntimeController = {
    taskId,
    userId: params.userId,
    paused: false,
    stopped: false,
    emergencyStopped: false,
    pendingConfirmResolve: null,
    pendingConfirmId: null,
  };
  activeTasks.set(taskId, controller);
  userActiveTaskId.set(params.userId, taskId);

  await saveUserSkydiveTask(params.userId, task);
  broadcastToUserUi(params.userId, { type: 'task_update', payload: task });
  void appendUserAuditLog(params.userId, {
    action: 'task.started',
    taskId,
    companionId: task.companionId || undefined,
    mode,
    summary: `Started ${mode} task: "${task.prompt.slice(0, 100)}"`,
  });

  // Execute asynchronously so HTTP response returns immediately with live WS streaming.
  void executeTaskLoop(task, controller, connectedCompanion, settings).catch(async (err) => {
    task.state = 'ERROR';
    task.error = err instanceof Error ? err.message : 'Unexpected Skydive execution error.';
    task.updatedAt = new Date().toISOString();
    task.completedAt = task.updatedAt;
    await saveUserSkydiveTask(task.userId, task);
    broadcastToUserUi(task.userId, { type: 'task_update', payload: task });
    activeTasks.delete(task.id);
  });

  return task;
}

async function waitWhilePaused(controller: TaskRuntimeController): Promise<void> {
  while (controller.paused && !controller.stopped) {
    await new Promise((resolve) => setTimeout(resolve, 180));
  }
}

async function waitForConfirmation(
  task: SkydiveTask,
  controller: TaskRuntimeController,
  step: SkydiveActionLogEntry
): Promise<boolean> {
  const confirmId = `cfm_${crypto.randomUUID().slice(0, 10)}`;
  controller.pendingConfirmId = confirmId;
  task.state = 'WAITING_CONFIRMATION';
  task.pendingConfirmation = {
    id: confirmId,
    taskId: task.id,
    stepIndex: step.stepIndex,
    command: step.command,
    description: step.description,
    reason: step.verdict.reason,
    risk: step.verdict.risk,
    requestedAt: new Date().toISOString(),
  };
  task.progressText = `Awaiting approval: ${step.description}`;
  task.updatedAt = new Date().toISOString();
  await saveUserSkydiveTask(task.userId, task);
  broadcastToUserUi(task.userId, { type: 'task_update', payload: task });

  return new Promise<boolean>((resolve) => {
    const timeout = setTimeout(() => {
      if (controller.pendingConfirmId === confirmId) {
        controller.pendingConfirmId = null;
        controller.pendingConfirmResolve = null;
        resolve(false); // Fail closed: missing answer counts as NO
      }
    }, 60_000);

    controller.pendingConfirmResolve = (approved: boolean) => {
      clearTimeout(timeout);
      controller.pendingConfirmId = null;
      controller.pendingConfirmResolve = null;
      resolve(approved);
    };
  });
}

async function executeTaskLoop(
  task: SkydiveTask,
  controller: TaskRuntimeController,
  companion: LiveCompanionSocket | null,
  settings: Awaited<ReturnType<typeof getUserSkydiveSettings>>
): Promise<void> {
  const elements = userElements.get(task.userId) || [];
  const screenshot = settings.allowScreenshots ? userScreenshots.get(task.userId) || null : null;

  const { commands, usedCloudVision } = await planSkydiveSteps({
    userId: task.userId,
    prompt: task.prompt,
    platform: task.platform,
    mode: task.mode,
    model: task.model,
    elements,
    screenshot,
    cloudVisionConsent: settings.cloudVisionConsent,
  });

  if (controller.stopped) {
    task.state = 'STOPPED';
    task.progressText = controller.emergencyStopped ? 'Emergency stop triggered.' : 'Task stopped.';
    task.completedAt = new Date().toISOString();
    task.updatedAt = task.completedAt;
    await saveUserSkydiveTask(task.userId, task);
    broadcastToUserUi(task.userId, { type: 'task_update', payload: task });
    activeTasks.delete(task.id);
    return;
  }

  task.usedCloudVision = usedCloudVision;
  task.state = 'EXECUTING';
  task.progressText = `Executing ${commands.length} validated step${commands.length === 1 ? '' : 's'} (${task.mode})...`;
  task.updatedAt = new Date().toISOString();
  await saveUserSkydiveTask(task.userId, task);
  broadcastToUserUi(task.userId, { type: 'task_update', payload: task });

  let executedCount = 0;
  let deniedCount = 0;

  for (let i = 0; i < commands.length; i += 1) {
    if (controller.stopped) break;
    await waitWhilePaused(controller);
    if (controller.stopped) break;

    const cmd = commands[i];
    const verdict = evaluateSkydiveSafety(cmd, {
      mode: task.mode,
      platform: task.platform,
      confirmations: settings.confirmations,
      confirmEveryAction: settings.confirmEveryAction,
      elements,
    });

    const step: SkydiveActionLogEntry = {
      id: `stp_${crypto.randomUUID().slice(0, 10)}`,
      taskId: task.id,
      timestamp: new Date().toISOString(),
      stepIndex: i + 1,
      command: cmd.raw,
      description: describeCommand(cmd, elements),
      verb: cmd.verb,
      verdict,
      status: 'planned',
    };

    if (verdict.action === 'deny') {
      step.status = 'denied';
      step.output = verdict.reason;
      deniedCount += 1;
      task.steps.push(step);
      await appendUserAuditLog(task.userId, {
        action: 'step.denied',
        taskId: task.id,
        mode: task.mode,
        verdict: 'deny',
        summary: `Blocked "${cmd.raw}": ${verdict.reason}`,
      });
      broadcastToUserUi(task.userId, { type: 'task_update', payload: task });
      continue;
    }

    if (task.mode === 'dry-run') {
      step.status = 'simulated';
      step.output =
        verdict.action === 'confirm'
          ? `Dry-run: would ask confirmation (${verdict.reason})`
          : 'Dry-run: validated, no input posted.';
      executedCount += 1;
      task.steps.push(step);
      task.progressText = step.description || task.progressText;
      task.updatedAt = new Date().toISOString();
      broadcastToUserUi(task.userId, { type: 'task_update', payload: task });
      continue;
    }

    // Background mode refuses manual confirmation steps and fails closed.
    if (verdict.action === 'confirm') {
      if (task.mode === 'background') {
        step.status = 'denied';
        step.output = 'Background mode refuses steps requiring manual confirmation.';
        deniedCount += 1;
        task.steps.push(step);
        broadcastToUserUi(task.userId, { type: 'task_update', payload: task });
        continue;
      }

      step.status = 'pending_confirmation';
      task.steps.push(step);
      const approved = await waitForConfirmation(task, controller, step);
      task.pendingConfirmation = null;
      if (controller.stopped) {
        step.status = 'skipped';
        step.output = 'Cancelled by stop signal.';
        break;
      }
      if (!approved) {
        step.status = 'denied';
        step.output = 'Declined by user.';
        deniedCount += 1;
        task.state = 'EXECUTING';
        await appendUserAuditLog(task.userId, {
          action: 'step.declined',
          taskId: task.id,
          mode: task.mode,
          verdict: 'confirm',
          summary: `User declined "${cmd.raw}".`,
        });
        broadcastToUserUi(task.userId, { type: 'task_update', payload: task });
        continue;
      }
      task.state = 'EXECUTING';
    } else {
      task.steps.push(step);
    }

    // Guide mode only runs non-mutating annotations/say/inspect.
    if (task.mode === 'guide') {
      if (!GUIDE_VERBS.has(cmd.verb)) {
        step.status = 'denied';
        step.output = 'Blocked by Guide mode.';
        deniedCount += 1;
      } else {
        if (companion && isCompanionConnected(companion.companionId) && cmd.verb !== 'say' && cmd.verb !== 'done') {
          const ack = await dispatchToCompanion(companion, cmd, task.id, 4000);
          step.output = ack.output || 'Annotation sent to desktop companion.';
        } else {
          step.output = cmd.verb === 'say' || cmd.verb === 'done' ? cmd.args.text : 'Guide overlay step recorded.';
        }
        step.status = 'executed';
        executedCount += 1;
      }
      task.progressText = step.description || task.progressText;
      task.updatedAt = new Date().toISOString();
      broadcastToUserUi(task.userId, { type: 'task_update', payload: task });
      continue;
    }

    // Drive or Background live execution requires an actually connected companion for input steps.
    if (cmd.verb === 'say' || cmd.verb === 'done' || cmd.verb === 'wait') {
      if (cmd.verb === 'wait') {
        await new Promise((r) => setTimeout(r, Math.min(cmd.args.ms || 200, 1500)));
      }
      step.status = 'executed';
      step.output = cmd.args.text || `Waited ${cmd.args.ms || 0}ms`;
      executedCount += 1;
    } else if (companion && isCompanionConnected(companion.companionId)) {
      const ack = await dispatchToCompanion(companion, cmd, task.id, 8000);
      step.status = ack.ok ? 'executed' : 'failed';
      step.output = ack.output || (ack.ok ? 'Executed on desktop companion.' : 'Companion rejected step.');
      if (ack.ok) executedCount += 1;
    } else {
      step.status = 'skipped';
      step.output = 'No online desktop companion to execute this command.';
    }

    task.progressText = step.description || task.progressText;
    task.updatedAt = new Date().toISOString();
    broadcastToUserUi(task.userId, { type: 'task_update', payload: task });
  }

  task.pendingConfirmation = null;
  task.completedAt = new Date().toISOString();
  task.updatedAt = task.completedAt;

  if (controller.stopped) {
    task.state = 'STOPPED';
    task.progressText = controller.emergencyStopped
      ? 'Emergency stop executed (Esc x2).'
      : 'Task stopped by user.';
    task.summary = `Stopped after ${executedCount} step(s).`;
  } else {
    task.state = 'COMPLETED';
    const doneStep = [...task.steps].reverse().find((s) => s.verb === 'done');
    task.progressText = doneStep?.description || 'Task completed.';
    task.summary =
      task.mode === 'dry-run'
        ? `Dry-run validated ${executedCount} step(s)${deniedCount ? `, blocked ${deniedCount}` : ''}. No desktop input was posted.`
        : `Completed ${executedCount} step(s)${deniedCount ? `, blocked ${deniedCount}` : ''}.`;
  }

  await saveUserSkydiveTask(task.userId, task);
  await appendUserAuditLog(task.userId, {
    action: controller.stopped ? 'task.stopped' : 'task.completed',
    taskId: task.id,
    companionId: task.companionId || undefined,
    mode: task.mode,
    summary: task.summary,
  });
  broadcastToUserUi(task.userId, { type: 'task_update', payload: task });
  activeTasks.delete(task.id);
}

export async function controlSkydiveTask(
  userId: number,
  taskId: string,
  action: 'pause' | 'resume' | 'stop' | 'emergency_stop'
): Promise<SkydiveTask | null> {
  if (action === 'emergency_stop') {
    await triggerEmergencyStop(userId, 'Emergency stop requested from FAIZA UI.');
    return getUserSkydiveTask(userId, taskId);
  }

  const controller = activeTasks.get(taskId);
  const task = await getUserSkydiveTask(userId, taskId);
  if (!task) return null;

  if (controller && controller.userId === userId) {
    if (action === 'pause') {
      controller.paused = true;
      task.state = 'PAUSED';
      task.progressText = 'Paused by user.';
    } else if (action === 'resume') {
      controller.paused = false;
      task.state = 'EXECUTING';
      task.progressText = 'Resuming task...';
    } else if (action === 'stop') {
      controller.stopped = true;
      controller.paused = false;
      if (controller.pendingConfirmResolve) {
        controller.pendingConfirmResolve(false);
      }
      task.state = 'STOPPED';
      task.progressText = 'Stop signal sent.';
    }
    task.updatedAt = new Date().toISOString();
    await saveUserSkydiveTask(userId, task);
    broadcastToUserUi(userId, { type: 'task_update', payload: task });
  }
  return task;
}

export function resolveSkydiveConfirmation(
  userId: number,
  taskId: string,
  approved: boolean
): boolean {
  const controller = activeTasks.get(taskId);
  if (!controller || controller.userId !== userId || !controller.pendingConfirmResolve) {
    return false;
  }
  controller.pendingConfirmResolve(approved);
  return true;
}

export async function triggerEmergencyStop(userId: number, reason: string): Promise<void> {
  for (const [taskId, controller] of activeTasks.entries()) {
    if (controller.userId === userId) {
      controller.stopped = true;
      controller.emergencyStopped = true;
      controller.paused = false;
      if (controller.pendingConfirmResolve) {
        controller.pendingConfirmResolve(false);
      }
      const task = await getUserSkydiveTask(userId, taskId);
      if (task) {
        task.state = 'STOPPED';
        task.progressText = reason;
        task.pendingConfirmation = null;
        task.updatedAt = new Date().toISOString();
        task.completedAt = task.updatedAt;
        await saveUserSkydiveTask(userId, task);
        broadcastToUserUi(userId, { type: 'task_update', payload: task });
      }
    }
  }

  // Send immediate release/stop signal to all live companions owned by this user
  for (const sock of companionSockets.values()) {
    if (sock.userId === userId && sock.ws.readyState === 1) {
      sendJson(sock.ws, {
        type: 'computer.input.nack',
        scope: 'escape',
        reason,
        ts: new Date().toISOString(),
      });
    }
  }

  await appendUserAuditLog(userId, {
    action: 'emergency_stop',
    verdict: 'deny',
    summary: reason,
  });

  broadcastToUserUi(userId, {
    type: 'emergency_stop',
    payload: { reason, timestamp: new Date().toISOString() },
  });
}

export function getUserElements(userId: number): SkydiveElement[] {
  return userElements.get(userId) || [];
}
