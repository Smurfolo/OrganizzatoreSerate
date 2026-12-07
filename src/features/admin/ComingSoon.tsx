import { Link } from 'react-router'
import { EmptyState } from '@/components/ui'

/** Segnaposto per le schermate delle milestone successive (SPEC §11). */
export function ComingSoon({ title, milestone }: { title: string; milestone: number }) {
  return (
    <div className="flex flex-col gap-4">
      <h1 className="font-display text-2xl font-bold">{title}</h1>
      <EmptyState>In costruzione (milestone {milestone}).</EmptyState>
      <Link to="/admin" className="text-sm text-muted underline underline-offset-4">
        ← Torna alle serate
      </Link>
    </div>
  )
}
