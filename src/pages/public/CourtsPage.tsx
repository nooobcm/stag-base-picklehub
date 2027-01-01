import { ArrowUpRight } from 'lucide-react'
import { useCourtPricing } from '../../features/courts/courtPricing'
import { BookLink } from '../../features/bookings/BookingRules'

export function CourtsPage() {
  return <section className="section courts-section" id="courts"><div className="section-heading"><div><span className="eyebrow">YOUR NEXT FAVORITE PLACE</span><h2>Pick your court.<br /><em>Bring your people.</em></h2></div><p>Two courts, one good time. Book by the hour and show up ready to play.</p></div><div className="court-cards"><CourtCard number="01" name="The Basic" kind="Court 1" color="court-green" floor="Rubberized"/><CourtCard number="02" name="The Pro" kind="Court 2" color="court-yellow" floor="Silica"/></div></section>
}

export function CourtCard({ number, name, kind, color, floor }: { number: string; name: string; kind: string; color: string; floor: string }) {
  const {rates}=useCourtPricing()
  const rate=rates[number==='01'?1:2]
  return <article className="court-card"><div className={`court-illustration ${color}`}><img className="court-photo" src={number === '01' ? '/court-1.jpg' : '/court-2.jpg'} alt={`${kind} pickleball court`} /><span className="court-photo-shade" aria-hidden="true"/><span className="court-number-large">{number}</span><span className="court-pill"><span className="live-dot"/> READY TO PLAY</span></div><div className="court-card-copy"><div><small>{kind}</small><h3>{name}</h3><small>{floor} floor</small></div><span className="court-rate">₱{rate} <small>/ hr</small></span></div><div className="court-card-bottom"><span>Daily · 6 AM – 11 PM</span><BookLink to={`/book?court=${number === '01' ? 1 : 2}`} ariaLabel={`Book ${kind}`}><ArrowUpRight size={18}/></BookLink></div></article>
}

