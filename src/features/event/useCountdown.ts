import { useEffect, useRef, useState } from 'react'

/**
 * Countdown verso una scadenza ISO. Ticchetta ogni secondo nell'ultima ora, altrimenti ogni 30s.
 * Chiama onExpire una sola volta quando la scadenza viene superata (SPEC §8).
 */
export function useCountdown(deadline: string | null, onExpire?: () => void) {
  const target = deadline ? new Date(deadline).getTime() : null
  const [now, setNow] = useState(() => Date.now())
  const expiredRef = useRef(target !== null && target <= Date.now())
  const onExpireRef = useRef(onExpire)
  onExpireRef.current = onExpire

  useEffect(() => {
    if (target === null) return
    expiredRef.current = target <= Date.now()
    let timer: ReturnType<typeof setTimeout>
    const tick = () => {
      const t = Date.now()
      setNow(t)
      const left = target - t
      if (left <= 0) {
        if (!expiredRef.current) {
          expiredRef.current = true
          onExpireRef.current?.()
        }
        return
      }
      timer = setTimeout(tick, left < 3_600_000 ? 1000 : Math.min(30_000, left))
    }
    tick()
    return () => clearTimeout(timer)
  }, [target])

  if (target === null) return { remainingMs: null, expired: false }
  const remainingMs = Math.max(0, target - now)
  return { remainingMs, expired: remainingMs === 0 }
}
