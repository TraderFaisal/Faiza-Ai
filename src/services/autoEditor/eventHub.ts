import type { WebSocket } from 'ws';
import type { AutoEditorWsEvent } from '../../types/autoEditor.ts';

interface AutoEditorClientConn {
  userId: number;
  ws: WebSocket;
  subscribedProjectIds: Set<string>;
}

const clientsByUser = new Map<number, Set<AutoEditorClientConn>>();

export function registerAutoEditorSocket(userId: number, ws: WebSocket): AutoEditorClientConn {
  const conn: AutoEditorClientConn = {
    userId,
    ws,
    subscribedProjectIds: new Set(),
  };
  let set = clientsByUser.get(userId);
  if (!set) {
    set = new Set();
    clientsByUser.set(userId, set);
  }
  set.add(conn);
  return conn;
}

export function unregisterAutoEditorSocket(conn: AutoEditorClientConn): void {
  const set = clientsByUser.get(conn.userId);
  if (!set) return;
  set.delete(conn);
  if (set.size === 0) clientsByUser.delete(conn.userId);
}

export function broadcastAutoEditorEvent(userId: number, event: AutoEditorWsEvent): void {
  const set = clientsByUser.get(userId);
  if (!set || set.size === 0) return;

  const serialized = JSON.stringify(event);
  for (const conn of set) {
    if (conn.ws.readyState !== conn.ws.OPEN) continue;
    if (
      event.projectId &&
      conn.subscribedProjectIds.size > 0 &&
      !conn.subscribedProjectIds.has(event.projectId) &&
      !conn.subscribedProjectIds.has('*')
    ) {
      continue;
    }
    try {
      conn.ws.send(serialized);
    } catch {
      // ignore transient closed-socket send failures
    }
  }
}

export function getActiveAutoEditorSocketCount(userId?: number): number {
  if (typeof userId === 'number') {
    return clientsByUser.get(userId)?.size ?? 0;
  }
  let total = 0;
  for (const set of clientsByUser.values()) total += set.size;
  return total;
}
