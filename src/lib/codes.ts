// Codici evento (SPEC §3.3): 6 caratteri, alfabeto senza 0/O/1/I/L

export const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'
export const CODE_LENGTH = 6

const CODE_RE = new RegExp(`^[${CODE_ALPHABET}]{${CODE_LENGTH}}$`)

/** Normalizza l'input dell'utente: maiuscolo, solo lettere e cifre, max 6 caratteri. */
export function normalizeCode(input: string): string {
  return input
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, CODE_LENGTH)
}

export function isValidCode(code: string): boolean {
  return CODE_RE.test(code)
}

export function eventLink(code: string): string {
  const { origin, pathname } = window.location
  return `${origin}${pathname}#/e/${code}`
}
