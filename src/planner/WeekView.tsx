import { DAY_LABELS, weekDays, ymd } from '../lib/week'
import type { Material, PlannerItem } from '../lib/types'

interface Props {
  weekStart: Date
  items: PlannerItem[]
  onToggle?: (item: PlannerItem) => void
  materials?: Material[]
  onOpenMaterial?: (m: Material) => void
}

export default function WeekView({ weekStart, items, onToggle, materials = [], onOpenMaterial }: Props) {
  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: 8 }}>
      {weekDays(weekStart).map((day, i) => {
        const dayItems = items.filter((it) => it.due_date === ymd(day))
        return (
          <section key={ymd(day)}>
            <h3>{DAY_LABELS[i]} {day.getMonth() + 1}/{day.getDate()}</h3>
            {dayItems.length === 0 && <p style={{ opacity: 0.5 }}>숙제 없음</p>}
            {dayItems.map((it) => (
              <div key={it.id}>
                {onToggle ? (
                  <label>
                    <input type="checkbox" checked={it.done} onChange={() => onToggle(it)} aria-label={it.title} />
                    <span>{it.title}</span>
                  </label>
                ) : (
                  <>
                    <span aria-hidden>{it.done ? '✅ ' : '⬜ '}</span>
                    <span>{it.title}</span>
                  </>
                )}
                {it.description && <small style={{ display: 'block' }}>{it.description}</small>}
                {(() => {
                  const m = materials.find((x) => x.id === it.material_id)
                  if (!m) return null
                  return onOpenMaterial ? (
                    <button type="button" aria-label={`자료 받기: ${m.title}`} onClick={() => onOpenMaterial(m)}>📎 {m.title}</button>
                  ) : (
                    <small style={{ display: 'block' }}>📎 {m.title}</small>
                  )
                })()}
              </div>
            ))}
          </section>
        )
      })}
    </div>
  )
}
