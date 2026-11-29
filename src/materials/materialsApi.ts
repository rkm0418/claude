import { supabase } from '../lib/supabase'
import type { Material } from '../lib/types'
import { signedUrl } from '../threads/threadsApi'
import { uploadFile } from '../upload/storage'

export async function uploadMaterial(title: string, file: File): Promise<Material> {
  if (file.type !== 'application/pdf') throw new Error('수업 자료는 PDF만 올릴 수 있어요')
  if (!title.trim()) throw new Error('제목을 입력해 주세요')
  const path = `materials/${crypto.randomUUID()}.pdf`
  await uploadFile(path, file, 'application/pdf')
  const { data, error } = await supabase
    .from('materials')
    .insert({ title: title.trim(), file_path: path })
    .select()
    .single()
  if (error || !data) throw error ?? new Error('자료를 저장하지 못했어요')
  return data as Material
}

export async function listMaterials(): Promise<Material[]> {
  const { data, error } = await supabase.from('materials').select('*').order('created_at', { ascending: false })
  if (error) throw error
  return data as Material[]
}

export function downloadUrl(m: Material): Promise<string> {
  return signedUrl(m.file_path)
}
