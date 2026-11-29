const MAX_SIDE = 2048
const MAX_PDF_BYTES = 20 * 1024 * 1024

export function validateFile(file: File): string | null {
  if (file.size === 0) return '빈 파일이에요'
  const isImage = file.type.startsWith('image/') || /\.(heic|heif)$/i.test(file.name)
  if (isImage) return null
  if (file.type === 'application/pdf') {
    return file.size > MAX_PDF_BYTES ? 'PDF는 20MB 이하만 올릴 수 있어요' : null
  }
  return '사진 또는 PDF만 올릴 수 있어요'
}

export function fitWithin(width: number, height: number, max: number): { width: number; height: number } {
  const longSide = Math.max(width, height)
  if (longSide <= max) return { width, height }
  const scale = max / longSide
  return { width: Math.round(width * scale), height: Math.round(height * scale) }
}

/** 사진을 긴 변 2048px 이하 JPEG으로 줄인다. 읽을 수 없으면 한국어 오류를 던진다. */
export async function prepareImage(file: File): Promise<Blob> {
  try {
    const bitmap = await createImageBitmap(file)
    const { width, height } = fitWithin(bitmap.width, bitmap.height, MAX_SIDE)
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    canvas.getContext('2d')!.drawImage(bitmap, 0, 0, width, height)
    bitmap.close?.()
    return await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('toBlob'))), 'image/jpeg', 0.85),
    )
  } catch {
    throw new Error('읽을 수 없는 사진이에요')
  }
}
