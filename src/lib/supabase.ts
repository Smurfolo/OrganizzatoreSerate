import { createClient } from '@supabase/supabase-js'
import type { Database } from './database.types'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

export const supabaseConfigured = Boolean(url && anonKey)

if (!supabaseConfigured) {
  console.error('Mancano VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY: copia .env.example in .env')
}

export const supabase = createClient<Database>(url ?? 'http://localhost:54321', anonKey ?? 'missing-key', {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    // HashRouter: niente callback OAuth nell'URL da interpretare
    detectSessionInUrl: false,
    storageKey: 'serata-auth',
  },
})
