// Traduce gli errori (RPC con codice in MAIUSCOLO, Auth, rete) in messaggi italiani.

const RPC_MESSAGES: Record<string, string> = {
  NOT_AUTHENTICATED: 'Sessione non valida, ricarica la pagina.',
  INVALID_CODE: 'Codice non valido',
  EVENT_UNAVAILABLE: 'Serata non disponibile',
  INVALID_NAME: 'Inserisci un nome (massimo 40 caratteri).',
  INVALID_PLUS_ONES: 'Puoi indicare da 0 a 5 accompagnatori.',
  OPTION_NOT_FOUND: 'Questa opzione non esiste più.',
  NOT_PARTICIPANT: 'Prima devi entrare nella serata.',
  POLL_CLOSED: 'Le votazioni sono chiuse.',
  SLOT_NOT_FOUND: 'Questa voce non esiste più.',
  SLOT_FULL: 'Qualcuno è stato più veloce: questa voce è già coperta.',
  EVENT_CLOSED: 'La serata è chiusa: non si possono più fare modifiche.',
  FORBIDDEN: 'Non hai i permessi per questa operazione.',
  EVENT_NOT_FOUND: 'Serata non trovata.',
  INVALID_SELECTION: 'Alcune scelte non sono più valide: ricarica la pagina e riprova.',
  OPTION_HAS_VOTES: 'Non puoi più eliminarla: qualcuno l\'ha già votata.',
  CONTRIBUTION_LOCKED: 'Non è più possibile annullare: la serata è chiusa.',
}

const AUTH_MESSAGES: Record<string, string> = {
  'Invalid login credentials': 'Email o password errati.',
  'Email not confirmed': 'Email non ancora confermata.',
  'Anonymous sign-ins are disabled': 'Accesso ospite disattivato: va abilitato in Supabase (Anonymous Sign-Ins).',
}

export function errorCode(err: unknown): string | null {
  const msg = rawMessage(err)
  return msg && msg in RPC_MESSAGES ? msg : null
}

export function errorMessage(err: unknown, fallback = 'Qualcosa è andato storto. Riprova.'): string {
  const msg = rawMessage(err)
  if (!msg) return fallback
  if (msg in RPC_MESSAGES) return RPC_MESSAGES[msg]
  if (msg in AUTH_MESSAGES) return AUTH_MESSAGES[msg]
  if (/row-level security/i.test(msg)) return 'Operazione non consentita.'
  if (/failed to fetch|network/i.test(msg)) return 'Connessione assente. Controlla la rete e riprova.'
  return fallback
}

function rawMessage(err: unknown): string | null {
  if (!err) return null
  if (typeof err === 'string') return err
  if (typeof err === 'object' && 'message' in err && typeof err.message === 'string') return err.message
  return null
}
