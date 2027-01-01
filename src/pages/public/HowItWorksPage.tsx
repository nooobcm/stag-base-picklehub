import { ArrowRight, CalendarDays, CreditCard, Trophy } from 'lucide-react'
import { BookLink } from '../../features/bookings/BookingRules'

export function HowItWorksPage() {
  return <section id="how-it-works" className="how-section"><div className="how-title"><span className="eyebrow">NO FUSS. JUST FUN.</span><h2>Three steps to<br />your <em>next rally.</em></h2><p>Less planning. More playing. We’ll have the court ready.</p><BookLink className="button button-lime" to="/book">Let’s book it <ArrowRight size={16}/></BookLink></div><div className="steps"><Step n="01" icon={<CalendarDays/>} title="Choose your time" text="Pick a court, date, and start time that works for your crew."/><Step n="02" icon={<CreditCard/>} title="Payment is optional" text="Wait for admin confirmation. We will email GCash details so you can pay later."/><Step n="03" icon={<Trophy/>} title="Show up & play" text="Your booking is confirmed by admin. Pay by GCash later and enjoy your game."/></div></section>
}

export function Step({ n, icon, title, text }: { n: string; icon: React.ReactNode; title: string; text: string }) { return <article className="step"><div className="step-top"><span className="step-icon">{icon}</span><span>{n}</span></div><h3>{title}</h3><p>{text}</p></article> }

