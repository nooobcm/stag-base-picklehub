

export const activeGuestHoldKey='stag-base-active-guest-hold'

export const activeBookingDraftKey='stag-base-active-booking-draft'

export function readActiveGuestHold():{id:string;token:string}|null{try{const saved=JSON.parse(localStorage.getItem(activeGuestHoldKey)||'null');return saved&&typeof saved.id==='string'&&typeof saved.token==='string'?saved:null}catch{return null}}

export function saveActiveGuestHold(id:string,token:string){try{localStorage.setItem(activeGuestHoldKey,JSON.stringify({id,token}))}catch{}}

export function clearActiveGuestHold(id:string){const saved=readActiveGuestHold();if(saved?.id===id)localStorage.removeItem(activeGuestHoldKey)}
