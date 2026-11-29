import { DAY_LABELS, weekDays, ymd } from '../lib/week'
import type { PlannerItem } from '../lib/types'

interface Props {
  weekStart: Date
  items: PlannerItem[]
  onToggle?: (item: PlannerItem) => void
}

export default function WeekView({ weekStart, items, onToggle }: Props) {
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
              </div>
            ))}
          </section>
        )
      })}
    </div>
  )
}
