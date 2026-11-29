import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import StudentMaterials from './StudentMaterials'
import TeacherMaterials from './TeacherMaterials'
import { downloadUrl, listMaterials, uploadMaterial } from './materialsApi'

vi.mock('./materialsApi', () => ({ listMaterials: vi.fn(), uploadMaterial: vi.fn(), downloadUrl: vi.fn() }))

const mats = [{ id: 'm1', title: '시 단원', file_path: 'materials/x.pdf', created_at: '2026-12-01T00:00:00Z' }]
beforeEach(() => {
  vi.mocked(listMaterials).mockReset().mockResolvedValue(mats)
  vi.mocked(uploadMaterial).mockReset().mockResolvedValue(mats[0])
  vi.mocked(downloadUrl).mockReset().mockResolvedValue('https://signed/x.pdf')
})

test('학생 화면은 업로드 폼 없이 목록과 다운로드 버튼만 있다', async () => {
  const open = vi.spyOn(window, 'open').mockImplementation(() => null)
  render(<StudentMaterials />)
  expect(await screen.findByText('시 단원')).toBeInTheDocument()
  expect(screen.queryByLabelText('자료 제목')).not.toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: '다운로드' }))
  expect(downloadUrl).toHaveBeenCalledWith(mats[0])
  expect(open).toHaveBeenCalledWith('https://signed/x.pdf', '_blank')
})

test('강사 화면은 업로드 폼이 있고 올리면 uploadMaterial을 부른다', async () => {
  render(<TeacherMaterials />)
  await screen.findByText('시 단원')
  await userEvent.type(screen.getByLabelText('자료 제목'), '소설 단원')
  await userEvent.upload(screen.getByLabelText('PDF 파일 선택'), new File(['%PDF'], 'n.pdf', { type: 'application/pdf' }))
  await userEvent.click(screen.getByRole('button', { name: '자료 올리기' }))
  expect(uploadMaterial).toHaveBeenCalledWith('소설 단원', expect.any(File))
})
