import { useEffect, useState } from 'react'
import { supabase, type Booking } from '../../lib/supabase'
import { localDate } from "../../lib/dates"
import { AdminDaySchedule } from "../../features/bookings/AdminDaySchedule"

export function ViewerBookingsDashboard(){
 const [date,setDate]=useState(localDate())
 const [rows,setRows]=useState<Booking[]>([])
 const [loading,setLoading]=useState(true)
 const [error,setError]=useState('')
 function moveDate(days:number){const next=new Date(`${date}T12:00:00`);next.setDate(next.getDate()+days);setDate(`${next.getFullYear()}-${String(next.getMonth()+1).padStart(2,'0')}-${String(next.getDate()).padStart(2,'0')}`)}
 useEffect(()=>{if(!supabase)return;let active=true;const refresh=async()=>{const {data,error:loadError}=await supabase!.rpc('get_viewer_daily_bookings',{p_booking_date:date});if(!active)return;if(loadError){setError(loadError.message);setRows([])}else{setError('');setRows((data||[]) as Booking[])}setLoading(false)};setLoading(true);void refresh();const timer=window.setInterval(()=>void refresh(),15000);return()=>{active=false;window.clearInterval(timer)}},[date])
 return <main className="page-shell"><div className="page-intro"><span className="eyebrow">READ ONLY · COURT SCHEDULE</span><h1>Daily <em>bookings.</em></h1><p>View the court schedule and booking names. This account cannot make changes.</p></div>{error&&<div className="alert alert-error" role="alert">Could not load daily bookings: {error}</div>}{loading?<div className="loading-inline"><div className="spinner"/>Loading daily bookings…</div>:<AdminDaySchedule date={date} rows={rows} onDateChange={setDate} onMoveDate={moveDate} readOnly/>}</main>
}
