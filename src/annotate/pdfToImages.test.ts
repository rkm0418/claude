import { pdfToImages } from './pdfToImages'

vi.mock('pdfjs-dist', () => ({
  GlobalWorkerOptions: {},
  getDocument: () => ({
    promise: Promise.resolve({
      numPages: 3,
      getPage: async () => ({
        getViewport: () => ({ width: 100, height: 140 }),
        render: () => ({ promise: Promise.resolve() }),
      }),
    }),
  }),
}))

test('3쪽 PDF는 이미지 Blob 3개가 된다', async () => {
  const canvas = () => ({ width: 0, height: 0, getContext: () => ({}), toBlob: (cb: BlobCallback, type: string) => cb(new Blob(['p'], { type })) })
  vi.spyOn(document, 'createElement').mockImplementation(() => canvas() as never)
  const blobs = await pdfToImages(new Blob(['%PDF']))
  expect(blobs).toHaveLength(3)
  expect(blobs[0].type).toBe('image/jpeg')
  vi.restoreAllMocks()
})
