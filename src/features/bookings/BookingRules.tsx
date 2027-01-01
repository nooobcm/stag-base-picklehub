import { createContext, useContext, useEffect } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { ArrowRight, X } from 'lucide-react'

export const BookingRulesContext=createContext<(path:string)=>void>(()=>{})

export function BookLink({to,className,children,ariaLabel}:{to:string;className?:string;children:React.ReactNode;ariaLabel?:string}){const showRules=useContext(BookingRulesContext);const location=useLocation();return <Link to={to} className={className} aria-current={location.pathname===to?"page":undefined} aria-label={ariaLabel} onClick={event=>{event.preventDefault();showRules(to)}}>{children}</Link>}

export const bookingRules=[
 'Courts are for pickleball. Other sports, recreational activities, and entertainment must be coordinated with and approved by management in advance.',
 'Keep wheels off the courts. Rollerblades, roller skates, skateboards, scooters, bicycles, and similar equipment are prohibited to protect the court surface and property.',
 'Wear proper court shoes. Non-marking athletic shoes are required. Heels, cleats, and footwear that may damage the floor are not allowed.',
 'Handle equipment with care. Use proper pickleball equipment and avoid dragging furniture, bags, or heavy objects across the court.',
 'Keep refreshments outside the playing area. Food and drinks must stay off the court. Keep water bottles securely closed and outside court boundaries.',
 'Start and finish on time. Please follow your reserved schedule and vacate the court promptly so the next group can enjoy their booking.',
 'Follow the player limit. Each one-hour reservation allows a maximum of six (6) players. Player allowances may be accumulated for multiple-hour bookings—for example, up to 12 players for two hours or 18 players for three hours.',
 'Arrange open play with management. Open play events require coordination and approval in advance. Rates will be adjusted accordingly.',
 'Keep play safe and respectful. Be considerate of others. Disruptive behavior, excessive noise, and unsafe play are not allowed. Children must be supervised at all times.',
 'Clean up before you leave. Place trash in the bins and take all personal belongings with you.',
 'Care for our facilities. Do not climb, hang on, or misuse nets, fences, fixtures, or furniture. Please report any damage to staff immediately.',
 'Be responsible for damage. Players will be charged for damage to the court, equipment, or property caused by misuse, negligence, or violation of court rules.',
 'Cooperate with our staff. Please follow staff instructions. Misuse of the facilities or violation of these rules may result in removal from the court.',
 'Wait for a break in play. Do not enter or cross a court during a rally. Alert players before retrieving a stray ball.',
 'Speak up about hazards or injuries. Notify staff immediately of spills, wet spots, loose equipment, or injuries. Pause play until the area is safe.',
]

export function BookingRulesDialog({onClose,onContinue,required=false}:{onClose:()=>void;onContinue:()=>void;required?:boolean}){useEffect(()=>{const handleKeyDown=(event:KeyboardEvent)=>{if(!required&&event.key==='Escape')onClose()};window.addEventListener('keydown',handleKeyDown);return()=>window.removeEventListener('keydown',handleKeyDown)},[onClose,required]);return <div className="booking-rules-backdrop" onMouseDown={event=>{if(!required&&event.target===event.currentTarget)onClose()}}><section className="booking-rules-dialog" role="dialog" aria-modal="true" aria-labelledby="booking-rules-title"><header className="booking-rules-heading"><span className="eyebrow">STAG BASE PICKLE HUB</span>{!required&&<button className="booking-rules-close" type="button" aria-label="Close rules" onClick={onClose}><X size={19}/></button>}<h2 id="booking-rules-title">PICKLEBALL COURT RULES</h2><p>Help us keep the courts safe, clean, and enjoyable for everyone. Please observe these rules:</p></header><div className="booking-rules-content"><ol>{bookingRules.map((rule,index)=><li key={rule}><span className="booking-rules-number">{index+1}.</span><span>{rule}</span></li>)}</ol><p className="booking-rules-thanks">Thank you for doing your part. Enjoy your game!</p></div><footer className="booking-rules-footer"><button type="button" className="button button-dark full-button" onClick={onContinue}>Agree &amp; Continue <ArrowRight size={16}/></button></footer></section></div>}
