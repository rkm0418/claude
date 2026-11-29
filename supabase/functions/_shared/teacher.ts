import { createClient, type SupabaseClient } from 'https://esm.sh/@supabase/supabase-js@2'

export const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

export function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  })
}

/** 호출자가 강사인지 확인하고 service-role 클라이언트를 돌려준다. 아니면 null. */
export async function requireTeacher(req: Request): Promise<SupabaseClient | null> {
  const url = Deno.env.get('SUPABASE_URL')!
  const caller = createClient(url, Deno.env.get('SUPABASE_ANON_KEY')!, {
    global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } },
  })
  const { data: userData } = await caller.auth.getUser()
  if (!userData.user) return null
  const { data: profile } = await caller.from('profiles').select('role').eq('id', userData.user.id).single()
  if (profile?.role !== 'teacher') return null
  return createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)
}
