import { useEffect, useState } from 'react'
import QRCode from 'qrcode'

type Props = { value: string; size?: number; dark?: string; light?: string; className?: string; alt?: string }

/** QR come data URL (immagine), quindi esportabile anche da html-to-image. */
export function QrCode({ value, size = 240, dark = '#0f0d17', light = '#ffffff', className, alt = 'Codice QR' }: Props) {
  const [src, setSrc] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    QRCode.toDataURL(value, { width: size * 2, margin: 1, errorCorrectionLevel: 'M', color: { dark, light } })
      .then((url) => active && setSrc(url))
      .catch(() => active && setSrc(null))
    return () => {
      active = false
    }
  }, [value, size, dark, light])

  if (!src) return <div style={{ width: size, height: size }} className={className} aria-hidden />
  return <img src={src} width={size} height={size} alt={alt} className={className} />
}
