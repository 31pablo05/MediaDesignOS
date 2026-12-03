import { createClient, type SupabaseClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

/** Si faltan las variables de entorno, la app arranca en modo demo. */
export const supabase: SupabaseClient | null = url && key ? createClient(url, key) : null

export const SUPABASE_URL = url ?? ''
export const SUPABASE_KEY = key ?? ''
