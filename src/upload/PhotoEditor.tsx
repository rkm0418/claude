import { useEffect, useMemo, useRef } from 'react'
import Cropper from 'cropperjs'
import 'cropperjs/dist/cropper.css'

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
    <div role="dialog" aria-label="사진 편집" style={{ position: 'fixed', inset: 0, background: '#000', zIndex: 10, display: 'flex', flexDirection: 'column' }}>
      <div style={{ flex: 1, minHeight: 0 }}>
        <img ref={imgRef} src={url} alt="편집할 사진" style={{ maxWidth: '100%', display: 'block' }} />
      </div>
      <div style={{ display: 'flex', gap: 8, padding: 12, justifyContent: 'center' }}>
        <button type="button" onClick={onCancel}>취소</button>
        <button type="button" onClick={() => cropper.current?.rotate(90)}>회전</button>
        <button type="button" onClick={done}>완료</button>
      </div>
    </div>
  )
}
