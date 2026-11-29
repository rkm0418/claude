import { useEffect, useMemo, useRef } from 'react'
import Cropper from 'cropperjs'
import 'cropperjs/dist/cropper.css'
import Icon from '../ui/Icon'

interface Props {
  src: Blob
  onDone(blob: Blob): void
  onCancel(): void
}

/** 자르기 + 90도 회전 편집 화면. */
export default function PhotoEditor({ src, onDone, onCancel }: Props) {
  const imgRef = useRef<HTMLImageElement>(null)
  const cropper = useRef<Cropper | null>(null)
  const url = useMemo(() => URL.createObjectURL(src), [src])

  useEffect(() => {
    if (!imgRef.current) return
    cropper.current = new Cropper(imgRef.current, { viewMode: 1, autoCropArea: 1, dragMode: 'move' })
    return () => {
      cropper.current?.destroy()
      URL.revokeObjectURL(url)
    }
  }, [url])

  function done() {
    cropper.current?.getCroppedCanvas({ maxWidth: 2048, maxHeight: 2048 }).toBlob((b) => b && onDone(b), 'image/jpeg', 0.9)
  }

  return (
    <div className="editor" role="dialog" aria-label="사진 편집">
      <div className="editor-bar">
        <button type="button" className="btn" onClick={onCancel}>취소</button>
        <b>사진 편집</b>
        <button type="button" className="btn primary" onClick={done}>완료</button>
      </div>
      <div className="editor-main" style={{ display: 'block', overflow: 'hidden' }}>
        <img ref={imgRef} src={url} alt="편집할 사진" style={{ maxWidth: '100%', display: 'block' }} />
      </div>
      <div className="editor-tools">
        <button type="button" className="btn" onClick={() => cropper.current?.rotate(90)}>
          <Icon name="rotate" />회전
        </button>
      </div>
    </div>
  )
}
