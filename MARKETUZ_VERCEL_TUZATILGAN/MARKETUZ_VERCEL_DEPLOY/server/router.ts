import type { User } from './auth'

export type Ctx = {
  req: Request
  params: Record<string, string>
  url: URL
  user: User | null
}

export type Handler = (ctx: Ctx) => Promise<unknown> | unknown

type Entry = { method: string; regex: RegExp; keys: string[]; handler: Handler }

const entries: Entry[] = []

export function route(method: string, pattern: string, handler: Handler) {
  const keys: string[] = []
  const regex = new RegExp(
    '^' +
      pattern.replace(/\/:([a-zA-Z]+)/g, (_m, name: string) => {
        keys.push(name)
        return '/([^/]+)'
      }) +
      '/?$',
  )
  entries.push({ method, regex, keys, handler })
}

export const get = (p: string, h: Handler) => route('GET', p, h)
export const post = (p: string, h: Handler) => route('POST', p, h)
export const patch = (p: string, h: Handler) => route('PATCH', p, h)
export const del = (p: string, h: Handler) => route('DELETE', p, h)

export function match(method: string, pathname: string): { handler: Handler; params: Record<string, string> } | null {
  for (const entry of entries) {
    if (entry.method !== method) continue
    const m = entry.regex.exec(pathname)
    if (!m) continue
    const params: Record<string, string> = {}
    entry.keys.forEach((k, i) => (params[k] = decodeURIComponent(m[i + 1])))
    return { handler: entry.handler, params }
  }
  return null
}

export function knownPath(pathname: string) {
  return entries.some((e) => e.regex.test(pathname))
}

export const routes = entries
