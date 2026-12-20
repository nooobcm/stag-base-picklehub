import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined
export const supabase = url && key ? createClient(url, key, {
  auth: {
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: true,
  },
}) : null

export type Booking = {
  id: string; reference: string; user_id: string; court_id: number; booking_date: string
  start_hour: number; duration_hours: number; total_price: number; status: string
  paddle_count?: number; paddle_fee?: number
  voucher_code?: string | null; voucher_discount?: number; voucher_type?: string | null; voucher_value?: number | null
  payment_status: string; created_at: string; hold_expires_at?: string | null
  payment_method?: 'cash' | 'online' | string | null
  selected_hours?: number[] | null
  court_selections?: { court_id:number; hours:number[]; hourly_rate?:number; hourly_rates?:{hour:number;rate:number}[]; subtotal?:number }[] | null
  customer_name?: string | null; customer_email?: string | null; customer_phone?: string | null
  profiles?: { full_name: string; email: string } | null
  payments?: { status: string; rejection_reason: string | null; submitted_at: string }[]
}
export const peso = (value: number) => `₱${Number(value).toLocaleString('en-PH',{minimumFractionDigits:0,maximumFractionDigits:2})}`
export const hourLabel = (hour: number) => `${hour % 12 || 12}:00 ${hour < 12 ? 'AM' : 'PM'}`
