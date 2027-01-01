import { useNavigate } from 'react-router-dom'
import { useEffect, useMemo, useRef, useState } from 'react'
import { BookingVoucherEntry, type AppliedVoucher } from '../../features/vouchers/BookingVouchers'
import { supabase, peso } from '../../lib/supabase'
import { ArrowRight, ChevronLeft, ChevronRight, ShieldCheck, X } from 'lucide-react'
import { createPortal } from 'react-dom'
import { useCourtPricing, courtRateGroups } from "../../features/courts/courtPricing"
import { localDate } from "../../lib/dates"
import { activeBookingDraftKey, saveActiveGuestHold } from "../../features/bookings/bookingDraft"
import { BookingDatePicker, ThemedDatePickerButton, PlayTimePicker } from "../../features/bookings/BookingDatePicker"
import { slotRanges } from "../../features/bookings/bookingUtils"

export function BookingPage() {
 const navigate=useNavigate()
 const {rateFor,refresh}=useCourtPricing()
 const [date,setDate]=useState(localDate())
 const [selected,setSelected]=useState<Record<number,number[]>>({1:[],2:[]})
 const [statuses,setStatuses]=useState<Record<number,Record<number,string>>>({1:{},2:{}})
 const [blockReasons,setBlockReasons]=useState<Record<number,Record<number,string>>>({1:{},2:{}})
 const [busy,setBusy]=useState(false)
 const [contact,setContact]=useState({name:'',email:'',phone:''})
 const [paddleCount,setPaddleCount]=useState(0)
 const [paddleAvailability,setPaddleAvailability]=useState<Record<number,number>>({})
 const [paddleAvailabilityLoading,setPaddleAvailabilityLoading]=useState(true)
 const [paddleAvailabilityError,setPaddleAvailabilityError]=useState(false)
 const [agreed,setAgreed]=useState(false)
 const [bookingAttempted,setBookingAttempted]=useState(false)
 const [showSummary,setShowSummary]=useState(false)
 const [restoredNotice,setRestoredNotice]=useState(false)
 const [draftHold,setDraftHold]=useState<{id:string;access_token:string}|null>(null)
 const [voucher,setVoucher]=useState<AppliedVoucher|null>(null)
 const [voucherBusy,setVoucherBusy]=useState(false)
 const [releasingHold,setReleasingHold]=useState(false)
 const releaseInProgress=useRef(false)
 const [error,setError]=useState('')
 const preserveRestoredSelection=useRef(false)
 const today=localDate()
 const slots=useMemo(()=>Array.from({length:17},(_,i)=>i+6),[])
 useEffect(()=>{void refresh()},[date])
 const counts:Record<number,number>={1:selected[1].length,2:selected[2].length}
 const total=[1,2].reduce((sum,court)=>sum+selected[court].reduce((courtTotal,hour)=>courtTotal+rateFor(court,date,hour),0),0)
 const selectedRentalHours=[...new Set([...(selected[1]||[]),...(selected[2]||[])])]
 const rentalHours=selectedRentalHours.length
 const availablePaddles=selectedRentalHours.length?Math.min(...selectedRentalHours.map(hour=>paddleAvailability[hour]??0)):4
 const safePaddleCount=Math.min(paddleCount,availablePaddles)
 const paddleFee=safePaddleCount>0?safePaddleCount*(50+Math.max(0,rentalHours-1)*25):0
 const totalDue=Math.max(0,total-Number(voucher?.discount||0))+paddleFee
 useEffect(()=>{setPaddleCount(current=>Math.min(current,availablePaddles))},[availablePaddles])
 const selectedCourtCount=[1,2].filter(court=>counts[court]>0).length
 const emailIsValid=/^[^\s@]+@[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)*\.com$/i.test(contact.email.trim())
 const phoneDigits=contact.phone.replace(/\D/g,'')
 const phoneIsValid=phoneDigits.length===11
 const contactFieldErrors={name:contact.name.trim()?'':'Enter your full name or club name.',email:emailIsValid?'':'Enter a valid email address ending in .com, such as you@example.com.',phone:phoneIsValid?'':'Enter a valid number with exactly 11 digits.',agreement:agreed?'':'Please accept the booking agreement to continue.'}

 useEffect(()=>{
   if(!supabase)return
   const saved=localStorage.getItem(activeBookingDraftKey)
   if(!saved)return
   let snapshot:{draft?:{id?:string;access_token?:string};date?:string;selected?:Record<number,number[]>;contact?:{name:string;email:string;phone:string};agreed?:boolean;paddleCount?:number;voucher?:AppliedVoucher|null}
   try{snapshot=JSON.parse(saved)}catch{localStorage.removeItem(activeBookingDraftKey);return}
   const draft=snapshot.draft
   if(!draft?.id||!draft.access_token||!snapshot.date||!snapshot.selected){localStorage.removeItem(activeBookingDraftKey);return}
   let active=true
   void supabase.rpc('renew_guest_booking_draft',{p_booking_id:draft.id,p_token:draft.access_token}).then(({error:restoreError})=>{
     if(!active)return
     if(restoreError){localStorage.removeItem(activeBookingDraftKey);setError('Your saved booking form expired. Please select the times again.');return}
     preserveRestoredSelection.current=snapshot.date!==date
     setDate(snapshot.date!)
     setSelected(snapshot.selected!)
     setContact(snapshot.contact||{name:'',email:'',phone:''})
     setAgreed(Boolean(snapshot.agreed))
     setPaddleCount(Math.max(0,Math.min(4,Number(snapshot.paddleCount)||0)))
     if(snapshot.voucher){void supabase!.rpc('get_guest_booking',{p_booking_id:draft.id,p_token:draft.access_token}).then(({data})=>{if(active&&data?.voucher_code)setVoucher({code:data.voucher_code,discount:Number(data.voucher_discount)||0})})}
     setDraftHold({id:draft.id!,access_token:draft.access_token!})
     setRestoredNotice(true)
     setShowSummary(true)
   })
   return()=>{active=false}
 },[])

 useEffect(()=>{
   if(!draftHold||!showSummary)return
   try{localStorage.setItem(activeBookingDraftKey,JSON.stringify({draft:draftHold,date,selected,contact,agreed,paddleCount,voucher}))}catch{}
 },[draftHold,showSummary,date,selected,contact,agreed,paddleCount,voucher])

 useEffect(()=>{if(!showSummary)return;const close=(event:KeyboardEvent)=>{if(event.key==='Escape'){event.preventDefault();void cancelAndLeave()}};const previousOverflow=document.body.style.overflow;document.body.style.overflow='hidden';document.addEventListener('keydown',close);return()=>{document.body.style.overflow=previousOverflow;document.removeEventListener('keydown',close)}},[showSummary,draftHold,busy,voucherBusy])

 useEffect(()=>{if(!showSummary||!draftHold||!supabase)return;const timer=window.setInterval(()=>{void supabase!.rpc('renew_guest_booking_draft',{p_booking_id:draftHold.id,p_token:draftHold.access_token}).then(({error:renewError})=>{if(renewError){localStorage.removeItem(activeBookingDraftKey);setError('Your time reservation expired. Please select the times again.');setShowSummary(false);setDraftHold(null)}})},10000);return()=>window.clearInterval(timer)},[showSummary,draftHold])

 useEffect(()=>{
   if(preserveRestoredSelection.current)preserveRestoredSelection.current=false
   else setSelected({1:[],2:[]})
   if(!supabase){setStatuses({1:{},2:{}});setBlockReasons({1:{},2:{}});return}
   let active=true
   let refreshTimer:number|undefined
   let refreshing=false
   let refreshRequested=false
   const refresh=async()=>{
     if(refreshing){refreshRequested=true;return}
     refreshing=true
     try{
       const startOfDay=new Date(`${date}T00:00:00+08:00`)
       const endOfDay=new Date(startOfDay.getTime()+86400000)
       const [results,blocksResult]=await Promise.all([Promise.all([1,2].map(court=>supabase!.rpc('get_slot_availability',{p_court_id:court,p_booking_date:date}))),supabase!.from('court_closures').select('court_id,starts_at,ends_at,reason').lt('starts_at',endOfDay.toISOString()).gt('ends_at',startOfDay.toISOString())])
       if(!active)return
       const next:Record<number,Record<number,string>>={1:{},2:{}}
       const nextReasons:Record<number,Record<number,string>>={1:{},2:{}}
       results.forEach((result,index)=>{if(!result.error)next[index+1]=Object.fromEntries((result.data||[]).map((row:{hour:number;slot_status:string})=>[row.hour,row.slot_status]))})
       ;(blocksResult.data||[]).forEach((block:{court_id:number;starts_at:string;ends_at:string;reason:string})=>{for(let hour=6;hour<23;hour++){const slotStart=new Date(`${date}T${String(hour).padStart(2,'0')}:00:00+08:00`);const slotEnd=new Date(slotStart.getTime()+3600000);if(new Date(block.starts_at)<slotEnd&&new Date(block.ends_at)>slotStart)nextReasons[block.court_id][hour]=block.reason}})
       setStatuses(next)
       setBlockReasons(nextReasons)
     }finally{
       refreshing=false
       if(active&&refreshRequested){refreshRequested=false;window.setTimeout(()=>void refresh(),0)}
     }
   }
   const scheduleRefresh=()=>{if(refreshTimer!==undefined)window.clearTimeout(refreshTimer);refreshTimer=window.setTimeout(()=>void refresh(),200)}
   const channel=supabase.channel(`customer-availability-${date}`)
     .on('postgres_changes',{event:'*',schema:'public',table:'availability_signals',filter:`booking_date=eq.${date}`},scheduleRefresh)
     .subscribe(status=>{if(status==='SUBSCRIBED')void refresh()})
   void refresh()
   const timer=window.setInterval(()=>void refresh(),15000)
   return()=>{active=false;window.clearInterval(timer);if(refreshTimer!==undefined)window.clearTimeout(refreshTimer);void supabase!.removeChannel(channel)}
 },[date])

 useEffect(()=>{
   if(!supabase){setPaddleAvailability({});return}
   let active=true
   const refresh=async()=>{
     setPaddleAvailabilityLoading(true)
     const {data,error}=await supabase!.rpc('get_paddle_availability',{p_booking_date:date})
     if(!active)return
     setPaddleAvailabilityError(Boolean(error||!data||typeof data!=='object'))
     if(!error&&data&&typeof data==='object')setPaddleAvailability(Object.fromEntries(Object.entries(data).map(([hour,count])=>[Number(hour),Number(count)])))
     else setPaddleAvailability({})
     setPaddleAvailabilityLoading(false)
   }
   void refresh()
   const timer=window.setInterval(()=>void refresh(),10000)
   const channel=supabase.channel(`customer-paddles-${date}`).on('postgres_changes',{event:'*',schema:'public',table:'availability_signals',filter:`booking_date=eq.${date}`},()=>void refresh()).subscribe()
   return()=>{active=false;window.clearInterval(timer);void supabase?.removeChannel(channel)}
 },[date])

 function selectSlot(court:number,hour:number){setError('');setSelected(current=>({...current,[court]:current[court].includes(hour)?current[court].filter(value=>value!==hour):[...current[court],hour].sort((a,b)=>a-b)}))}
 function moveBookingDate(days:number){const next=new Date(`${date}T12:00:00`);next.setDate(next.getDate()+days);const nextDate=`${next.getFullYear()}-${String(next.getMonth()+1).padStart(2,'0')}-${String(next.getDate()).padStart(2,'0')}`;if(nextDate>=today)setDate(nextDate)}
 async function openSummary(){
   setError('')
   if(!supabase){setError('Connect Supabase before reserving these times.');return}
   const courtSelections=[1,2].filter(court=>selected[court].length>0).map(court=>({court_id:court,hours:selected[court]}))
   if(!courtSelections.length)return
   setBusy(true)
   const {data,error:rpcError}=await supabase.rpc('create_guest_booking_draft',{p_booking_date:date,p_court_selections:courtSelections})
   setBusy(false)
   if(rpcError){const detail=rpcError.message.toLowerCase().includes('overlap')||rpcError.message.toLowerCase().includes('just taken')?'One of those times was just taken. Check availability and try again.':rpcError.message;setError(detail);return}
   const draft=data as {id:string;access_token:string}
   localStorage.setItem(activeBookingDraftKey,JSON.stringify({draft,date,selected,contact,agreed}))
   setDraftHold(draft)
   setShowSummary(true)
 }
 async function cancelAndLeave(){
   if(busy||voucherBusy||releaseInProgress.current)return
   releaseInProgress.current=true
   setReleasingHold(true)
   setError('')
   if(draftHold&&supabase){
     await new Promise(resolve=>window.setTimeout(resolve,2300))
     try {
       const {error:releaseError}=await supabase.rpc('release_guest_booking_draft',{p_booking_id:draftHold.id,p_token:draftHold.access_token})
       if(releaseError)throw releaseError
     } catch {
       releaseInProgress.current=false
       setReleasingHold(false)
       setError('Could not release the selected times. Please try again.')
       return
     }
     localStorage.removeItem(activeBookingDraftKey)
     setStatuses(current=>{
       const next:Record<number,Record<number,string>>={1:{...current[1]},2:{...current[2]}}
       for(const court of [1,2])for(const hour of selected[court])if(next[court][hour]==='held')delete next[court][hour]
       return next
     })
   }
   setSelected({1:[],2:[]})
   setContact({name:'',email:'',phone:''})
   setAgreed(false)
   setVoucher(null)
   setBookingAttempted(false)
   setRestoredNotice(false)
   setShowSummary(false)
   setDraftHold(null)
   releaseInProgress.current=false
   setReleasingHold(false)
 }

 async function book(){   if(voucherBusy||releaseInProgress.current)return;setBookingAttempted(true);setError('')
   if(contactFieldErrors.name||contactFieldErrors.email||contactFieldErrors.phone||contactFieldErrors.agreement)return
   if(!supabase){setError('Connect Supabase before placing a reservation.');return}
   if(!draftHold){setError('Select Continue booking to reserve these times first.');return}
   setBusy(true)
   const {data,error:rpcError}=await supabase.rpc('finalize_guest_booking_draft',{p_booking_id:draftHold.id,p_token:draftHold.access_token,p_customer_name:contact.name.trim(),p_customer_email:contact.email.trim(),p_customer_phone:phoneDigits,p_paddle_count:safePaddleCount})
   if(rpcError){setBusy(false);const detail=rpcError.message.toLowerCase().includes('overlap')||rpcError.message.toLowerCase().includes('just taken')?'One of those times was just taken. Check availability and try again.':rpcError.message;setError(detail);return}
   const created={...(data as {id:string;reference:string;total_price:number}),access_token:draftHold.access_token}
   sessionStorage.setItem(`guest_booking_token:${created.id}`,created.access_token)
   localStorage.removeItem(activeBookingDraftKey)
   saveActiveGuestHold(created.id,created.access_token)
   setBusy(false)
   navigate(`/booking/${created.id}`)
 }

 return <main className="page-shell booking-layout">
   <div className="page-intro"><span className="eyebrow">MAKE IT A RALLY DAY</span><h1>Book your <em>courts.</em></h1><p>Choose times on either court, or both, in one reservation.</p></div>
   <div className="booking-grid booking-grid-dual">
     <section className="booking-form">
       <div className="form-section-title"><span>01</span><div><h3>Choose your play times</h3><p>Select available hours for either or both courts. Gaps are allowed.</p></div></div>
       <div className="dual-court-picker">
         <BookingDatePicker date={date} onDateChange={setDate} today={today} disabled={busy} hideMonth headerActions={<div className="booking-date-actions"><button type="button" aria-label="Previous day" disabled={busy||date<=today} onClick={()=>moveBookingDate(-1)}><ChevronLeft size={15}/></button><ThemedDatePickerButton date={date} today={today} onDateChange={setDate} disabled={busy}/><button type="button" aria-label="Next day" disabled={busy} onClick={()=>moveBookingDate(1)}><ChevronRight size={15}/></button><button type="button" className="booking-date-today" disabled={busy||date===today} onClick={()=>setDate(today)}>Today</button></div>}/>
         <div className="dual-court-picker-courts court-times-date-transition" key={date}>{[1,2].map(court=><PlayTimePicker key={court} date={date} court={court} slots={slots} selectedSlots={selected[court]} slotStatuses={statuses[court]} blockReasons={blockReasons[court]} today={today} onSelectSlot={hour=>selectSlot(court,hour)} disabled={busy}/>)}</div>
       </div>
     </section>
     {error&&!showSummary&&<div className="alert alert-error" role="alert">{error}</div>}
     {showSummary&&createPortal(<div className="booking-summary-backdrop"><div className="booking-summary-stack">
       {restoredNotice&&<div className="booking-restored-notice" role="status"><div><b>You have an unfinished booking</b><p>We restored your selected times and booking details. Review them and select Book now to submit, or Cancel to release the hold.</p></div><button type="button" aria-label="Dismiss booking restored notice" onClick={()=>setRestoredNotice(false)}><X size={15}/></button></div>}
       <aside className="booking-summary booking-summary-modal">
       <span className="eyebrow">YOUR GAME PLAN</span><h3>Booking summary</h3>
       <div className="summary-line"><span>Date</span><b>{new Date(`${date}T12:00:00`).toLocaleDateString('en-PH',{weekday:'short',month:'short',day:'numeric',year:'numeric'})}</b></div>
       {[1,2].filter(court=>counts[court]>0).map(court=><div className="dual-booking-summary" key={court}><b>{court===1?'The Basic · Court 1':'The Pro · Court 2'}</b><div className="court-summary-row"><span>Court Time:</span><strong>{slotRanges(selected[court])}</strong></div><div className="court-summary-row"><span>Court Fee:</span><strong>{courtRateGroups(court,date,selected[court],rateFor).map(group=><span key={group.rate}>{peso(group.rate)}/hour × {group.hours.length} hour{group.hours.length===1?'':'s'} ({slotRanges(group.hours)})</span>)}</strong></div><div className="court-summary-row court-summary-subtotal"><span>Total:</span><strong>{peso(courtRateGroups(court,date,selected[court],rateFor).reduce((sum,group)=>sum+group.subtotal,0))}</strong></div></div>)}
       <section className="paddle-rental-summary" aria-label="Optional paddle rental"><div className="paddle-rental-heading"><div><b><svg className="paddle-rental-icon" viewBox="0 0 32 32" fill="none" aria-hidden="true"><path d="M9 19c-4-3-5-8-2-12s8-5 12-2 5 8 2 12l-4 5-4-3-4 4-3-3 4-4" fill="#dcebbd" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round"/><path d="m10 21-5 6 3 2 5-7" fill="#71944a" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round"/><circle cx="25" cy="23" r="4" fill="#dcebbd" stroke="currentColor" strokeWidth="1.5"/><circle cx="24" cy="22" r=".8" fill="currentColor"/><circle cx="26.5" cy="24" r=".8" fill="currentColor"/></svg>Paddle rental <span>Optional</span></b><small>₱50 for the first hour, then ₱25 per additional hour</small></div><div className="paddle-quantity"><button type="button" aria-label="Remove one paddle" disabled={safePaddleCount<=0||busy} onClick={()=>setPaddleCount(Math.max(0,safePaddleCount-1))}>−</button><b>{safePaddleCount}</b><button type="button" aria-label="Add one paddle" disabled={safePaddleCount>=availablePaddles||busy||paddleAvailabilityLoading||paddleAvailabilityError} onClick={()=>setPaddleCount(Math.min(availablePaddles,safePaddleCount+1))}>+</button></div></div><div className="paddle-stock-meter"><strong>{paddleAvailabilityLoading?'…':availablePaddles}</strong><span>{availablePaddles===1?'paddle':'paddles'} available</span><small>{paddleAvailabilityLoading?'Checking live stock…':paddleAvailabilityError?'Live stock unavailable':`Live for selected ${rentalHours} hour${rentalHours===1?'':'s'}`}</small></div>{safePaddleCount>0&&<div className="paddle-rental-line"><span>{safePaddleCount} paddle{safePaddleCount===1?'':'s'} · {rentalHours} hour{rentalHours===1?'':'s'}</span><b>{peso(paddleFee)}</b></div>}</section>
       {voucher&&<div className="voucher-summary-discount"><span>Voucher discount · {voucher.code}</span><b>−{peso(voucher.discount)}</b></div>}
       {total>0&&<div className="summary-total"><span>Total fee</span><b>{peso(totalDue)}</b></div>}
       <div className="guest-contact-fields"><h4>Booking contact</h4><p>We will email your confirmation after the admin approves your bookings.</p><label className={bookingAttempted&&contactFieldErrors.name?'booking-field-invalid':''}>Full Name / Club Name<input autoComplete="name" placeholder="e.g. Juan Dela Cruz / Stag Club" value={contact.name} onChange={e=>setContact({...contact,name:e.target.value})} maxLength={120} aria-invalid={bookingAttempted&&Boolean(contactFieldErrors.name)} aria-describedby={bookingAttempted&&contactFieldErrors.name?'booking-name-error':undefined}/>{bookingAttempted&&contactFieldErrors.name&&<small className="booking-field-error" id="booking-name-error">{contactFieldErrors.name}</small>}</label><label className={bookingAttempted&&contactFieldErrors.email?'booking-field-invalid':''}>Email address<input type="email" autoComplete="email" placeholder="you@example.com" value={contact.email} onChange={e=>setContact({...contact,email:e.target.value})} maxLength={254} aria-invalid={bookingAttempted&&Boolean(contactFieldErrors.email)} aria-describedby={bookingAttempted&&contactFieldErrors.email?'booking-email-error':undefined}/>{bookingAttempted&&contactFieldErrors.email&&<small className="booking-field-error" id="booking-email-error">{contactFieldErrors.email}</small>}</label><label className={bookingAttempted&&contactFieldErrors.phone?'booking-field-invalid':''}>Phone number<input type="tel" autoComplete="tel" placeholder="09XX XXX XXXX" value={contact.phone} onChange={e=>setContact({...contact,phone:e.target.value})} maxLength={32} aria-invalid={bookingAttempted&&Boolean(contactFieldErrors.phone)} aria-describedby={bookingAttempted&&contactFieldErrors.phone?'booking-phone-error':undefined}/>{bookingAttempted&&contactFieldErrors.phone&&<small className="booking-field-error" id="booking-phone-error">{contactFieldErrors.phone}</small>}</label></div>
       {draftHold&&<BookingVoucherEntry draft={draftHold} value={voucher} onChange={setVoucher} onBusy={setVoucherBusy}/>}
       <label className={`booking-agreement${bookingAttempted&&contactFieldErrors.agreement?' booking-field-invalid':''}`}><input type="checkbox" checked={agreed} onChange={e=>setAgreed(e.target.checked)} aria-invalid={bookingAttempted&&Boolean(contactFieldErrors.agreement)} aria-describedby={bookingAttempted&&contactFieldErrors.agreement?'booking-agreement-error':undefined}/><span><b>I agree</b> that all booking payments are final and non-refundable, my payment details and receipt must be correct, and an invalid payment may release this reservation.</span>{bookingAttempted&&contactFieldErrors.agreement&&<small className="booking-field-error" id="booking-agreement-error">{contactFieldErrors.agreement}</small>}</label>
       {error&&<div className="alert alert-error" role="alert">{error}</div>}
       {releasingHold&&<div className="booking-release-warning" role="status"><span className="booking-release-spinner" aria-hidden="true"/> Releasing booking hold…</div>}
       <div className="booking-summary-actions"><button type="button" className="button booking-summary-cancel" onClick={()=>void cancelAndLeave()} disabled={busy||voucherBusy||releasingHold}><span className="booking-cancel-icon" aria-hidden="true"><X size={13} strokeWidth={2.5}/></span> Cancel</button><button type="button" className="button button-dark full-button" onClick={book} disabled={busy||voucherBusy||releasingHold}>{busy?'Submitting booking…':'Book now'} <ArrowRight size={16}/></button></div>
       <p className="summary-note"><ShieldCheck size={14}/> Your booking is sent to the admin for confirmation and the selected hours are reserved. Payment is optional. If paying online, send at least 50% within 5 hours; you can also pay in full or pay cash at the court.</p>
     </aside></div></div>,document.body)}
   </div>
   {selectedCourtCount>0&&<div className="booking-selection-snackbar"><div className="booking-selection-copy"><b>{selectedCourtCount} court{selectedCourtCount===1?'':'s'} selected</b><div>{[1,2].filter(court=>counts[court]>0).map(court=><span key={court}>{court===1?'Court 1':'Court 2'} · {peso(courtRateGroups(court,date,selected[court],rateFor).reduce((sum,group)=>sum+group.subtotal,0))} · {counts[court]} hour{counts[court]===1?'':'s'}</span>)}</div></div><div className="booking-selection-actions"><button type="button" className="button button-dark" onClick={()=>void openSummary()} disabled={busy}>{busy?'Reserving selected times…':'Continue booking'} <ArrowRight size={16}/></button><button type="button" className="booking-clear-selection" onClick={()=>setSelected({1:[],2:[]})}>Clear selection</button></div></div>}
 </main>

}
