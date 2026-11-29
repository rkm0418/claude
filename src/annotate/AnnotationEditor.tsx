import { useEffect, useMemo, useRef, useState } from 'react'
import { Image as KImage, Layer, Line, Stage, Text } from 'react-konva'
import type Konva from 'konva'
import {
  addStroke, addText, createModel, eraseAt, TEXT_HEIGHT, undo, type Model, type Tool,
} from './annotateModel'

interface Props {
  src: Blob
  onDone(blob: Blob): void
  onCancel(): void
}

const MAX_DISPLAY_W = 900
const MAX_EXPORT_SIDE = 2048
const TOOLS: Array<{ id: Tool; label: string }> = [
  { id: 'text', label: '텍스트' },
  { id: 'pen', label: '펜' },
  { id: 'highlighter', label: '형광펜' },
  { id: 'eraser', label: '지우개' },
]

/** 사진 위에 펜/형광펜/텍스트 상자로 첨삭. 컴퓨터 화면에서는 텍스트 상자가 기본 도구. */
export default function AnnotationEditor({ src, onDone, onCancel }: Props) {
  const url = useMemo(() => URL.createObjectURL(src), [src])
  const [img, setImg] = useState<HTMLImageElement | null>(null)
  const [model, setModel] = useState<Model>(createModel)
  const [tool, setTool] = useState<Tool>(() => (window.innerWidth >= 768 ? 'text' : 'pen'))
  const [drawing, setDrawing] = useState<number[] | null>(null)
  const [pending, setPending] = useState<{ x: number; y: number } | null>(null)
  const [textValue, setTextValue] = useState('')
  const stage = useRef<Konva.Stage>(null)

  useEffect(() => {
    const i = new window.Image()
    i.onload = () => setImg(i)
    i.src = url
    return () => URL.revokeObjectURL(url)
  }, [url])

  const displayW = Math.min(img?.naturalWidth ?? MAX_DISPLAY_W, MAX_DISPLAY_W, window.innerWidth - 16)
  const scale = img ? displayW / img.naturalWidth : 1
  const displayH = img ? img.naturalHeight * scale : 0

  function pos(): { x: number; y: number } | null {
    return stage.current?.getPointerPosition() ?? null
  }
  function down() {
    const p = pos()
    if (!p) return
    if (tool === 'text') return setPending(p)
    if (tool === 'eraser') return setModel((m) => eraseAt(m, p.x, p.y, 12))
    setDrawing([p.x, p.y])
  }
  function move() {
    const p = pos()
    if (!p) return
    if (tool === 'eraser' && stage.current?.getPointerPosition() && (window.event as PointerEvent | undefined)?.buttons) {
      return setModel((m) => eraseAt(m, p.x, p.y, 12))
    }
    if (drawing) setDrawing([...drawing, p.x, p.y])
  }
  function up() {
    if (drawing && drawing.length >= 4 && (tool === 'pen' || tool === 'highlighter')) {
      setModel((m) => addStroke(m, { tool, points: drawing }))
    }
    setDrawing(null)
  }
  function commitText() {
    if (pending && textValue.trim()) setModel((m) => addText(m, { x: pending.x, y: pending.y, value: textValue.trim() }))
    setPending(null)
    setTextValue('')
  }
  function finish() {
    const ratio = Math.min(1 / scale, MAX_EXPORT_SIDE / Math.max(displayW, displayH))
    stage.current?.toBlob({
      mimeType: 'image/jpeg',
      quality: 0.9,
      pixelRatio: ratio,
      callback: (b) => b && onDone(b as Blob),
    })
  }

  const style = (tl: 'pen' | 'highlighter') =>
    tl === 'pen'
      ? { stroke: '#e03131', strokeWidth: 3, opacity: 1 }
      : { stroke: '#ffd43b', strokeWidth: 18, opacity: 0.45 }

  return (
    <div role="dialog" aria-label="첨삭" style={{ position: 'fixed', inset: 0, background: '#222', zIndex: 20, overflow: 'auto' }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, padding: 8, position: 'sticky', top: 0, background: '#222', zIndex: 1 }}>
        {TOOLS.map((t) => (
          <button type="button" key={t.id} aria-pressed={tool === t.id} onClick={() => setTool(t.id)}>{t.label}</button>
        ))}
        <button type="button" onClick={() => setModel(undo)}>되돌리기</button>
        <button type="button" onClick={onCancel}>취소</button>
        <button type="button" onClick={finish}>완료</button>
      </div>
      {pending && (
        <div style={{ padding: 8 }}>
          <input aria-label="첨삭 글자" autoFocus value={textValue} onChange={(e) => setTextValue(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && commitText()} />
          <button type="button" onClick={commitText}>넣기</button>
          <button type="button" onClick={() => { setPending(null); setTextValue('') }}>닫기</button>
        </div>
      )}
      {img && (
        <div style={{ touchAction: 'none', width: displayW, margin: '0 auto' }}>
          <Stage ref={stage} width={displayW} height={displayH} onPointerDown={down} onPointerMove={move} onPointerUp={up}>
            <Layer>
              <KImage image={img} width={displayW} height={displayH} />
              {model.items.map((it, i) =>
                it.type === 'stroke' ? (
                  <Line key={i} points={it.points} lineCap="round" lineJoin="round" {...style(it.tool)} />
                ) : (
                  <Text key={i} x={it.x} y={it.y} text={it.value} fontSize={TEXT_HEIGHT} fill="#e03131" fontStyle="bold" />
                ),
              )}
              {drawing && (tool === 'pen' || tool === 'highlighter') && (
                <Line points={drawing} lineCap="round" lineJoin="round" {...style(tool)} />
              )}
            </Layer>
          </Stage>
        </div>
      )}
    </div>
  )
}
