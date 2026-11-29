import { useCallback, useEffect, useState } from 'react'
import { useAuth } from '../auth/AuthProvider'
import { addDays, weekDays } from '../lib/week'
import Icon from '../ui/Icon'
import type { Material, PlannerItem } from '../lib/types'
import { downloadUrl, listMaterials } from '../materials/materialsApi'
import { listItems, setDone } from './plannerApi'
import WeekView from './WeekView'

export default function StudentPlanner() {
  const { profile } = useAuth()
  const [weekStart, setWeekStart] = useState(() => weekDays(new Date())[0])
  const [items, setItems] = useState<PlannerItem[]>([])
  const [materials, setMaterials] = useState<Material[]>([])
  const [error, setError] = useState<string | null>(null)
  const studentId = profile?.id

  const load = useCallback(async () => {
    if (!studentId) return
    try {
      setItems(await listItems(studentId, weekStart))
      setError(null)
    } catch {
      setError('플래너를 불러오지 못했어요')
    }
  }, [studentId, weekStart])
  useEffect(() => {
    void load()
  }, [load])

  useEffect(() => {
    listMaterials().then(setMaterials).catch(() => {})
  }, [])

  async function openMaterial(m: Material) {
    try {
      window.open(await downloadUrl(m), '_blank')
    } catch {
      setError('자료를 내려받지 못했어요')
    }
  }

  async function toggle(item: PlannerItem) {
    setItems((prev) => prev.map((it) => (it.id === item.id ? { ...it, done: !it.done } : it)))
    try {
      await setDone(item.id, !item.done)
    } catch {
      setError('저장하지 못했어요')
      void load()
    }
  }

  const end = addDays(weekStart, 6)
  return (
    <>
      <div className="page-head">
        <h1>이번 주 숙제</h1>
        <p>요일별 숙제를 확인하세요.</p>
      </div>
      <div className="week-nav">
        <button type="button" className="btn secondary" onClick={() => setWeekStart(addDays(weekStart, -7))}>
          <Icon name="left" />이전 주
        </button>
        <b>{weekStart.getMonth() + 1}.{weekStart.getDate()} – {end.getMonth() + 1}.{end.getDate()}</b>
        <button type="button" className="btn secondary" onClick={() => setWeekStart(addDays(weekStart, 7))}>
          다음 주<Icon name="right" />
        </button>
      </div>
      {error && <div className="alert" role="alert">{error}</div>}
      <WeekView weekStart={weekStart} items={items} onToggle={toggle} materials={materials} onOpenMaterial={openMaterial} />
    </>
  )
}
