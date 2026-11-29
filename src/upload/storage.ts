import { supabase } from '../lib/supabase'

export const BUCKET = 'files'

export async function uploadFile(path: string, blob: Blob | File, mime: string): Promise<void> {
  const { error } = await supabase.storage.from(BUCKET).upload(path, blob, { contentType: mime })
  if (error) throw error
}

export function extFor(mime: string): string {
  if (mime === 'application/pdf') return 'pdf'
  if (mime === 'image/png') return 'png'
  return 'jpg'
}
