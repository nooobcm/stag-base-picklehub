import { useEffect, useRef, useState, type ReactNode } from 'react'
import { CalendarDays, ChevronLeft, ChevronRight, Sparkles, X } from 'lucide-react'
import { createPortal } from 'react-dom'
import { peso, hourLabel } from '../../lib/supabase'
import { localDate } from "../../lib/dates"
import { useCourtPricing } from "../courts/courtPricing"
import { compactHourLabel } from "./bookingUtils"

export function ThemedDatePickerButton({date,today,onDateChange,disabled}:{date:string;today:string;onDateChange:(date:string)=>void;disabled:boolean}) {
 const [open,setOpen]=useState(false)
 const [viewMonth,setViewMonth]=useState(()=>new Date(`${date}T12:00:00`))
 const rootRef=useRef<HTMLDivElement>(null)
 useEffect(()=>{setViewMonth(new Date(`${date}T12:00:00`))},[date])
 useEffect(()=>{if(!open)return;const key=(event:KeyboardEvent)=>{if(event.key==='Escape')setOpen(false)};document.addEventListener('keydown',key);const previousOverflow=document.body.style.overflow;document.body.style.overflow='hidden';return()=>{document.removeEventListener('keydown',key);document.body.style.overflow=previousOverflow}},[open])
 const year=viewMonth.getFullYear(), month=viewMonth.getMonth()
 const monthStart=new Date(year,month,1)
 const firstDay=(monthStart.getDay()+6)%7
 const daysInMonth=new Date(year,month+1,0).getDate()
 const cells:Array<number|null>=[...Array.from({length:firstDay},()=>null),...Array.from({length:daysInMonth},(_,index)=>index+1)]
 const monthTitle=monthStart.toLocaleDateString('en-PH',{month:'long',year:'numeric'})
 const dateValue=(day:number)=>`${year}-${String(month+1).padStart(2,'0')}-${String(day).padStart(2,'0')}`
 const shiftMonth=(amount:number)=>setViewMonth(current=>new Date(current.getFullYear(),current.getMonth()+amount,1,12))
 return <><div className="booking-calendar-anchor" ref={rootRef}>
  <button type="button" className="booking-date-current" aria-label="Choose booking date" aria-expanded={open} onClick={()=>setOpen(value=>!value)} disabled={disabled}>{new Date(`${date}T12:00:00`).toLocaleDateString('en-PH',{weekday:'short',month:'short',day:'numeric'})}<CalendarDays size={13}/></button>
  </div>{open&&createPortal(<div className="booking-calendar-backdrop" onMouseDown={event=>{if(event.target===event.currentTarget)setOpen(false)}}><div className="booking-calendar-popover" role="dialog" aria-modal="true" aria-label="Choose booking date">
   <div className="booking-calendar-heading"><button type="button" aria-label="Previous month" disabled={year<Number(today.slice(0,4))||(year===Number(today.slice(0,4))&&month<=Number(today.slice(5,7))-1)} onClick={()=>shiftMonth(-1)}><ChevronLeft size={16}/></button><b>{monthTitle}</b><button type="button" aria-label="Next month" onClick={()=>shiftMonth(1)}><ChevronRight size={16}/></button><button type="button" aria-label="Close calendar" onClick={()=>setOpen(false)}><X size={16}/></button></div>
   <div className="booking-calendar-weekdays">{['Mon','Tue','Wed','Thu','Fri','Sat','Sun'].map(day=><span key={day}>{day}</span>)}</div>
   <div className="booking-calendar-grid">{cells.map((day,index)=>day===null?<span key={`blank-${index}`}/>:<button type="button" key={day} className={`booking-calendar-day${date===dateValue(day)?' selected':''}${today===dateValue(day)?' today':''}`} disabled={disabled||dateValue(day)<today} onClick={()=>{onDateChange(dateValue(day));setOpen(false)}}>{day}</button>)}</div>
   <button type="button" className="booking-calendar-today" disabled={disabled||date===today} onClick={()=>{onDateChange(today);setViewMonth(new Date(`${today}T12:00:00`));setOpen(false)}}>Today</button>
  </div></div>,document.body)}</>
}

export function BookingDatePicker({date,onDateChange,today,disabled,description='This date applies to both courts.',allowPast=false,headerActions,hideMonth=false}:{date:string;onDateChange:(date:string)=>void;today:string;disabled:boolean;description?:string;allowPast?:boolean;headerActions?:ReactNode;hideMonth?:boolean}){
 const datePickerRef=useRef<HTMLInputElement>(null)
 const rawDayDistance=Math.round((Date.parse(`${date}T12:00:00`)-Date.parse(`${today}T12:00:00`))/86400000)
 const dayDistance=allowPast?rawDayDistance:Math.max(0,rawDayDistance)
 const weekOffset=Math.floor(dayDistance/7)*7
 const days=Array.from({length:7},(_,i)=>localDate(weekOffset+i))
 const monthLabel=new Date(`${date}T12:00:00`).toLocaleDateString('en-PH',{month:'long',year:'numeric'})
 return <section className="availability-picker booking-shared-date-picker"><header className="availability-picker-head"><div><span className="picker-icon"><CalendarDays size={17}/></span><div><h3>Booking date</h3><p>{description}</p></div></div><div className="availability-date-controls">{!hideMonth&&<><button type="button" className="availability-month availability-month-button" onClick={()=>{const picker=document.querySelector<HTMLInputElement>('.booking-date-input-overlay')||datePickerRef.current;if(!picker)return;if(typeof picker.showPicker==='function')picker.showPicker();else picker.click()}} disabled={disabled}>{monthLabel}<CalendarDays size={14}/></button><input ref={datePickerRef} className="availability-date-input" type="date" aria-label="Choose booking date" value={date} min={allowPast?undefined:today} disabled={disabled} onChange={e=>{if(e.target.value)onDateChange(e.target.value)}}/></>}{headerActions}</div></header><div className="availability-days">{!headerActions&&<button className="availability-arrow" aria-label="Show previous dates" disabled={(!allowPast&&weekOffset<=0)||disabled} onClick={()=>onDateChange(allowPast?localDate(weekOffset-7):localDate(Math.max(0,weekOffset-7)))}>‹</button>}{days.map(day=><button key={day} className={`availability-day${date===day?' active':''}`} disabled={disabled} onClick={()=>onDateChange(day)}><small>{day===today?'Today':new Date(`${day}T12:00:00`).toLocaleDateString('en-PH',{weekday:'short'})}</small><b>{new Date(`${day}T12:00:00`).getDate()}</b></button>)}{!headerActions&&<button className="availability-arrow" aria-label="Show later dates" disabled={disabled} onClick={()=>onDateChange(localDate(weekOffset+7))}>›</button>}</div></section>
}

export function PlayTimePicker({date,court,slots,selectedSlots,slotStatuses,blockReasons,today,onSelectSlot,disabled}:{date:string;court:number;slots:number[];selectedSlots:number[];slotStatuses:Record<number,string>;blockReasons:Record<number,string>;today:string;onSelectSlot:(hour:number)=>void;disabled:boolean}) {
 const {rates,specialRates,rateFor}=useCourtPricing()
 const timeParts=Object.fromEntries(new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Manila',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'}).formatToParts(new Date()).map(part=>[part.type,part.value]))
 const currentHour=Number(timeParts.hour),currentMinute=Number(timeParts.minute),currentSecond=Number(timeParts.second)
 const isPast=(hour:number)=>date===today&&(hour<currentHour||(hour===currentHour&&(currentMinute>0||currentSecond>0)))
 return <section className="availability-picker dual-court-picker-card"><header className="availability-picker-head"><div><span className="picker-icon"><CalendarDays size={17}/></span><div><h3>Court {court} - {court===1?'The Basic':'The Pro'}</h3><p>{court===1?'Rubberized':'Silica'} floor · Base rate ₱{rates[court]}/hour</p></div></div></header><div className="court-booking-content"><img className="court-booking-photo" src={court===1?"/court-1.jpg":"/court-2.jpg"} alt={(court===1?"Court 1 · The Basic":"Court 2 · The Pro")+" pickleball court"}/><div className="availability-table booking-hour-grid">{slots.map(hour=>{const status=slotStatuses[hour];const selected=selectedSlots.includes(hour);const past=isPast(hour);const finished=new Date(`${date}T00:00:00+08:00`).getTime()+(hour+1)*3600000<=Date.now();const unavailable=Boolean(status)||past;const reason=blockReasons[hour];const rate=rateFor(court,date,hour);const promo=specialRates.some(schedule=>schedule.enabled&&schedule.court_id===court&&date>=schedule.start_date&&date<=schedule.end_date&&hour>=schedule.start_hour&&hour<schedule.end_hour);const state=status==='held'?'On hold':status==='pending'?'Pending':status==='booked'?(finished?'Done':'Booked'):status==='maintenance'?'Blocked':finished?'Done':past?'Available':selected?'Selected · '+peso(rate):peso(rate);const description=status==='maintenance'&&reason?'Blocked: '+reason:state;return <button key={hour} title={status==='maintenance'?description:undefined} aria-label={hourLabel(hour)+' to '+hourLabel(hour+1)+', '+(promo?'special promo, ':'')+description} className={'availability-slot booking-hour-tile'+(selected?' selected':'')+(promo?' promo-price':'')+(status?' '+status:past?' unavailable':'')+(finished&&status==='booked'?' past-booked-done':finished&&!status?' past-unbooked-done':past&&!status?' past-available':'')} disabled={disabled||unavailable} onClick={()=>onSelectSlot(hour)}><span className="booking-hour-time"><span className="booking-time-wide">{hourLabel(hour)} – {hourLabel(hour+1)}</span><span className="booking-time-compact">{compactHourLabel(hour)} - {compactHourLabel(hour+1)}</span></span>{promo&&<span className="booking-promo-tag"><Sparkles size={10}/> PROMO</span>}<span className="booking-hour-state">{state}</span>{status==='maintenance'&&reason&&<span className="booking-hour-block-reason">{reason}</span>}</button>})}</div></div><div className="availability-legend"><span><i className="legend-available"/> Available</span><span><i className="legend-booked"/> Booked</span><span><i className="legend-pending"/> Pending</span><span><i className="legend-held"/> On hold</span><span><i className="legend-maintenance"/> Blocked</span><span><i className="legend-selected"/> Selected</span></div></section>
}
