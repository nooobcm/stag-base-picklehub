import { hourLabel } from '../../lib/supabase'

export const compactHourLabel=(hour:number)=>`${hour%12||12}${hour<12?'AM':'PM'}`

export const slotRanges=(hours:number[])=>{const sorted=[...new Set(hours)].sort((a,b)=>a-b);const ranges:number[][]=[];for(const hour of sorted){const last=ranges.at(-1);if(last&&hour===last.at(-1)!+1)last.push(hour);else ranges.push([hour])}return ranges.map(range=>`${hourLabel(range[0])} – ${hourLabel(range.at(-1)!+1)}`).join(', ')}

export type CourtSelection={court_id:number;hours:number[];hourly_rate?:number;hourly_rates?:{hour:number;rate:number}[];subtotal?:number}

export const courtLabel=(court:number)=>court===1?'The Basic · Court 1':'The Pro · Court 2'

export const bookingSelections=(booking:{court_id:number;selected_hours?:number[]|null;start_hour:number;duration_hours:number;court_selections?:CourtSelection[]|null}):CourtSelection[]=>booking.court_selections?.length?booking.court_selections:[{court_id:booking.court_id,hours:booking.selected_hours?.length?booking.selected_hours:Array.from({length:booking.duration_hours},(_,i)=>booking.start_hour+i)}]

export const bookingTimeLabel=(booking:{court_id:number;selected_hours?:number[]|null;start_hour:number;duration_hours:number;court_selections?:CourtSelection[]|null})=>{const selections=bookingSelections(booking);return selections.map(selection=>selections.length>1?`${courtLabel(selection.court_id)}: ${slotRanges(selection.hours)}`:slotRanges(selection.hours)).join(' · ')}

export const bookingTimeOnlyLabel=(booking:{court_id:number;selected_hours?:number[]|null;start_hour:number;duration_hours:number;court_selections?:CourtSelection[]|null})=>[...new Set(bookingSelections(booking).map(selection=>slotRanges(selection.hours)))].join(' · ')

export const bookingCourtsLabel=(booking:{court_id:number;selected_hours?:number[]|null;start_hour:number;duration_hours:number;court_selections?:CourtSelection[]|null})=>bookingSelections(booking).map(selection=>courtLabel(selection.court_id)).join(' + ')

export const bookingCourtHours=(booking:{court_id:number;selected_hours?:number[]|null;start_hour:number;duration_hours:number;court_selections?:CourtSelection[]|null})=>bookingSelections(booking).reduce((sum,selection)=>sum+selection.hours.length,0)

export const bookingDateLabel=(date?:string)=>date?new Date(`${date}T12:00:00`).toLocaleDateString('en-PH',{weekday:'long',month:'long',day:'numeric',year:'numeric'}):'—'

export const bookingPlayTimeLabel=(booking:{court_id:number;selected_hours?:number[]|null;start_hour:number;duration_hours:number;court_selections?:CourtSelection[]|null})=>`${bookingTimeLabel(booking)} (${bookingCourtHours(booking)} hour${bookingCourtHours(booking)===1?'':'s'})`
