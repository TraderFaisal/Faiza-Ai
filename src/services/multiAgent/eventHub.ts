import type { WebSocket } from 'ws';
import type { MultiAgentWsEvent } from '../../types/multiAgent.ts';

interface MultiAgentClientConn {
  userId: number;
  ws: WebSocket;
  subscribedRunIds: Set<string>;
}

const clientsByUser = new Map<number, Set<MultiAgentClientConn>>();

export function registerMultiAgentSocket(userId: number, ws: WebSocket): MultiAgentClientConn {
  const conn: MultiAgentClientConn = {
    userId,
    ws,
    subscribedRunIds: new Set(),
  };
  let set = clientsByUser.get(userId);
  if (!set) {
    set = new Set();
    clientsByUser.set(userId, set);
  }
  set.add(conn);
  return conn;
}

export function unregisterMultiAgentSocket(conn: MultiAgentClientConn): void {
  const set = clientsByUser.get(conn.userId);
  if (!set) return;
  set.delete(conn);
  if (set.size === 0) clientsByUser.delete(conn.userId);
}

export function broadcastMultiAgentEvent(userId: number, event: MultiAgentWsEvent): void {
  const set = clientsByUser.get(userId);
  if (!set || set.size === 0) return;

  const serialized = JSON.stringify(event);
  for (const conn of set) {
    if (conn.ws.readyState !== conn.ws.OPEN) continue;
    if (
      event.runId &&
      conn.subscribedRunIds.size > 0 &&
      !conn.subscribedRunIds.has(event.runId) &&
      !conn.subscribedRunIds.has('*')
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

export function getActiveMultiAgentSocketCount(userId?: number): number {
  if (typeof userId === 'number') {
    return clientsByUser.get(userId)?.size ?? 0;
  }
  let total = 0;
  for (const set of clientsByUser.values()) total += set.size;
  return total;
}
