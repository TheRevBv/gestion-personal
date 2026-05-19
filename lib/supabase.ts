import { createClient } from '@supabase/supabase-js'

// Fallback placeholders so Next.js build doesn't throw at module-init time.
// Real values are injected via env vars at runtime.
const supabaseUrl  = process.env.NEXT_PUBLIC_SUPABASE_URL  ?? 'https://placeholder.supabase.co'
const supabaseKey  = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? 'placeholder'

export const supabase = createClient(supabaseUrl, supabaseKey)

export type Transaction = {
  id: number
  context: 'personal' | 'negocio'
  type: 'ingreso' | 'gasto'
  description: string
  amount: number
  category: string
  date: string
  created_at: string
}

export type Task = {
  id: number
  context: 'personal' | 'negocio'
  title: string
  quadrant: 'q1' | 'q2' | 'q3' | 'q4'
  hours: number
  done: boolean
  created_at: string
}
