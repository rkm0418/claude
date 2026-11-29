import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { addDays, weekDays } from '../lib/week'
import type { Material, PlannerItem, Profile } from '../lib/types'
import { listMaterials } from '../materials/materialsApi'
import { addItem, listItems, listStudents } from './plannerApi'
import WeekView from './WeekView'

export default function TeacherPlanner() {
  const [students, setStudents] = useState<Profile[]>([])
  const [studentId, setStudentId] = useState('')
  const [weekStart, setWeekStart] = useState(() => weekDays(new Date())[0])
  const [items, setItems] = useState<PlannerItem[]>([])
  const [date, setDate] = useState('')
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [materials, setMaterials] = useState<Material[]>([])
  const [materialId, setMaterialId] = useState('')
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    listStudents().then((list) => {
      setStudents(list)
      if (list.length) setStudentId((cur) => cur || list[0].id)
    })
  }, [])

  useEffect(() => {
    listMaterials().then(setMaterials).catch(() => {})
  }, [])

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

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!studentId || !date || !title.trim()) return setError('학생, 날짜, 제목을 입력해 주세요')
    try {
      await addItem({ student_id: studentId, due_date: date, title: title.trim(), description, material_id: materialId || null })
      setTitle('')
      setDescription('')
      setMaterialId('')
      await load()
    } catch {
      setError('숙제를 추가하지 못했어요')
    }
  }

  return (
    <div>
      <h2>학생별 플래너</h2>
      <label>
        학생 선택
        <select value={studentId} onChange={(e) => setStudentId(e.target.value)}>
          {students.map((s) => (
            <option key={s.id} value={s.id}>{s.display_name}</option>
          ))}
        </select>
      </label>{' '}
      <button onClick={() => setWeekStart(addDays(weekStart, -7))}>이전 주</button>{' '}
      <button onClick={() => setWeekStart(addDays(weekStart, 7))}>다음 주</button>
      {error && <p role="alert">{error}</p>}
      <WeekView weekStart={weekStart} items={items} materials={materials} />
      <form onSubmit={submit}>
        <h3>숙제 추가</h3>
        <label>날짜 <input type="date" value={date} onChange={(e) => setDate(e.target.value)} /></label>
        <label>제목 <input value={title} onChange={(e) => setTitle(e.target.value)} /></label>
        <label>설명 <input value={description} onChange={(e) => setDescription(e.target.value)} /></label>
        <label>
          수업 자료
          <select value={materialId} onChange={(e) => setMaterialId(e.target.value)}>
            <option value="">연결 안 함</option>
            {materials.map((m) => (
              <option key={m.id} value={m.id}>{m.title}</option>
            ))}
          </select>
        </label>
        <button type="submit">숙제 추가</button>
      </form>
    </div>
  )
}
