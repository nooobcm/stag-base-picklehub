import { supabase, type Booking, hourLabel } from '../../lib/supabase'
import { useEffect, useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { bookingSelections, compactHourLabel } from "./bookingUtils"
import { BookingDatePicker } from "./BookingDatePicker"
import { localDate } from "../../lib/dates"

export function AdminDaySchedule({date,rows,onDateChange,onMoveDate,onViewBooking,readOnly=false}:{date:string;rows:Booking[];onDateChange:(date:string)=>void;onMoveDate:(days:number)=>void;onViewBooking?:(booking:Booking)=>void;readOnly?:boolean}){
 const [statuses,setStatuses]=useState<Record<number,Record<number,string>>>({});
 useEffect(()=>{if(!supabase)return;let active=true;const refresh=async()=>{const results=await Promise.all([1,2].map(court=>supabase!.rpc('get_slot_availability',{p_court_id:court,p_booking_date:date})));if(!active)return;const next:Record<number,Record<number,string>>={};results.forEach((result,index)=>{next[index+1]=Object.fromEntries((result.data||[]).map((slot:{hour:number;slot_status:string})=>[slot.hour,slot.slot_status]))});setStatuses(next)};void refresh();const timer=window.setInterval(()=>void refresh(),15000);return()=>{active=false;window.clearInterval(timer)}},[date]);
 const hours=Array.from({length:17},(_,i)=>i+6);
 const dayLabel=new Date(`${date}T12:00:00`).toLocaleDateString('en-PH',{weekday:'long',month:'long',day:'numeric',year:'numeric'});
 const bookingForHour=(court:number,hour:number)=>rows.find(row=>row.booking_date===date&&['held','pending','confirmed','completed'].includes(row.status)&&bookingSelections(row).some(selection=>selection.court_id===court&&selection.hours.includes(hour)));
 const bookingIsDone=(booking:Booking)=>{if(booking.status==='completed')return true;if(booking.status!=='confirmed')return false;const endHour=Math.max(...bookingSelections(booking).flatMap(selection=>selection.hours))+1;return new Date(`${booking.booking_date}T${String(endHour).padStart(2,'0')}:00:00+08:00`).getTime()<=Date.now()};
 return <section className="admin-day-schedules" aria-label={`Daily court timeline for ${dayLabel}`}>
  <header className="admin-timeline-header">
   <div className="admin-timeline-date"><span className="eyebrow">DAILY COURT TIMELINE</span><b>{dayLabel}</b></div>
   <div className="admin-date-calendar admin-date-calendar-wide"><BookingDatePicker date={date} onDateChange={onDateChange} today={localDate()} disabled={false} description="Choose a date to view bookings." allowPast headerActions={<div className="admin-date-actions"><button type="button" aria-label="Previous day" onClick={()=>onMoveDate(-1)}><ChevronLeft size={15}/></button><button type="button" className="admin-date-today" onClick={()=>onDateChange(localDate())}>Today</button><button type="button" aria-label="Next day" onClick={()=>onMoveDate(1)}><ChevronRight size={15}/></button></div>}/></div>
  </header>
  <div className="admin-shared-timeline">
   <div className="admin-shared-timeline-head"><span>TIME</span><b>COURT 1 <small>· The Basic</small></b><b>COURT 2 <small>· The Pro</small></b></div>
   {hours.map((hour,index)=><span className="admin-shared-time" key={`time-${hour}`} style={{gridColumn:1,gridRow:index+2}}><span className="timeline-time-wide">{hourLabel(hour)} – {hourLabel(hour+1)}</span><span className="timeline-time-compact">{compactHourLabel(hour)}–{compactHourLabel(hour+1)}</span></span>)}
   {[1,2].flatMap(court=>{
    const slots=hours.map(hour=>{const booking=bookingForHour(court,hour);const availabilityStatus=statuses[court]?.[hour]||'available';return {hour,status:availabilityStatus==='booked'&&booking&&bookingIsDone(booking)?'done':availabilityStatus,booking}});
    const tiles:React.ReactNode[]=[];
    for(let index=0;index<slots.length;){
     const current=slots[index];let span=1;
     if((current.status==='booked'||current.status==='pending'||current.status==='done')&&current.booking){while(index+span<slots.length&&slots[index+span].status===current.status&&slots[index+span].booking?.id===current.booking.id)span++}
     const title=current.status==='pending'?'Processing'+(current.booking?.customer_name?' · '+current.booking.customer_name:''):current.status==='booked'?'Booked'+(current.booking?.customer_name?' · '+current.booking.customer_name:''):current.status==='done'?'Done'+(current.booking?.customer_name?' · '+current.booking.customer_name:''):current.status==='maintenance'?'Blocked':'Available';
     let content:React.ReactNode;
     if(current.status==='pending')content='Processing';
     else if(current.status==='done'&&current.booking)content=<><span className="schedule-hour-customer">{current.booking.customer_name||'Booked'}</span><small className="schedule-hour-done-label">Done</small>{!readOnly&&onViewBooking&&<button type="button" className="schedule-hour-details" onClick={()=>onViewBooking(current.booking!)}>Details</button>}</>;
     else if(current.status==='done')content='Done';
     else if(current.status==='booked'&&current.booking)content=<><span className="schedule-hour-customer">{current.booking.customer_name||'Booked'}</span>{!readOnly&&onViewBooking&&<button type="button" className="schedule-hour-details" onClick={()=>onViewBooking(current.booking!)}>Details</button>}</>;
     else if(current.status==='booked')content='Booked';
     else content=current.status==='maintenance'?'Blocked':'Available';
     tiles.push(<div className={'admin-shared-slot schedule-hour '+current.status} key={`court-${court}-hour-${current.hour}`} style={{gridColumn:court+1,gridRow:`${index+2} / span ${span}`}} title={title} aria-label={`Court ${court}, ${hourLabel(current.hour)} to ${hourLabel(current.hour+span)}: ${title}`}>{content}</div>);
     index+=span;
    }
    return tiles;
   })}
  </div>
 </section>
}
