import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { api, ApiError, type Me, type Notification } from './api'

type Theme = 'dark' | 'light'
type Toast = { id: number; text: string; kind: 'ok' | 'err' | 'info' }

type AuthState = {
  me: Me | null
  loading: boolean
  refresh: () => Promise<void>
  login: (email: string, password: string) => Promise<Me>
  register: (data: Record<string, string>) => Promise<Me>
  logout: () => Promise<void>
  setMe: (me: Me | null) => void
}

type NotifyState = {
  items: Notification[]
  unread: number
  refresh: () => Promise<void>
  markAll: () => Promise<void>
}

const ThemeCtx = createContext<{ theme: Theme; toggle: () => void; set: (t: Theme) => void }>({ theme: 'dark', toggle: () => {}, set: () => {} })
const AuthCtx = createContext<AuthState>(null as unknown as AuthState)
const ToastCtx = createContext<{ push: (text: string, kind?: Toast['kind']) => void }>({ push: () => {} })
const NotifyCtx = createContext<NotifyState>(null as unknown as NotifyState)

export const useTheme = () => useContext(ThemeCtx)
export const useAuth = () => useContext(AuthCtx)
export const useToast = () => useContext(ToastCtx)
export const useNotify = () => useContext(NotifyCtx)

/* ── live socket ──────────────────────────────────────────────────── */
type Listener = (msg: any) => void
const listeners = new Set<Listener>()
let socket: WebSocket | null = null
let reconnectTimer: ReturnType<typeof setTimeout> | null = null

function connectSocket() {
  if (socket && (socket.readyState === WebSocket.OPEN || socket.readyState === WebSocket.CONNECTING)) return
  const proto = window.location.protocol === 'https:' ? 'wss' : 'ws'
  socket = new WebSocket(`${proto}://${window.location.host}/api/ws`)
  socket.onmessage = (event) => {
    try {
      const msg = JSON.parse(event.data)
      listeners.forEach((l) => l(msg))
    } catch {
      /* ignore */
    }
  }
  socket.onclose = () => {
    socket = null
    if (listeners.size && !reconnectTimer) {
      reconnectTimer = setTimeout(() => {
        reconnectTimer = null
        if (listeners.size) connectSocket()
      }, 3000)
    }
  }
}

export function useSocket(handler: Listener) {
  const ref = useRef(handler)
  ref.current = handler
  useEffect(() => {
    const fn = (msg: any) => ref.current(msg)
    listeners.add(fn)
    connectSocket()
    return () => {
      listeners.delete(fn)
    }
  }, [])
}

/* ── providers ────────────────────────────────────────────────────── */
export function AppProviders({ children }: { children: React.ReactNode }) {
  const [theme, setThemeState] = useState<Theme>(() => (localStorage.getItem('marketuz_theme') as Theme) || 'dark')
  const [me, setMe] = useState<Me | null>(null)
  const [loading, setLoading] = useState(true)
  const [toasts, setToasts] = useState<Toast[]>([])
  const [items, setItems] = useState<Notification[]>([])
  const [unread, setUnread] = useState(0)

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme)
    localStorage.setItem('marketuz_theme', theme)
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'dark' ? '#05070f' : '#f5f7fc')
  }, [theme])

  const push = useCallback((text: string, kind: Toast['kind'] = 'info') => {
    const id = Date.now() + Math.random()
    setToasts((t) => [...t, { id, text, kind }])
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 4200)
  }, [])

  const refresh = useCallback(async () => {
    try {
      const data = await api<{ user: Me }>('/api/auth/me')
      setMe(data.user)
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) setMe(null)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    refresh()
  }, [refresh])

  const loadNotifications = useCallback(async () => {
    try {
      const data = await api<{ items: Notification[]; unread: number }>('/api/notifications')
      setItems(data.items)
      setUnread(data.unread)
    } catch {
      /* signed out */
    }
  }, [])

  useEffect(() => {
    if (!me) {
      setItems([])
      setUnread(0)
      return
    }
    loadNotifications()
    connectSocket()
    const timer = setInterval(loadNotifications, 45_000)
    return () => clearInterval(timer)
  }, [me, loadNotifications])

  const markAll = useCallback(async () => {
    await api('/api/notifications/read', { method: 'POST', body: {} })
    setItems((list) => list.map((n) => ({ ...n, read_at: n.read_at ?? new Date().toISOString() })))
    setUnread(0)
  }, [])

  const login = useCallback(async (email: string, password: string) => {
    const data = await api<{ user: Me }>('/api/auth/login', { body: { email, password } })
    setMe(data.user)
    return data.user
  }, [])

  const register = useCallback(async (payload: Record<string, string>) => {
    const data = await api<{ user: Me }>('/api/auth/register', { body: payload })
    setMe(data.user)
    return data.user
  }, [])

  const logout = useCallback(async () => {
    await api('/api/auth/logout', { method: 'POST', body: {} })
    setMe(null)
  }, [])

  const authValue = useMemo<AuthState>(() => ({ me, loading, refresh, login, register, logout, setMe }), [me, loading, refresh, login, register, logout])

  return (
    <ThemeCtx.Provider value={{ theme, toggle: () => setThemeState((t) => (t === 'dark' ? 'light' : 'dark')), set: setThemeState }}>
      <AuthCtx.Provider value={authValue}>
        <ToastCtx.Provider value={{ push }}>
          <NotifyCtx.Provider value={{ items, unread, refresh: loadNotifications, markAll }}>
            {children}
            <div className="fixed bottom-4 right-4 z-[100] flex w-[min(92vw,22rem)] flex-col gap-2">
              {toasts.map((t) => (
                <div
                  key={t.id}
                  className="card animate-[fadeIn_.2s_ease] px-4 py-3 text-sm"
                  style={{
                    borderLeft: `3px solid ${t.kind === 'ok' ? 'var(--success)' : t.kind === 'err' ? 'var(--danger)' : 'var(--accent)'}`,
                  }}
                  role="status"
                >
                  {t.text}
                </div>
              ))}
            </div>
          </NotifyCtx.Provider>
        </ToastCtx.Provider>
      </AuthCtx.Provider>
    </ThemeCtx.Provider>
  )
}
