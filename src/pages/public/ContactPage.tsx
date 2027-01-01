import { ArrowUpRight, Facebook, MapPin, Smartphone } from 'lucide-react'

export function ContactPage() {
  return <section className="landing-social-links" id="contact" aria-label="Contact Stag Base and find us"><h2>Need <em>help?</em></h2><a className="button button-dark" href="https://maps.app.goo.gl/FECaCqWTpP8kEeLb6" target="_blank" rel="noopener noreferrer"><MapPin size={16}/> Google Maps location <ArrowUpRight size={15}/></a><a className="button button-outline" href="https://www.facebook.com/profile.php?id=61591605945094" target="_blank" rel="noopener noreferrer"><Facebook size={16}/> Facebook profile <ArrowUpRight size={15}/></a><a className="button button-outline" href="tel:+639430994204"><Smartphone size={16}/> 09430994204</a></section>
}

