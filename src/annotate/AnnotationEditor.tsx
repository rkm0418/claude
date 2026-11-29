import { useEffect, useMemo, useRef, useState } from 'react'
import { Image as KImage, Layer, Line, Stage, Text } from 'react-konva'
import type Konva from 'konva'
import Icon, { type IconName } from '../ui/Icon'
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
const TOOLS: Array<{ id: Tool; label: string; icon: IconName }> = [
  { id: 'text', label: '텍스트 상자', icon: 'text' },
  { id: 'pen', label: '펜', icon: 'pen' },
  { id: 'highlighter', label: '형광펜', icon: 'highlight' },
  { id: 'eraser', label: '지우개', icon: 'erase' },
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

  const wide = window.innerWidth >= 768
  const toolbar = (
    <div className="editor-tools">
      {TOOLS.map((t) => (
        <button type="button" key={t.id} className={`tool${tool === t.id ? ' active' : ''}`} aria-pressed={tool === t.id} onClick={() => setTool(t.id)}>
          <Icon name={t.icon} />{t.label}
        </button>
      ))}
      <button type="button" className="tool" onClick={() => setModel(undo)}><Icon name="undo" />되돌리기</button>
    </div>
  )

  return (
    <div className="editor" role="dialog" aria-label="첨삭">
      <div className="editor-bar">
        <button type="button" className="btn" onClick={onCancel}>취소</button>
        <b>첨삭</b>
        <button type="button" className="btn primary" onClick={finish}>완료</button>
      </div>
      {wide && toolbar}
      {pending && (
        <div className="editor-text-row">
          <input aria-label="첨삭 글자" autoFocus value={textValue} onChange={(e) => setTextValue(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && commitText()} placeholder="글자를 입력하세요" />
          <button type="button" className="btn primary" onClick={commitText}>넣기</button>
          <button type="button" className="btn" onClick={() => { setPending(null); setTextValue('') }}>닫기</button>
        </div>
      )}
      <div className="editor-main">
        {img && (
          <div className="editor-canvas-wrap" style={{ width: displayW }}>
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
      {!wide && toolbar}
    </div>
  )
}
