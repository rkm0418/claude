import { fitWithin, prepareImage, validateFile } from './prepareImage'

const MB = 1024 * 1024
const file = (bytes: number, name: string, type: string) => new File([new ArrayBuffer(bytes)], name, { type })

describe('validateFile', () => {
  test('사진과 PDF는 통과', () => {
    expect(validateFile(file(10, 'a.jpg', 'image/jpeg'))).toBeNull()
    expect(validateFile(file(10, 'a.png', 'image/png'))).toBeNull()
    expect(validateFile(file(10, 'a.heic', 'image/heic'))).toBeNull()
    expect(validateFile(file(10, 'a.pdf', 'application/pdf'))).toBeNull()
  })
  test('20MB 초과 PDF는 거절', () => {
    expect(validateFile(file(21 * MB, 'big.pdf', 'application/pdf'))).toBe('PDF는 20MB 이하만 올릴 수 있어요')
  })
  test('docx는 거절', () => {
    expect(validateFile(file(10, 'a.docx', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'))).toBe(
      '사진 또는 PDF만 올릴 수 있어요',
    )
  })
  test('빈 파일은 거절', () => {
    expect(validateFile(file(0, 'a.jpg', 'image/jpeg'))).toBe('빈 파일이에요')
  })
})

test('fitWithin은 긴 변을 2048 이하로 줄이고 비율을 지킨다', () => {
  expect(fitWithin(4000, 3000, 2048)).toEqual({ width: 2048, height: 1536 })
  expect(fitWithin(3000, 4000, 2048)).toEqual({ width: 1536, height: 2048 })
  expect(fitWithin(800, 600, 2048)).toEqual({ width: 800, height: 600 })
})

describe('prepareImage', () => {
  afterEach(() => vi.unstubAllGlobals())

  test('4000x3000 사진을 2048x1536 이하 JPEG으로 만든다', async () => {
    vi.stubGlobal('createImageBitmap', async () => ({ width: 4000, height: 3000, close() {} }))
    const canvas = { width: 0, height: 0, getContext: () => ({ drawImage() {} }), toBlob: (cb: BlobCallback, type: string) => cb(new Blob(['x'], { type })) }
    vi.spyOn(document, 'createElement').mockReturnValueOnce(canvas as never)
    const out = await prepareImage(file(10, 'p.jpg', 'image/jpeg'))
    expect(canvas.width).toBe(2048)
    expect(canvas.height).toBe(1536)
    expect(out.type).toBe('image/jpeg')
  })

  test('읽을 수 없는 사진은 한국어 오류를 던진다', async () => {
    vi.stubGlobal('createImageBitmap', async () => {
      throw new Error('decode')
    })
    await expect(prepareImage(file(10, 'broken.jpg', 'image/jpeg'))).rejects.toThrow('읽을 수 없는 사진이에요')
  })
})
