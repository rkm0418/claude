import { DAY_LABELS, weekDays, ymd } from '../lib/week'
import type { Material, PlannerItem } from '../lib/types'
import Icon from '../ui/Icon'

interface Props {
  weekStart: Date
  items: PlannerItem[]
  onToggle?: (item: PlannerItem) => void
  materials?: Material[]
  onOpenMaterial?: (m: Material) => void
  today?: Date
}

export default function WeekView({ weekStart, items, onToggle, materials = [], onOpenMaterial, today = new Date() }: Props) {
  return (
    <div className="week-grid">
      {weekDays(weekStart).map((day, i) => {
        const dayItems = items.filter((it) => it.due_date === ymd(day))
        const isToday = ymd(day) === ymd(today)
        return (
          <section key={ymd(day)} className={`day${isToday ? ' today' : ''}`}>
            <div className="day-head">
              <span>{DAY_LABELS[i]}요일 {day.getDate()}일</span>
              {isToday && <span>오늘</span>}
            </div>
            <div className="day-contents">
              {dayItems.length === 0 && <span className="muted">숙제 없음</span>}
              {dayItems.map((it) => {
                const m = materials.find((x) => x.id === it.material_id)
                return (
                  <div key={it.id} className={`task${it.done ? ' done' : ''}`}>
                    <input
                      type="checkbox"
                      checked={it.done}
                      disabled={!onToggle}
                      onChange={() => onToggle?.(it)}
                      aria-label={it.title}
                    />
                    <div>
                      <strong>{it.title}</strong>
                      {it.description && <small>{it.description}</small>}
                      {m &&
                        (onOpenMaterial ? (
                          <button type="button" className="btn secondary" aria-label={`자료 받기: ${m.title}`} onClick={() => onOpenMaterial(m)}>
                            <Icon name="download" />자료 받기
                          </button>
                        ) : (
                          <small>자료: {m.title}</small>
                        ))}
                    </div>
                  </div>
                )
              })}
            </div>
          </section>
        )
      })}
    </div>
  )
}
