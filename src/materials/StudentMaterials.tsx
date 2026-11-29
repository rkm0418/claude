import { useEffect, useState } from 'react'
import type { Material } from '../lib/types'
import { downloadUrl, listMaterials } from './materialsApi'

export default function StudentMaterials() {
  const [items, setItems] = useState<Material[]>([])
  const [error, setError] = useState<string | null>(null)
  useEffect(() => {
    listMaterials().then(setItems).catch(() => setError('수업 자료를 불러오지 못했어요'))
  }, [])

  async function open(m: Material) {
    try {
      window.open(await downloadUrl(m), '_blank')
    } catch {
      setError('다운로드하지 못했어요')
    }
  }

  return (
    <div>
      <h2>수업 자료</h2>
      {error && <p role="alert">{error}</p>}
      {items.length === 0 && !error && <p>아직 올라온 자료가 없어요</p>}
      <ul>
        {items.map((m) => (
          <li key={m.id}>
            <span>{m.title}</span> <button type="button" onClick={() => open(m)}>다운로드</button>
          </li>
        ))}
      </ul>
    </div>
  )
}
