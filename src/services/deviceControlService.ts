import crypto from 'node:crypto';
import { and, desc, eq, inArray } from 'drizzle-orm';
import type { WebSocket } from 'ws';
import { db } from '../db/index.ts';
import {
  actionLogs,
  automationSteps,
  automationTasks,
  deviceConnections,
  permissionRecords,
  screenShareSessions,
} from '../db/schema.ts';
import type {
  ActionLogEntry,
  AutomationStepRecord,
  AutomationTaskRecord,
  ClientActionCommand,
  DeviceCapabilitiesManifest,
  DeviceConnectionRecord,
  PermissionKey,
  PermissionRecordItem,
} from '../types/faiza.ts';
import { fetchReadableWebpage, searchWebWithGemini } from './browserService.ts';

export interface PermissionCatalogMeta {
  permissionKey: PermissionKey;
  label: string;
  description: string;
  riskLevel: 'LOW' | 'MEDIUM' | 'HIGH';
  defaultGranted: boolean;
  defaultRequiresConfirmation: boolean;
}

export const PERMISSION_CATALOG: PermissionCatalogMeta[] = [
  {
    permissionKey: 'browser_access',
    label: 'Inbuilt Browser Access',
    description: 'Allows FAIZA to search the web, open tabs, read pages, and summarize sources.',
    riskLevel: 'LOW',
    defaultGranted: true,
    defaultRequiresConfirmation: false,
  },
  {
    permissionKey: 'screen_viewing',
    label: 'Screen Viewing',
    description: 'Allows FAIZA to view an active user-approved Screen Share stream in memory.',
    riskLevel: 'MEDIUM',
    defaultGranted: false,
    defaultRequiresConfirmation: false,
  },
  {
    permissionKey: 'screen_analysis',
    label: 'Screen AI & OCR Analysis',
    description: 'Allows FAIZA to send captured screen frames to Gemini Vision for OCR and guidance.',
    riskLevel: 'MEDIUM',
    defaultGranted: false,
    defaultRequiresConfirmation: false,
  },
  {
    permissionKey: 'text_input',
    label: 'Text & Form Typing',
    description: 'Allows typing text into Inbuilt Browser fields or paired native companion targets.',
    riskLevel: 'MEDIUM',
    defaultGranted: false,
    defaultRequiresConfirmation: true,
  },
  {
    permissionKey: 'mouse_control',
    label: 'Mouse / Pointer Control',
    description: 'Requires a paired Windows/Desktop Companion Agent for OS cursor movement and clicks.',
    riskLevel: 'HIGH',
    defaultGranted: false,
    defaultRequiresConfirmation: true,
  },
  {
    permissionKey: 'keyboard_control',
    label: 'Keyboard & Shortcut Control',
    description: 'Requires a paired native Companion Agent to dispatch OS hotkeys and keystrokes.',
    riskLevel: 'HIGH',
    defaultGranted: false,
    defaultRequiresConfirmation: true,
  },
  {
    permissionKey: 'app_launching',
    label: 'App & URL Launching',
    description: 'Allows opening approved apps (native agent) or web URLs in FAIZA Browser.',
    riskLevel: 'HIGH',
    defaultGranted: false,
    defaultRequiresConfirmation: true,
  },
  {
    permissionKey: 'file_access',
    label: 'Local File Operations',
    description: 'Restricted to paired native desktop agents with explicit per-action confirmation.',
    riskLevel: 'HIGH',
    defaultGranted: false,
    defaultRequiresConfirmation: true,
  },
  {
    permissionKey: 'device_automation',
    label: 'Multi-Step Task Automation',
    description: 'Allows FAIZA to execute multi-step plans across Browser and paired Companion Agents.',
    riskLevel: 'HIGH',
    defaultGranted: false,
    defaultRequiresConfirmation: true,
  },
];

const SENSITIVE_ACTION_PATTERN =
  /delete|remove|send|publish|purchase|buy|pay|checkout|submit|password|security|install|uninstall|shell|command|terminal|format|transfer|revoke/i;

// ---------------- Live Native Companion Agent WebSocket Registry ----------------

interface LiveAgentSocketEntry {
  deviceId: string;
  userId: number;
  ws: WebSocket;
  capabilities: DeviceCapabilitiesManifest;
}

const activeAgentSockets = new Map<string, LiveAgentSocketEntry>();

export function registerAgentSocket(entry: LiveAgentSocketEntry) {
  const existing = activeAgentSockets.get(entry.deviceId);
  if (existing && existing.ws !== entry.ws) {
    try {
      existing.ws.close(1000, 'Replaced by newer agent session.');
    } catch {
      // ignore
    }
  }
  activeAgentSockets.set(entry.deviceId, entry);
}

export function unregisterAgentSocket(deviceId: string, ws: WebSocket) {
  const existing = activeAgentSockets.get(deviceId);
  if (existing && existing.ws === ws) {
    activeAgentSockets.delete(deviceId);
  }
}

export function isAgentSocketOnline(deviceId: string): boolean {
  const entry = activeAgentSockets.get(deviceId);
  return Boolean(entry && entry.ws.readyState === 1);
}

export async function dispatchCommandToOnlineAgent(
  userId: number,
  command: {
    action: string;
    target?: string;
    payload?: Record<string, unknown>;
    requiredCapability?: keyof DeviceCapabilitiesManifest;
  }
): Promise<{ dispatched: boolean; deviceName?: string; reason?: string }> {
  const userAgents = Array.from(activeAgentSockets.values()).filter(
    (entry) => entry.userId === userId && entry.ws.readyState === 1
  );
  if (userAgents.length === 0) {
    return {
      dispatched: false,
      reason:
        'No online native FAIZA Companion Agent is connected. Browser sandbox cannot directly control external OS windows without a paired Windows/Android Companion Agent.',
    };
  }
  const matched =
    (command.requiredCapability
      ? userAgents.find((a) => a.capabilities[command.requiredCapability!])
      : userAgents[0]) || null;

  if (!matched) {
    return {
      dispatched: false,
      reason: `Connected companion agent does not advertise capability "${command.requiredCapability}".`,
    };
  }

  const [devRow] = await db
    .select()
    .from(deviceConnections)
    .where(and(eq(deviceConnections.id, matched.deviceId), eq(deviceConnections.userId, userId)))
    .limit(1);

  if (!devRow || devRow.status === 'REVOKED') {
    unregisterAgentSocket(matched.deviceId, matched.ws);
    return { dispatched: false, reason: 'Connected agent authorization was revoked.' };
  }

  matched.ws.send(
    JSON.stringify({
      type: 'execute_action',
      commandId: crypto.randomUUID(),
      action: command.action,
      target: command.target || '',
      payload: command.payload || {},
      issuedAt: new Date().toISOString(),
    })
  );

  return { dispatched: true, deviceName: devRow.name };
}

export function broadcastEmergencyStopToUserAgents(userId: number, reason: string) {
  for (const entry of activeAgentSockets.values()) {
    if (entry.userId === userId && entry.ws.readyState === 1) {
      try {
        entry.ws.send(
          JSON.stringify({
            type: 'emergency_stop',
            reason,
            issuedAt: new Date().toISOString(),
          })
        );
      } catch {
        // ignore send errors during emergency stop
      }
    }
  }
}

export function hashPairingToken(rawToken: string): string {
  return crypto.createHash('sha256').update(rawToken.trim()).digest('hex');
}

export async function authenticateAgentToken(deviceId: string, rawToken: string) {
  if (!deviceId || !rawToken) return null;
  const [row] = await db
    .select()
    .from(deviceConnections)
    .where(eq(deviceConnections.id, deviceId))
    .limit(1);
  if (!row || row.status === 'REVOKED') return null;
  const providedHash = hashPairingToken(rawToken);
  const a = Buffer.from(row.tokenHash, 'hex');
  const b = Buffer.from(providedHash, 'hex');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  return row;
}

// ---------------- Permissions CRUD ----------------

export async function ensureUserPermissionsBootstrapped(userId: number) {
  const existing = await db
    .select()
    .from(permissionRecords)
    .where(eq(permissionRecords.userId, userId));
  const existingKeys = new Set(existing.map((r) => r.permissionKey));

  const missing = PERMISSION_CATALOG.filter((item) => !existingKeys.has(item.permissionKey));
  if (missing.length > 0) {
    await db
      .insert(permissionRecords)
      .values(
        missing.map((item) => ({
          userId,
          permissionKey: item.permissionKey,
          granted: item.defaultGranted,
          requiresConfirmation: item.defaultRequiresConfirmation,
        }))
      )
      .onConflictDoNothing();
  }
}

export async function listUserPermissions(userId: number): Promise<PermissionRecordItem[]> {
  await ensureUserPermissionsBootstrapped(userId);
  const rows = await db
    .select()
    .from(permissionRecords)
    .where(eq(permissionRecords.userId, userId));
  const byKey = new Map(rows.map((r) => [r.permissionKey, r]));

  return PERMISSION_CATALOG.map((meta) => {
    const rec = byKey.get(meta.permissionKey);
    return {
      id: rec?.id,
      permissionKey: meta.permissionKey,
      label: meta.label,
      description: meta.description,
      riskLevel: meta.riskLevel,
      granted: rec ? rec.granted : meta.defaultGranted,
      requiresConfirmation: rec ? rec.requiresConfirmation : meta.defaultRequiresConfirmation,
      updatedAt: rec?.updatedAt?.toISOString(),
    };
  });
}

export async function updateUserPermission(
  userId: number,
  permissionKey: PermissionKey,
  patch: { granted?: boolean; requiresConfirmation?: boolean }
): Promise<PermissionRecordItem | null> {
  const meta = PERMISSION_CATALOG.find((p) => p.permissionKey === permissionKey);
  if (!meta) return null;

  await ensureUserPermissionsBootstrapped(userId);
  const [existing] = await db
    .select()
    .from(permissionRecords)
    .where(
      and(
        eq(permissionRecords.userId, userId),
        eq(permissionRecords.permissionKey, permissionKey)
      )
    )
    .limit(1);

  const nextGranted =
    typeof patch.granted === 'boolean' ? patch.granted : existing?.granted ?? meta.defaultGranted;
  const nextConfirm =
    typeof patch.requiresConfirmation === 'boolean'
      ? patch.requiresConfirmation
      : existing?.requiresConfirmation ?? meta.defaultRequiresConfirmation;

  const [updated] = await db
    .update(permissionRecords)
    .set({
      granted: nextGranted,
      requiresConfirmation: nextConfirm,
      updatedAt: new Date(),
    })
    .where(
      and(
        eq(permissionRecords.userId, userId),
        eq(permissionRecords.permissionKey, permissionKey)
      )
    )
    .returning();

  await db.insert(actionLogs).values({
    userId,
    module: 'DEVICE',
    action: 'update_permission',
    target: permissionKey,
    status: nextGranted ? 'ALLOWED' : 'BLOCKED',
    details: { granted: nextGranted, requiresConfirmation: nextConfirm },
  });

  return {
    id: updated.id,
    permissionKey: meta.permissionKey,
    label: meta.label,
    description: meta.description,
    riskLevel: meta.riskLevel,
    granted: updated.granted,
    requiresConfirmation: updated.requiresConfirmation,
    updatedAt: updated.updatedAt.toISOString(),
  };
}

// ---------------- Device Connections & Native Agent Pairing ----------------

function mapDeviceRow(row: typeof deviceConnections.$inferSelect): DeviceConnectionRecord {
  const live = row.agentType === 'WEB_SANDBOX' ? true : isAgentSocketOnline(row.id);
  const status: DeviceConnectionRecord['status'] =
    row.status === 'REVOKED'
      ? 'REVOKED'
      : live || row.agentType === 'WEB_SANDBOX'
        ? 'ONLINE'
        : 'OFFLINE';

  return {
    id: row.id,
    name: row.name,
    platform: (row.platform as DeviceConnectionRecord['platform']) || 'WEB',
    agentType: (row.agentType as DeviceConnectionRecord['agentType']) || 'WEB_SANDBOX',
    capabilities: row.capabilities,
    status,
    lastHeartbeatAt: row.lastHeartbeatAt ? row.lastHeartbeatAt.toISOString() : null,
    createdAt: row.createdAt.toISOString(),
  };
}

export async function listDeviceConnections(userId: number): Promise<DeviceConnectionRecord[]> {
  const existing = await db
    .select()
    .from(deviceConnections)
    .where(eq(deviceConnections.userId, userId))
    .orderBy(desc(deviceConnections.createdAt));

  if (!existing.some((d) => d.agentType === 'WEB_SANDBOX')) {
    await db.insert(deviceConnections).values({
      userId,
      name: 'FAIZA Web & Inbuilt Browser Adapter',
      platform: 'WEB',
      agentType: 'WEB_SANDBOX',
      tokenHash: hashPairingToken(`web-sandbox-${userId}`),
      capabilities: {
        supportsMouse: false,
        supportsKeyboard: false,
        supportsAppLaunch: false,
        supportsScreenCapture: true,
        supportsBrowserDom: true,
      },
      status: 'ONLINE',
      lastHeartbeatAt: new Date(),
    });
    const refreshed = await db
      .select()
      .from(deviceConnections)
      .where(eq(deviceConnections.userId, userId))
      .orderBy(desc(deviceConnections.createdAt));
    return refreshed.map(mapDeviceRow);
  }

  return existing.map(mapDeviceRow);
}

export async function createAgentPairing(
  userId: number,
  params: {
    name: string;
    platform: 'WINDOWS' | 'ANDROID' | 'MACOS' | 'LINUX';
  }
): Promise<{ device: DeviceConnectionRecord; pairingToken: string }> {
  const rawToken = `fz_agent_${crypto.randomBytes(24).toString('hex')}`;
  const agentType =
    params.platform === 'ANDROID' ? 'ANDROID_ACCESSIBILITY' : 'WINDOWS_NATIVE';

  const capabilities: DeviceCapabilitiesManifest = {
    supportsMouse: params.platform !== 'ANDROID',
    supportsKeyboard: true,
    supportsAppLaunch: true,
    supportsScreenCapture: true,
    supportsBrowserDom: false,
  };

  const [created] = await db
    .insert(deviceConnections)
    .values({
      userId,
      name: (params.name || `${params.platform} Companion Agent`).trim().slice(0, 100),
      platform: params.platform,
      agentType,
      tokenHash: hashPairingToken(rawToken),
      capabilities,
      status: 'OFFLINE',
    })
    .returning();

  await db.insert(actionLogs).values({
    userId,
    module: 'DEVICE',
    action: 'create_agent_pairing',
    target: created.name,
    status: 'ALLOWED',
    details: { platform: created.platform, deviceId: created.id },
  });

  return {
    device: mapDeviceRow(created),
    pairingToken: rawToken,
  };
}

export async function revokeDeviceConnection(userId: number, deviceId: string): Promise<boolean> {
  const [target] = await db
    .select()
    .from(deviceConnections)
    .where(and(eq(deviceConnections.id, deviceId), eq(deviceConnections.userId, userId)))
    .limit(1);
  if (!target || target.agentType === 'WEB_SANDBOX') return false;

  await db
    .update(deviceConnections)
    .set({ status: 'REVOKED' })
    .where(and(eq(deviceConnections.id, deviceId), eq(deviceConnections.userId, userId)));

  const live = activeAgentSockets.get(deviceId);
  if (live) {
    try {
      live.ws.close(1008, 'Device pairing revoked by user.');
    } catch {
      // ignore
    }
    activeAgentSockets.delete(deviceId);
  }

  await db.insert(actionLogs).values({
    userId,
    module: 'DEVICE',
    action: 'revoke_device_agent',
    target: target.name,
    status: 'STOPPED',
    details: { deviceId },
  });

  return true;
}

// ---------------- Action Permission Mapping & Safety Checks ----------------

function mapActionToPermissionKey(actionType: string): PermissionKey {
  const low = actionType.toLowerCase();
  if (low.includes('screen') || low.includes('vision') || low.includes('ocr')) {
    return 'screen_analysis';
  }
  if (low.includes('mouse') || low.includes('click') || low.includes('move') || low.includes('drag')) {
    return 'mouse_control';
  }
  if (low.includes('key') || low.includes('shortcut') || low.includes('hotkey')) {
    return 'keyboard_control';
  }
  if (low.includes('type') || low.includes('text') || low.includes('fill') || low.includes('input')) {
    return 'text_input';
  }
  if (low.includes('launch') || low.includes('open_app')) {
    return 'app_launching';
  }
  if (low.includes('file')) {
    return 'file_access';
  }
  if (
    low.includes('browser') ||
    low.includes('search') ||
    low.includes('open_url') ||
    low.includes('scroll') ||
    low.includes('tab')
  ) {
    return 'browser_access';
  }
  return 'device_automation';
}

function isStepSensitive(actionType: string, target: string, payload?: Record<string, unknown> | null): boolean {
  const combined = `${actionType} ${target} ${JSON.stringify(payload || {})}`;
  return SENSITIVE_ACTION_PATTERN.test(combined);
}

// ---------------- Automation Task Planning & Step-by-Step Execution Loop ----------------

function mapStepRow(row: typeof automationSteps.$inferSelect): AutomationStepRecord {
  return {
    id: row.id,
    taskId: row.taskId,
    stepIndex: row.stepIndex,
    actionType: row.actionType,
    target: row.target,
    payload: row.payload ?? null,
    requiresConfirmation: row.requiresConfirmation,
    status: (row.status as AutomationStepRecord['status']) || 'PENDING',
    verificationSummary: row.verificationSummary ?? null,
    executedAt: row.executedAt ? row.executedAt.toISOString() : null,
  };
}

function mapTaskRow(
  row: typeof automationTasks.$inferSelect,
  steps: AutomationStepRecord[]
): AutomationTaskRecord {
  return {
    id: row.id,
    title: row.title,
    goal: row.goal,
    status: (row.status as AutomationTaskRecord['status']) || 'PLANNED',
    requiresConfirmation: row.requiresConfirmation,
    confirmedAt: row.confirmedAt ? row.confirmedAt.toISOString() : null,
    errorMessage: row.errorMessage ?? null,
    createdAt: row.createdAt.toISOString(),
    completedAt: row.completedAt ? row.completedAt.toISOString() : null,
    steps,
  };
}

export async function listAutomationTasks(userId: number): Promise<AutomationTaskRecord[]> {
  const tasks = await db
    .select()
    .from(automationTasks)
    .where(eq(automationTasks.userId, userId))
    .orderBy(desc(automationTasks.createdAt))
    .limit(25);

  if (tasks.length === 0) return [];
  const taskIds = tasks.map((t) => t.id);
  const steps = await db
    .select()
    .from(automationSteps)
    .where(inArray(automationSteps.taskId, taskIds));

  return tasks.map((task) => {
    const taskSteps = steps
      .filter((s) => s.taskId === task.id)
      .sort((a, b) => a.stepIndex - b.stepIndex)
      .map(mapStepRow);
    return mapTaskRow(task, taskSteps);
  });
}

export async function createAutomationTask(
  userId: number,
  params: {
    title: string;
    goal: string;
    steps: Array<{
      actionType: string;
      target?: string;
      payload?: Record<string, unknown>;
    }>;
  }
): Promise<AutomationTaskRecord> {
  await ensureUserPermissionsBootstrapped(userId);
  const perms = await listUserPermissions(userId);
  const permMap = new Map(perms.map((p) => [p.permissionKey, p]));

  const normalizedSteps = params.steps.slice(0, 12).map((s, idx) => {
    const actionType = (s.actionType || 'browser_navigate').trim().slice(0, 80);
    const target = (s.target || '').trim().slice(0, 400);
    const permKey = mapActionToPermissionKey(actionType);
    const perm = permMap.get(permKey);
    const sensitive =
      isStepSensitive(actionType, target, s.payload) || Boolean(perm?.requiresConfirmation);
    return {
      stepIndex: idx + 1,
      actionType,
      target,
      payload: s.payload || {},
      requiresConfirmation: sensitive,
    };
  });

  const taskRequiresConfirm = normalizedSteps.some((s) => s.requiresConfirmation);

  const [createdTask] = await db
    .insert(automationTasks)
    .values({
      userId,
      title: (params.title || 'Automation Plan').trim().slice(0, 140),
      goal: (params.goal || params.title).trim().slice(0, 600),
      status: taskRequiresConfirm ? 'AWAITING_CONFIRMATION' : 'PLANNED',
      requiresConfirmation: taskRequiresConfirm,
    })
    .returning();

  const insertedSteps =
    normalizedSteps.length > 0
      ? await db
          .insert(automationSteps)
          .values(
            normalizedSteps.map((s) => ({
              taskId: createdTask.id,
              userId,
              stepIndex: s.stepIndex,
              actionType: s.actionType,
              target: s.target,
              payload: s.payload,
              requiresConfirmation: s.requiresConfirmation,
              status: s.requiresConfirmation ? 'AWAITING_CONFIRMATION' : 'PENDING',
            }))
          )
          .returning()
      : [];

  await db.insert(actionLogs).values({
    userId,
    module: 'AUTOMATION',
    action: 'create_automation_plan',
    target: createdTask.title,
    status: taskRequiresConfirm ? 'PENDING_CONFIRM' : 'ALLOWED',
    details: { taskId: createdTask.id, stepCount: insertedSteps.length },
  });

  return mapTaskRow(
    createdTask,
    insertedSteps.sort((a, b) => a.stepIndex - b.stepIndex).map(mapStepRow)
  );
}

export async function executeAutomationTask(
  userId: number,
  taskId: string,
  options: { confirmed?: boolean } = {}
): Promise<{
  task: AutomationTaskRecord | null;
  clientActions: ClientActionCommand[];
  blockedReason?: string;
  requiresConfirmation?: boolean;
}> {
  const [task] = await db
    .select()
    .from(automationTasks)
    .where(and(eq(automationTasks.id, taskId), eq(automationTasks.userId, userId)))
    .limit(1);

  if (!task) {
    return { task: null, clientActions: [], blockedReason: 'Automation task not found.' };
  }

  if (task.status === 'CANCELLED') {
    return { task: null, clientActions: [], blockedReason: 'Task was cancelled via stop.' };
  }

  const steps = await db
    .select()
    .from(automationSteps)
    .where(and(eq(automationSteps.taskId, taskId), eq(automationSteps.userId, userId)));
  steps.sort((a, b) => a.stepIndex - b.stepIndex);

  const perms = await listUserPermissions(userId);
  const permMap = new Map(perms.map((p) => [p.permissionKey, p]));

  if (task.requiresConfirmation && !task.confirmedAt && !options.confirmed) {
    await db
      .update(automationTasks)
      .set({ status: 'AWAITING_CONFIRMATION' })
      .where(eq(automationTasks.id, taskId));
    return {
      task: mapTaskRow(
        { ...task, status: 'AWAITING_CONFIRMATION' },
        steps.map(mapStepRow)
      ),
      clientActions: [],
      requiresConfirmation: true,
      blockedReason:
        'This plan includes sensitive or device-level steps. Explicit user confirmation is required before execution.',
    };
  }

  const confirmedAt = task.confirmedAt || (options.confirmed ? new Date() : null);
  await db
    .update(automationTasks)
    .set({ status: 'RUNNING', confirmedAt })
    .where(eq(automationTasks.id, taskId));

  const clientActions: ClientActionCommand[] = [];

  for (const step of steps) {
    // Re-check task cancellation in case Emergency Stop triggered mid-loop
    const [freshTask] = await db
      .select()
      .from(automationTasks)
      .where(eq(automationTasks.id, taskId))
      .limit(1);
    if (!freshTask || freshTask.status === 'CANCELLED') {
      return {
        task: freshTask ? mapTaskRow(freshTask, steps.map(mapStepRow)) : null,
        clientActions,
        blockedReason: 'Execution halted by Emergency Stop.',
      };
    }

    const permKey = mapActionToPermissionKey(step.actionType);
    const perm = permMap.get(permKey);
    if (!perm || !perm.granted) {
      const reason = `Permission "${perm?.label || permKey}" is currently disabled.`;
      await db
        .update(automationSteps)
        .set({ status: 'FAILED', verificationSummary: reason, executedAt: new Date() })
        .where(eq(automationSteps.id, step.id));
      await db
        .update(automationTasks)
        .set({ status: 'FAILED', errorMessage: reason })
        .where(eq(automationTasks.id, taskId));
      await db.insert(actionLogs).values({
        userId,
        module: 'AUTOMATION',
        action: step.actionType,
        target: step.target,
        status: 'BLOCKED',
        details: { taskId, stepId: step.id, permKey, reason },
      });
      const updatedSteps = await db
        .select()
        .from(automationSteps)
        .where(eq(automationSteps.taskId, taskId));
      const [failedTask] = await db
        .select()
        .from(automationTasks)
        .where(eq(automationTasks.id, taskId));
      return {
        task: mapTaskRow(
          failedTask,
          updatedSteps.sort((a, b) => a.stepIndex - b.stepIndex).map(mapStepRow)
        ),
        clientActions,
        blockedReason: reason,
      };
    }

    await db
      .update(automationSteps)
      .set({ status: 'RUNNING' })
      .where(eq(automationSteps.id, step.id));

    let verifiedSummary = '';
    try {
      const act = step.actionType.toLowerCase();
      if (act === 'browser_search') {
        const q = step.target || String(step.payload?.query || '');
        const searchRes = await searchWebWithGemini(userId, q);
        if (searchRes.error) throw new Error(searchRes.error);
        verifiedSummary = `Found ${searchRes.results.length} real web results for "${q}".`;
        clientActions.push({
          type: 'browser_search',
          query: q,
          summary: searchRes.answerSummary,
          results: searchRes.results,
        });
      } else if (act === 'browser_open_url' || act === 'browser_navigate' || act === 'browser_read_page') {
        const targetUrl = step.target || String(step.payload?.url || '');
        const page = await fetchReadableWebpage(userId, targetUrl, true);
        verifiedSummary = `Loaded & extracted "${page.title}" (${page.textContent.length} chars).`;
        clientActions.push({
          type: 'browser_navigate',
          url: page.finalUrl,
          title: page.title,
          openInNewTab: Boolean(step.payload?.openInNewTab),
        });
      } else if (
        act === 'browser_scroll_down' ||
        act === 'browser_scroll_up' ||
        act === 'browser_scroll_top' ||
        act === 'browser_reload' ||
        act === 'browser_back' ||
        act === 'browser_forward'
      ) {
        const domMap: Record<
          string,
          Extract<ClientActionCommand, { type: 'execute_browser_dom_action' }>['action']
        > = {
          browser_scroll_down: 'scroll_down',
          browser_scroll_up: 'scroll_up',
          browser_scroll_top: 'scroll_top',
          browser_reload: 'reload_tab',
          browser_back: 'go_back',
          browser_forward: 'go_forward',
        };
        clientActions.push({
          type: 'execute_browser_dom_action',
          action: domMap[act],
          value: step.target || undefined,
        });
        verifiedSummary = `Executed in-app browser action "${domMap[act]}".`;
      } else if (act === 'open_screen_vision') {
        clientActions.push({ type: 'open_screen_vision', analyzeNow: true, prompt: step.target });
        verifiedSummary = 'Opened FAIZA Screen Vision inspector.';
      } else if (act.startsWith('mobile_')) {
        const sub = act.replace(/^mobile_/, '') as
          | 'open_app'
          | 'open_settings'
          | 'volume'
          | 'flashlight'
          | 'clipboard'
          | 'global_action'
          | 'swipe'
          | 'tap'
          | 'type_text'
          | 'device_status';
        clientActions.push({
          type: 'mobile_device_action',
          action: sub,
          target: step.target,
          value: typeof step.payload?.value === 'string' ? step.payload.value : undefined,
        });
        // Also relay to any online paired Android WS agent if present
        const relay = await dispatchCommandToOnlineAgent(userId, {
          action: step.actionType,
          target: step.target,
          payload: step.payload || {},
        });
        verifiedSummary = relay.dispatched
          ? `Executed mobile action "${sub}" locally & relayed to "${relay.deviceName}".`
          : `Dispatched on-device mobile action "${sub}" (${step.target || 'default'}).`;
      } else {
        // Requires native OS Companion Agent (mouse, keyboard, app launch, file ops)
        const capNeed: keyof DeviceCapabilitiesManifest =
          act.includes('mouse') || act.includes('click')
            ? 'supportsMouse'
            : act.includes('app')
              ? 'supportsAppLaunch'
              : 'supportsKeyboard';

        const relay = await dispatchCommandToOnlineAgent(userId, {
          action: step.actionType,
          target: step.target,
          payload: step.payload || {},
          requiredCapability: capNeed,
        });
        if (!relay.dispatched) {
          throw new Error(relay.reason || 'Native Companion Agent required for OS-level control.');
        }
        verifiedSummary = `Dispatched to paired native agent "${relay.deviceName}".`;
      }

      await db
        .update(automationSteps)
        .set({
          status: 'VERIFIED',
          verificationSummary: verifiedSummary,
          executedAt: new Date(),
        })
        .where(eq(automationSteps.id, step.id));

      await db.insert(actionLogs).values({
        userId,
        module: 'AUTOMATION',
        action: step.actionType,
        target: step.target,
        status: 'EXECUTED',
        details: { taskId, stepId: step.id, verifiedSummary },
      });
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : 'Step execution failed.';
      await db
        .update(automationSteps)
        .set({ status: 'FAILED', verificationSummary: errMsg, executedAt: new Date() })
        .where(eq(automationSteps.id, step.id));
      await db
        .update(automationTasks)
        .set({ status: 'FAILED', errorMessage: errMsg })
        .where(eq(automationTasks.id, taskId));
      await db.insert(actionLogs).values({
        userId,
        module: 'AUTOMATION',
        action: step.actionType,
        target: step.target,
        status: 'FAILED',
        details: { taskId, stepId: step.id, error: errMsg },
      });
      const updatedSteps = await db
        .select()
        .from(automationSteps)
        .where(eq(automationSteps.taskId, taskId));
      const [failedTask] = await db
        .select()
        .from(automationTasks)
        .where(eq(automationTasks.id, taskId));
      return {
        task: mapTaskRow(
          failedTask,
          updatedSteps.sort((a, b) => a.stepIndex - b.stepIndex).map(mapStepRow)
        ),
        clientActions,
        blockedReason: errMsg,
      };
    }
  }

  const [completedTask] = await db
    .update(automationTasks)
    .set({ status: 'COMPLETED', completedAt: new Date(), errorMessage: null })
    .where(eq(automationTasks.id, taskId))
    .returning();

  const finalSteps = await db
    .select()
    .from(automationSteps)
    .where(eq(automationSteps.taskId, taskId));

  return {
    task: mapTaskRow(
      completedTask,
      finalSteps.sort((a, b) => a.stepIndex - b.stepIndex).map(mapStepRow)
    ),
    clientActions,
  };
}

export async function emergencyStopAll(userId: number, reason = 'User triggered Emergency Stop') {
  const cancelledTasks = await db
    .update(automationTasks)
    .set({ status: 'CANCELLED', errorMessage: reason })
    .where(
      and(
        eq(automationTasks.userId, userId),
        inArray(automationTasks.status, ['PLANNED', 'AWAITING_CONFIRMATION', 'RUNNING'])
      )
    )
    .returning();

  await db
    .update(automationSteps)
    .set({ status: 'CANCELLED', verificationSummary: reason })
    .where(
      and(
        eq(automationSteps.userId, userId),
        inArray(automationSteps.status, ['PENDING', 'AWAITING_CONFIRMATION', 'RUNNING'])
      )
    );

  const stoppedScreens = await db
    .update(screenShareSessions)
    .set({ status: 'STOPPED', endedAt: new Date() })
    .where(
      and(
        eq(screenShareSessions.userId, userId),
        inArray(screenShareSessions.status, ['ACTIVE', 'PAUSED'])
      )
    )
    .returning();

  broadcastEmergencyStopToUserAgents(userId, reason);

  await db.insert(actionLogs).values({
    userId,
    module: 'AUTOMATION',
    action: 'emergency_stop_all',
    target: 'ALL_SUBSYSTEMS',
    status: 'STOPPED',
    details: {
      reason,
      cancelledTasksCount: cancelledTasks.length,
      stoppedScreenSessionsCount: stoppedScreens.length,
    },
  });

  return {
    stopped: true,
    cancelledTasksCount: cancelledTasks.length,
    stoppedScreenSessionsCount: stoppedScreens.length,
    reason,
  };
}

export async function listActionLogs(userId: number, limit = 60): Promise<ActionLogEntry[]> {
  const rows = await db
    .select()
    .from(actionLogs)
    .where(eq(actionLogs.userId, userId))
    .orderBy(desc(actionLogs.createdAt))
    .limit(Math.min(120, Math.max(1, limit)));

  return rows.map((r) => ({
    id: r.id,
    module: (r.module as ActionLogEntry['module']) || 'AUTOMATION',
    action: r.action,
    target: r.target,
    status: (r.status as ActionLogEntry['status']) || 'EXECUTED',
    details: r.details ?? null,
    createdAt: r.createdAt.toISOString(),
  }));
}
