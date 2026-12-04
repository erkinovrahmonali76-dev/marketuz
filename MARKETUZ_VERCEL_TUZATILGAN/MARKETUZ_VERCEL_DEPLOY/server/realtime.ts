import type { ServerWebSocket } from 'bun'

type WS = ServerWebSocket<{ userId: string }>

const sockets = new Map<string, Set<WS>>()

export function registerSocket(ws: WS) {
  const set = sockets.get(ws.data.userId) ?? new Set<WS>()
  set.add(ws)
  sockets.set(ws.data.userId, set)
}

export function unregisterSocket(ws: WS) {
  const set = sockets.get(ws.data.userId)
  if (!set) return
  set.delete(ws)
  if (!set.size) sockets.delete(ws.data.userId)
}

export function isOnline(userId: string) {
  return (sockets.get(userId)?.size ?? 0) > 0
}

export function broadcast(userId: string, payload: unknown) {
  const set = sockets.get(userId)
  if (!set?.size) return
  const data = JSON.stringify(payload)
  for (const ws of set) {
    try {
      ws.send(data)
    } catch {
      /* socket already closed */
    }
  }
}

export type SocketMessage =
  | { type: 'message'; chatId: string; message: unknown }
  | { type: 'read'; chatId: string; by: string }
  | { type: 'notification'; notification: unknown }
  | { type: 'typing'; chatId: string; userId: string }
