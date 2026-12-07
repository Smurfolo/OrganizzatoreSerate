import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import { AuthProvider } from './auth'
import { ToastProvider } from '@/components/toast'

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 15_000,
      refetchOnWindowFocus: true, // fallback del Realtime (SPEC §8)
      retry: (count, err) => {
        // Errori applicativi o RLS: inutile ritentare
        const msg = (err as { message?: string })?.message ?? ''
        if (/^[A-Z_]+$/.test(msg) || /row-level security/i.test(msg)) return false
        return count < 2
      },
    },
  },
})

export function Providers({ children }: { children: ReactNode }) {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <ToastProvider>{children}</ToastProvider>
      </AuthProvider>
    </QueryClientProvider>
  )
}
