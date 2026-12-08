import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { api, ApiError } from './api'
import type { Me, Team } from './types'

interface StoredSession {
  token: string
  team: Team
  code: string
}

interface SessionValue {
  session: StoredSession | null
  me: Me | null
  loading: boolean
  login: (s: StoredSession) => void
  logout: () => void
  reload: () => Promise<void>
}

const KEY = 'atlas.session'
const Ctx = createContext<SessionValue | null>(null)

function readStored(): StoredSession | null {
  try {
    const raw = localStorage.getItem(KEY)
    return raw ? (JSON.parse(raw) as StoredSession) : null
  } catch {
    return null
  }
}

/** Geräte-Session: nur ein Token im Browser, keine Namen, keine Konten. */
export function SessionProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<StoredSession | null>(readStored)
  const [me, setMe] = useState<Me | null>(null)
  const [loading, setLoading] = useState(Boolean(readStored()))

  const logout = useCallback(() => {
    localStorage.removeItem(KEY)
    setSession(null)
    setMe(null)
  }, [])

  const login = useCallback((s: StoredSession) => {
    localStorage.setItem(KEY, JSON.stringify(s))
    setSession(s)
  }, [])

  const reload = useCallback(async () => {
    if (!session) return
    try {
      setMe(await api<Me>('/me', { token: session.token }))
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) logout()
    } finally {
      setLoading(false)
    }
  }, [session, logout])

  useEffect(() => {
    if (session) void reload()
    else setLoading(false)
  }, [session, reload])

  const value = useMemo(
    () => ({ session, me, loading, login, logout, reload }),
    [session, me, loading, login, logout, reload],
  )
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useSession(): SessionValue {
  const v = useContext(Ctx)
  if (!v) throw new Error('SessionProvider fehlt')
  return v
}

// --- Lehrkraft: PIN nur für die Dauer des Tabs ---------------------------------------------

export interface TeacherCreds {
  code: string
  pin: string
}

export const teacherStore = {
  get(): TeacherCreds | null {
    try {
      const raw = sessionStorage.getItem('atlas.teacher')
      return raw ? (JSON.parse(raw) as TeacherCreds) : null
    } catch {
      return null
    }
  },
  set(c: TeacherCreds) {
    sessionStorage.setItem('atlas.teacher', JSON.stringify(c))
  },
  clear() {
    sessionStorage.removeItem('atlas.teacher')
  },
}
