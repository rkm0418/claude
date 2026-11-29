import { supabase } from '../lib/supabase'
import type { PlannerItem, Profile } from '../lib/types'
import { addDays, ymd } from '../lib/week'

export async function listItems(studentId: string, weekStart: Date): Promise<PlannerItem[]> {
  const { data, error } = await supabase
    .from('planner_items')
    .select('*')
    .eq('student_id', studentId)
    .gte('due_date', ymd(weekStart))
    .lte('due_date', ymd(addDays(weekStart, 6)))
    .order('due_date')
  if (error) throw error
  return data as PlannerItem[]
}

export async function addItem(item: Omit<PlannerItem, 'id' | 'done'>): Promise<PlannerItem> {
  const { data, error } = await supabase.from('planner_items').insert(item).select().single()
  if (error) throw error
  return data as PlannerItem
}

export async function setDone(id: string, done: boolean): Promise<void> {
  const { error } = await supabase.from('planner_items').update({ done }).eq('id', id)
  if (error) throw error
}

export async function listStudents(): Promise<Profile[]> {
  const { data, error } = await supabase.from('profiles').select('*').eq('role', 'student').order('display_name')
  if (error) throw error
  return data as Profile[]
}
