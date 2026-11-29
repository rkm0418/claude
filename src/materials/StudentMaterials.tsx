import { useEffect, useState } from 'react'
import { formatWhen } from '../lib/format'
import type { Material } from '../lib/types'
import Empty from '../ui/Empty'
import Icon from '../ui/Icon'
import Loading from '../ui/Loading'
import { downloadUrl, listMaterials } from './materialsApi'

export default function StudentMaterials() {
  const [items, setItems] = useState<Material[] | null>(null)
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
    <>
      <div className="page-head">
        <h1>수업 자료</h1>
        <p>수업에 필요한 PDF 자료를 확인하세요.</p>
      </div>
      {error && <div className="alert" role="alert">{error}</div>}
      {!items && !error && <Loading />}
      {items && items.length === 0 && <Empty title="아직 올라온 자료가 없어요" />}
      {items && items.length > 0 && (
        <section className="card">
          {items.map((m) => (
            <div className="list-row" key={m.id}>
              <div className="row">
                <Icon name="pdf" />
                <div>
                  <b>{m.title}</b>
                  <p>PDF · {formatWhen(m.created_at).split(' · ')[0]}</p>
                </div>
              </div>
              <button type="button" className="btn secondary" onClick={() => open(m)}>
                <Icon name="download" />다운로드
              </button>
            </div>
          ))}
        </section>
      )}
    </>
  )
}
