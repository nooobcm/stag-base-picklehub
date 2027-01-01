import { supabase } from '../../lib/supabase'

export async function sendBookingConfirmationEmail(bookingId:string){if(!supabase)return {error:new Error('Supabase is not configured.')};const {data,error:sessionError}=await supabase.auth.refreshSession();if(sessionError||!data.session)return {error:new Error('Your admin session expired. Sign out and sign in again, then retry.')};return supabase.functions.invoke('booking-confirmation-email',{body:{booking_id:bookingId},headers:{Authorization:`Bearer ${data.session.access_token}`}})}
