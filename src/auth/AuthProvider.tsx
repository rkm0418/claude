import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { supabase } from '../lib/supabase'
import type { Profile } from '../lib/types'
import { toEmail } from './loginId'

interface AuthValue {
  profile: Profile | null
  loading: boolean
  signIn(id: string, pw: string): Promise<string | null>
  signOut(): Promise<void>
}

const AuthContext = createContext<AuthValue | null>(null)

export function homePath(role: Profile['role']): string {
  return role === 'teacher' ? '/teacher' : '/me'
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [profile, setProfile] = useState<Profile | null>(null)
  const [loading, setLoading] = useState(true)

  async function loadProfile(userId: string | undefined) {
    if (!userId) {
      setProfile(null)
      setLoading(false)
      return
    }
    const { data } = await supabase.from('profiles').select('*').eq('id', userId).single()
    setProfile((data as Profile | null) ?? null)
    setLoading(false)
  }

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => loadProfile(data.session?.user.id))
    const { data: sub } = supabase.auth.onAuthStateChange((_e, session) => {
      void loadProfile(session?.user.id)
    })
    return () => sub.subscription.unsubscribe()
  }, [])

  async function signIn(id: string, pw: string) {
    const { error } = await supabase.auth.signInWithPassword({ email: toEmail(id), password: pw })
    return error ? '아이디 또는 비밀번호가 맞지 않아요' : null
  }

  async function signOut() {
    await supabase.auth.signOut()
  }

  return (
    <AuthContext.Provider value={{ profile, loading, signIn, signOut }}>{children}</AuthContext.Provider>
  )
}

export function useAuth(): AuthValue {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('AuthProvider 안에서만 쓸 수 있어요')
  return ctx
}
