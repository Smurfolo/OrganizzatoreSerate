import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import type { Session, User } from '@supabase/supabase-js'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'

type AuthContextValue = {
  session: Session | null
  user: User | null
  /** true finché non sappiamo se esiste una sessione salvata */
  loading: boolean
  /** Garantisce una sessione: se manca, crea un utente anonimo (ospite). */
  ensureSession: () => Promise<User>
  signInAdmin: (email: string, password: string) => Promise<void>
  signOut: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [loading, setLoading] = useState(true)
  const pendingAnon = useRef<Promise<User> | null>(null)
  const lastUserId = useRef<string | null | undefined>(undefined)
  const queryClient = useQueryClient()

  useEffect(() => {
    let active = true
    supabase.auth.getSession().then(({ data }) => {
      if (!active) return
      setSession(data.session)
      setLoading(false)
    })
    const { data: sub } = supabase.auth.onAuthStateChange((_event, next) => {
      setSession(next)
      const nextUserId = next?.user.id ?? null
      if (lastUserId.current !== undefined && lastUserId.current !== nextUserId) {
        // Cambio di identità: niente dati in cache dell'utente precedente
        queryClient.clear()
      }
      lastUserId.current = nextUserId
    })
    return () => {
      active = false
      sub.subscription.unsubscribe()
    }
  }, [queryClient])

  const ensureSession = useCallback(async (): Promise<User> => {
    const { data } = await supabase.auth.getSession()
    if (data.session) return data.session.user
    // Una sola signInAnonymously anche con chiamate concorrenti (StrictMode, più componenti)
    pendingAnon.current ??= supabase.auth
      .signInAnonymously()
      .then(({ data: res, error }) => {
        if (error || !res.user) throw error ?? new Error('Anonymous sign-in failed')
        return res.user
      })
      .finally(() => {
        pendingAnon.current = null
      })
    return pendingAnon.current
  }, [])

  const signInAdmin = useCallback(async (email: string, password: string) => {
    const { error } = await supabase.auth.signInWithPassword({ email, password })
    if (error) throw error
  }, [])

  const signOut = useCallback(async () => {
    await supabase.auth.signOut()
  }, [])

  const value = useMemo<AuthContextValue>(
    () => ({ session, user: session?.user ?? null, loading, ensureSession, signInAdmin, signOut }),
    [session, loading, ensureSession, signInAdmin, signOut],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>')
  return ctx
}

/** Admin = utente non anonimo presente nella tabella admins (verificato da is_admin()). */
export function useIsAdmin() {
  const { user, loading } = useAuth()
  const enabled = !loading && !!user && !user.is_anonymous
  const query = useQuery({
    queryKey: ['is_admin', user?.id],
    enabled,
    staleTime: 5 * 60_000,
    queryFn: async () => {
      const { data, error } = await supabase.rpc('is_admin')
      if (error) throw error
      return data === true
    },
  })
  return {
    isAdmin: enabled ? query.data === true : false,
    loading: loading || (enabled && query.isPending),
  }
}
