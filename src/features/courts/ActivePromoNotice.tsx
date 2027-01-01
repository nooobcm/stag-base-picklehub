import { useEffect, useState } from 'react'
import { ArrowRight, Sparkles } from 'lucide-react'
import { peso, hourLabel } from '../../lib/supabase'
import { useCourtPricing } from "./courtPricing"
import { BookLink } from "../bookings/BookingRules"

export function ActivePromoNotice(){
 const {specialRates}=useCourtPricing()
 const [now,setNow]=useState(()=>new Date())
 useEffect(()=>{const timer=window.setInterval(()=>setNow(new Date()),30000);return()=>window.clearInterval(timer)},[])
 const date=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Manila',year:'numeric',month:'2-digit',day:'2-digit'}).format(now)
 const active=specialRates.filter(schedule=>schedule.enabled&&date<=schedule.end_date)
 if(!active.length)return null
 const dateLabel=(value:string)=>new Date(`${value}T12:00:00`).toLocaleDateString('en-PH',{month:'short',day:'numeric',year:'numeric'})
 return <aside className="active-promo-notice" aria-label="Special court promotion" aria-live="polite"><span className="active-promo-icon"><Sparkles size={18}/></span><div className="active-promo-title"><small>LIMITED-TIME OFFER</small><b>Special Promo Now!!</b></div><div className="active-promo-list">{active.map(schedule=><div className="active-promo-item" key={schedule.id}><b>Court {schedule.court_id} · {schedule.court_id===1?'The Basic':'The Pro'} · {peso(schedule.hourly_rate)}/hour</b><span>{dateLabel(schedule.start_date)} – {dateLabel(schedule.end_date)} · {hourLabel(schedule.start_hour)} – {hourLabel(schedule.end_hour)}</span></div>)}</div><BookLink className="active-promo-link" to="/book">See promo times <ArrowRight size={15}/></BookLink></aside>
}
