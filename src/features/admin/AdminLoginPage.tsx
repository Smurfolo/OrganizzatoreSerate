import { useState, type FormEvent } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router'
import { z } from 'zod'
import { useQueryClient } from '@tanstack/react-query'
import { useAuth, useIsAdmin } from '@/app/auth'
import { Button, Card, ErrorBox, FullPageSpinner, TextField } from '@/components/ui'
import { errorMessage } from '@/lib/errors'

const loginSchema = z.object({
  email: z.email('Email non valida'),
  password: z.string().min(6, 'Password troppo corta'),
})

export function AdminLoginPage() {
  const { user, loading, signInAdmin, signOut } = useAuth()
  const { isAdmin, loading: adminLoading } = useIsAdmin()
  const navigate = useNavigate()
  const location = useLocation()
  const queryClient = useQueryClient()
  const from = (location.state as { from?: string } | null)?.from ?? '/admin'

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  if (loading || adminLoading) return <FullPageSpinner />
  if (isAdmin) return <Navigate to={from} replace />

  const loggedNonAdmin = !!user && !user.is_anonymous && !isAdmin

  async function submit(e: FormEvent) {
    e.preventDefault()
    const parsed = loginSchema.safeParse({ email: email.trim(), password })
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Dati non validi')
      return
    }
    setError(null)
    setSubmitting(true)
    try {
      await signInAdmin(parsed.data.email, parsed.data.password)
      await queryClient.invalidateQueries({ queryKey: ['is_admin'] })
      navigate(from, { replace: true })
    } catch (err) {
      setError(errorMessage(err, 'Accesso non riuscito.'))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center gap-6 px-5">
      <header className="text-center">
        <h1 className="font-display text-3xl font-bold">Area organizzatore</h1>
        <p className="mt-1 text-muted">Accedi per gestire le tue serate</p>
      </header>

      {loggedNonAdmin && (
        <ErrorBox>
          L'account {user.email} non è abilitato come organizzatore.{' '}
          <button type="button" className="underline" onClick={() => signOut()}>
            Esci
          </button>
        </ErrorBox>
      )}

      <Card>
        <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
          <TextField
            label="Email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          <TextField
            label="Password"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          {error && <ErrorBox>{error}</ErrorBox>}
          <Button type="submit" block loading={submitting}>
            Accedi
          </Button>
        </form>
      </Card>

      <Link to="/" className="text-center text-sm text-muted underline-offset-4 hover:underline">
        ← Torna alla home
      </Link>
    </main>
  )
}
