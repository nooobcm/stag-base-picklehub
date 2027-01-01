import { ArrowUpRight, BarChart3, Clock3, LayoutDashboard, LogOut, ReceiptText } from 'lucide-react'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom'
import { CustomerNavIcon } from '../Navigation/CustomerNavIcon'
import { BookLink } from "../../../features/bookings/BookingRules"
import { type User } from "../../../app/types"
import { smoothScrollToSection, landingScrollFrame, cancelLandingScroll } from "../Navigation/landingScroll"

export function NavbarBookLink(){return <span className="nav-book-actions"><BookLink className="button button-dark nav-cta" to="/book">Book a court <ArrowUpRight size={16}/></BookLink></span>}

export function locationFromHash(){const id=window.location.hash.slice(1);return window.location.pathname==='/home'?(['home','courts','how-it-works','about-us','contact'].includes(id)?id:'home'):''}

export function Header({ user, admin, viewer=false, signOut, adminView=false }: { user: User | null; admin: boolean; viewer?:boolean; signOut: () => void; adminView?: boolean }) {
  const [activeSection,setActiveSection]=useState(()=>locationFromHash())
  const [adminTabIndicator,setAdminTabIndicator]=useState<{x:number;y:number;width:number;height:number}|null>(null)
  const sectionNavRef=useRef<HTMLElement>(null)
  const requestedSection=useRef<string|null>(null)
  const navigate=useNavigate()
  const [clockNow,setClockNow]=useState(()=>new Date())
  const location=useLocation()
  const homeHref=location.pathname==='/home'?'#home':'/home#home'
  const courtsHref=location.pathname==='/home'?'#courts':'/home#courts'
  const howItWorksHref=location.pathname==='/home'?'#how-it-works':'/home#how-it-works'
  const aboutHref=location.pathname==='/home'?'#about-us':'/home#about-us'
  const contactHref=location.pathname==='/home'?'#contact':'/home#contact'
  const compactAdminHeader=adminView&&user&&(admin||viewer)
  useLayoutEffect(()=>{
    const nav=sectionNavRef.current
    if((adminView&&!compactAdminHeader)||!nav){setAdminTabIndicator(null);return}
    const measure=()=>{
      const active=nav.querySelector<HTMLElement>('a[aria-current="page"],a[aria-current="location"]')
      if(!active){setAdminTabIndicator(null);return}
      // Convert rendered bounds back to the navigation's CSS pixels, including zoom.
      const navRect=nav.getBoundingClientRect()
      const tabRect=active.getBoundingClientRect()
      const scaleX=navRect.width/nav.offsetWidth||1
      const scaleY=navRect.height/nav.offsetHeight||1
      const round=(value:number)=>Math.round(value*100)/100
      const next={
        x:round((tabRect.left-navRect.left)/scaleX-nav.clientLeft+nav.scrollLeft),
        y:round((tabRect.top-navRect.top)/scaleY-nav.clientTop+nav.scrollTop),
        width:round(tabRect.width/scaleX),
        height:round(tabRect.height/scaleY)
      }
      setAdminTabIndicator(previous=>previous&&previous.x===next.x&&previous.y===next.y&&previous.width===next.width&&previous.height===next.height?previous:next)
    }
    let mounted=true
    measure()
    const observer=new ResizeObserver(measure)
    observer.observe(nav)
    nav.querySelectorAll('a').forEach(link=>observer.observe(link))
    void document.fonts.ready.then(()=>{if(mounted)measure()})
    window.addEventListener('resize',measure)
    return()=>{mounted=false;observer.disconnect();window.removeEventListener('resize',measure)}
  },[compactAdminHeader,adminView,location.pathname,activeSection,user])
  const sectionLinks=[['home','Home',homeHref],['courts','The courts',courtsHref],['how-it-works','How it works',howItWorksHref],['about-us','About us',aboutHref],['contact','Contact',contactHref]]
  useEffect(()=>{
    if(location.pathname!=='/home'){
      requestedSection.current=null
      setActiveSection('')
      return
    }
    const ids=['home','courts','how-it-works','about-us','contact']
    const hash=window.location.hash.slice(1)
    const target=ids.includes(hash)?hash:'home'
    requestedSection.current=target
    setActiveSection(target)
    const frame=window.requestAnimationFrame(()=>smoothScrollToSection(target))
    let scrollFrame=0
    const update=()=>{
      scrollFrame=0
      if(requestedSection.current||landingScrollFrame)return
      const headerHeight=document.querySelector('.header')?.getBoundingClientRect().height||0
      const boundary=headerHeight+14
      let current='home'
      for(const id of ids){
        const section=document.getElementById(id)
        if(section&&section.getBoundingClientRect().top<=boundary)current=id
      }
      if(window.scrollY+window.innerHeight>=document.documentElement.scrollHeight-3)current='contact'
      setActiveSection(previous=>previous===current?previous:current)
    }
    const onScroll=()=>{if(!scrollFrame)scrollFrame=window.requestAnimationFrame(update)}
    const interrupt=()=>{
      if(!requestedSection.current&&!landingScrollFrame)return
      requestedSection.current=null
      cancelLandingScroll()
      onScroll()
    }
    const onKey=(event:KeyboardEvent)=>{
      if(['ArrowDown','ArrowUp','PageDown','PageUp','Home','End',' '].includes(event.key))interrupt()
    }
    const onPointer=(event:Event)=>{
      if(!(event.target instanceof Element)||!event.target.closest('.header-customer'))interrupt()
    }
    window.addEventListener('scroll',onScroll,{passive:true})
    window.addEventListener('wheel',interrupt,{passive:true})
    window.addEventListener('touchstart',onPointer,{passive:true})
    window.addEventListener('pointerdown',onPointer,{passive:true})
    window.addEventListener('keydown',onKey)
    window.addEventListener('resize',onScroll)
    return()=>{
      window.cancelAnimationFrame(frame)
      if(scrollFrame)window.cancelAnimationFrame(scrollFrame)
      cancelLandingScroll()
      window.removeEventListener('scroll',onScroll)
      window.removeEventListener('wheel',interrupt)
      window.removeEventListener('touchstart',onPointer)
      window.removeEventListener('pointerdown',onPointer)
      window.removeEventListener('keydown',onKey)
      window.removeEventListener('resize',onScroll)
    }
  },[location.pathname,location.hash])
  useEffect(()=>{if(!compactAdminHeader)return;const timer=window.setInterval(()=>setClockNow(new Date()),1000);return()=>window.clearInterval(timer)},[compactAdminHeader])
  return <header className={`header${adminView?' header-admin':' header-customer'}`}>{adminView?<div className="brand admin-brand-mark"><span className="brand-mark"><img src="/stag-base-logo.png" alt="Stag Base logo" /></span><span>Stag Base<span className="brand-dot">.</span><small>PICKLE HUB</small></span></div>:<Link to="/" className="brand"><span className="brand-mark"><img src="/stag-base-logo.png" alt="Stag Base logo" /></span><span>Stag Base<span className="brand-dot">.</span><small>PICKLE HUB</small></span></Link>}
    {compactAdminHeader&&<div className="admin-current-datetime" aria-label="Current date and time"><span className="admin-date-long">{clockNow.toLocaleDateString('en-PH',{timeZone:'Asia/Manila',weekday:'long',month:'long',day:'numeric',year:'numeric'})}</span><span className="admin-date-short">{clockNow.toLocaleDateString('en-PH',{timeZone:'Asia/Manila',month:'short',day:'numeric',year:'numeric'})}</span><b><Clock3 size={13}/>{clockNow.toLocaleTimeString('en-PH',{timeZone:'Asia/Manila',hour:'numeric',minute:'2-digit',second:'2-digit'})}</b></div>}
    {(!adminView||compactAdminHeader)&&<nav ref={sectionNavRef} className={`nav${!compactAdminHeader&&(!user||!admin)?' nav-with-sections':''}`}>{compactAdminHeader?<>{admin?<><NavLink to="/admin" end title="Admin" aria-label="Admin"><LayoutDashboard size={15}/> Admin</NavLink><NavLink to="/admin/reports" title="Reports" aria-label="Reports"><BarChart3 size={15}/> Reports</NavLink><NavLink to="/admin/expenses" title="Expenses" aria-label="Expenses"><ReceiptText size={15}/> Expenses</NavLink></>:<NavLink to="/admin" title="Daily bookings" aria-label="Daily bookings"><LayoutDashboard size={15}/> Daily bookings</NavLink>}<button className="nav-login" title="Sign out" aria-label="Sign out" onClick={signOut}><LogOut size={15}/> Sign out</button></>:<>{(!user||!admin)&&sectionLinks.map(([id,label,href])=><a key={id} href={href} data-nav-section={id} aria-current={activeSection===id?'location':undefined} onClick={event=>{if(event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;event.preventDefault();requestedSection.current=id;setActiveSection(id);if(location.pathname==='/home'&&location.hash==='#'+id){smoothScrollToSection(id)}else navigate('/home#'+id)}}><CustomerNavIcon name={id}/><span className="nav-section-label">{label}</span></a>)}{user ? <>{!admin&&!viewer&&<NavLink to="/dashboard"><CustomerNavIcon name="bookings"/><span>My bookings</span></NavLink>}{admin && <NavLink to="/admin"><CustomerNavIcon name="admin"/><span>Admin</span></NavLink>}<button className="nav-login" onClick={signOut}><CustomerNavIcon name="sign-out"/><span>Sign out</span></button></> : null}</>}{adminTabIndicator&&<span className="admin-tab-glass" aria-hidden="true" style={{width:adminTabIndicator.width,height:adminTabIndicator.height,transform:"translate3d("+adminTabIndicator.x+"px,"+adminTabIndicator.y+"px,0)"}}/>}</nav>}
    {!adminView&&(!user||(!admin&&!viewer))&&<NavbarBookLink/>}
  </header>
}
