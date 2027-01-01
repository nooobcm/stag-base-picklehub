import { Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import { useEffect, useRef, useState } from 'react'
import { supabase } from '../lib/supabase'
import { ArrowRight, LockKeyhole } from 'lucide-react'
import AnimatedBackground from '../components/layout/AnimatedBackground'
import { type User, type AdminState } from "./types"
import { type CourtRates, type SpecialCourtRate, CourtPricingContext, resolveCourtRate } from "../features/courts/courtPricing"
import { readActiveGuestHold, clearActiveGuestHold } from "../features/bookings/bookingDraft"
import { BookingRulesContext, BookingRulesDialog } from "../features/bookings/BookingRules"
import { Header } from "../components/layout/Header/Header"
import { ActivePromoNotice } from "../features/courts/ActivePromoNotice"
import { HomePage } from "../pages/public/HomePage"
import { AuthPage } from "../pages/auth/AuthPage"
import { BookingPage } from "../pages/public/BookingPage"
import { BookingGroupDetailsPage, BookingDetailsPage } from "../pages/customer/BookingDetailsPage"
import { Dashboard } from "../pages/customer/DashboardPage"
import { AuthGate, AdminRoute } from "./RouteGuards"
import { Footer } from "../components/layout/Footer"

export default function App() {
  const navigate=useNavigate()
  const location=useLocation()
  const isAdminRoute=location.pathname.startsWith('/admin')
  const isCustomerPage=!isAdminRoute&&!['/login','/register','/reset-password'].includes(location.pathname)
  const [user, setUser] = useState<User | null>(null)
  const [adminState,setAdminState]=useState<AdminState>({userId:null,status:'none'})
  const [authReady,setAuthReady]=useState(!supabase)
  const authEventVersion=useRef(0)
  const [authRetry,setAuthRetry]=useState(0)
  const [authRestoreError,setAuthRestoreError]=useState('')
  const [adminRetry,setAdminRetry]=useState(0)
  const [signOutError,setSignOutError]=useState('')
  const [courtRates,setCourtRates]=useState<CourtRates>({1:250,2:350})
  const [specialCourtRates,setSpecialCourtRates]=useState<SpecialCourtRate[]>([])
  const isCustomerEntry=!isAdminRoute&&!['/login','/register','/reset-password'].includes(location.pathname)
  const [bookingRulesPath,setBookingRulesPath]=useState<string|null>(()=>isCustomerEntry?(location.pathname==='/'?'/book':location.pathname):null)
  const [entryRulesRequired,setEntryRulesRequired]=useState(isCustomerEntry)
  const openBookingRules=(path:string)=>{setEntryRulesRequired(false);setBookingRulesPath(path)}
  useEffect(()=>{document.documentElement.classList.toggle('customer-side-active',isCustomerPage);return()=>document.documentElement.classList.remove('customer-side-active')},[isCustomerPage])
  useEffect(()=>{
    if(!supabase||bookingRulesPath||!['/','/book'].includes(location.pathname))return
    const activeHold=readActiveGuestHold()
    if(!activeHold)return
    let active=true
    void supabase.rpc('get_guest_booking',{p_booking_id:activeHold.id,p_token:activeHold.token}).then(({data,error})=>{
      if(!active)return
      if(!error&&data?.status==='held'&&new Date(data.hold_expires_at).getTime()>Date.now()){
        sessionStorage.setItem(`guest_booking_token:${activeHold.id}`,activeHold.token)
        navigate(`/booking/${activeHold.id}#access_token=${encodeURIComponent(activeHold.token)}`,{replace:true})
      }else clearActiveGuestHold(activeHold.id)
    })
    return()=>{active=false}
  },[location.pathname,navigate,bookingRulesPath])
  const configured = Boolean(supabase)
  async function refreshCourtRates(){if(!supabase)return;const [{data:courts},{data:schedules}]=await Promise.all([supabase.from('courts').select('id,hourly_rate').in('id',[1,2]),supabase.from('special_court_rates').select('id,court_id,start_date,end_date,start_hour,end_hour,hourly_rate,enabled')]);if(courts){const values={1:250,2:350};for(const court of courts)values[court.id as 1|2]=Number(court.hourly_rate)||values[court.id as 1|2];setCourtRates(values)}if(schedules)setSpecialCourtRates(schedules as SpecialCourtRate[])}
  useEffect(()=>{void refreshCourtRates()},[])
  useEffect(()=>{
    if(!supabase)return
    let active=true
    const sync=()=>{if(active&&document.visibilityState==='visible')void refreshCourtRates()}
    const channel=supabase.channel('special-court-rate-refresh').on('postgres_changes',{event:'*',schema:'public',table:'special_court_rates'},sync).subscribe()
    const fallback=window.setInterval(sync,30000)
    window.addEventListener('focus',sync)
    document.addEventListener('visibilitychange',sync)
    return()=>{active=false;window.clearInterval(fallback);window.removeEventListener('focus',sync);document.removeEventListener('visibilitychange',sync);void supabase?.removeChannel(channel)}
  },[])
  useEffect(()=>{
    const preventMobileDrag=(event:DragEvent)=>{if(window.matchMedia('(max-width: 768px)').matches)event.preventDefault()}
    document.addEventListener('dragstart',preventMobileDrag)
    return()=>document.removeEventListener('dragstart',preventMobileDrag)
  },[])
  useEffect(() => {
    if (!supabase) { setAuthReady(true); return }
    let active=true
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      authEventVersion.current+=1
      if(!active)return
      setUser(session?.user as User ?? null)
      setAuthReady(true)
      setSignOutError('')
    })
    const initialVersion=authEventVersion.current
    void supabase.auth.getSession().then(({data,error})=>{
      if(!active)return
      // A newer auth event wins over this initial snapshot. A transient read
      // error must not clear a session already restored by Supabase.
      if(authEventVersion.current===initialVersion){
        if(error)setAuthRestoreError('We could not restore the saved session because of a connection problem. Your session has not been cleared. Please retry.')
        else{setAuthRestoreError('');setUser(data.session?.user as User ?? null)}
      }
      setAuthReady(true)
    }).catch(()=>{if(active){if(authEventVersion.current===initialVersion)setAuthRestoreError('We could not restore the saved session because of a connection problem. Your session has not been cleared. Please retry.');setAuthReady(true)}})
    return()=>{active=false;subscription.unsubscribe()}
  }, [authRetry])
  useEffect(() => {
    if (!user || !supabase) { setAdminState({userId:null,status:'none'}); return }
    const userId=user.id
    let active=true
    setAdminState(current=>current.userId===userId&&(current.status==='admin'||current.status==='viewer')?current:{userId,status:'checking'})
    void supabase.from('profiles').select('is_admin,is_booking_viewer').eq('id',userId).maybeSingle().then(({data,error})=>{
      if(!active)return
      setAdminState({userId,status:error?'error':data?.is_admin?'admin':data?.is_booking_viewer?'viewer':'denied'})
    },()=>{if(active)setAdminState({userId,status:'error'})})
    return()=>{active=false}
  }, [user?.id,adminRetry])
  const admin=adminState.userId===user?.id&&adminState.status==='admin'
  const bookingViewer=adminState.userId===user?.id&&adminState.status==='viewer'
  const staffAccess=admin||bookingViewer
  useEffect(()=>{if(location.pathname==='/'&&!staffAccess){setEntryRulesRequired(true);setBookingRulesPath('/book')}},[location.pathname,staffAccess])
  useEffect(()=>{if(staffAccess){setBookingRulesPath(null);setEntryRulesRequired(false)}},[staffAccess])
  const retryAdminCheck=()=>setAdminRetry(value=>value+1)
  const signOut = async () => {
    if(!supabase)return
    const {error}=await supabase.auth.signOut()
    if(error){
      const {data}=await supabase.auth.getSession()
      if(data.session){setSignOutError('Could not complete sign out because the connection failed. Your session remains active; retry when your connection is restored.');return}
    }
    setSignOutError('')
    setUser(null)
    setAdminState({userId:null,status:'none'})
    navigate('/',{replace:true})
  }
  if (!authReady) return <div className="loading-page"><div className="spinner" />Restoring your session…</div>
  if(authRestoreError&&!user)return <main className="auth-page"><div className="auth-card"><div className="auth-icon"><LockKeyhole/></div><span className="eyebrow">SESSION RESTORE</span><h1>Connection issue.</h1><p>{authRestoreError}</p><button type="button" className="button button-dark full-button" onClick={()=>{setAuthReady(false);setAuthRetry(value=>value+1)}}>Retry session restore <ArrowRight size={16}/></button></div></main>
  return <CourtPricingContext.Provider value={{rates:courtRates,specialRates:specialCourtRates,rateFor:(court,date,hour)=>resolveCourtRate(court,date,hour,courtRates,specialCourtRates),refresh:refreshCourtRates}}><BookingRulesContext.Provider value={openBookingRules}>
    {isCustomerPage&&<AnimatedBackground />}
    <Header user={user} admin={admin} viewer={bookingViewer} signOut={signOut} adminView={isAdminRoute} />
    {isCustomerPage&&<ActivePromoNotice />}
    {signOutError&&<div className="auth-session-alert" role="alert">{signOutError}<button type="button" onClick={()=>void signOut()}>Retry sign out</button></div>}
    {!configured && <div className="setup-banner"><span>Demo preview</span> Connect Supabase to enable sign in, live availability and bookings. <a href="#setup">See setup</a></div>}
    {staffAccess&&!isAdminRoute?<Navigate to="/admin" replace/>:<Routes>
      <Route path="/" element={<Navigate to="/book" replace />} />
      <Route path="/home" element={<HomePage />} />
      <Route path="/courts" element={<Navigate to="/home#courts" replace />} />
      <Route path="/login" element={<AuthPage mode="login" user={user} authReady={authReady} adminState={adminState} retryAdminCheck={retryAdminCheck} />} />
      <Route path="/register" element={<AuthPage mode="register" />} />
      <Route path="/reset-password" element={<AuthPage mode="reset" />} />
      <Route path="/book" element={<BookingPage />} />
      <Route path="/booking/group/:groupId" element={<BookingGroupDetailsPage />} />
      <Route path="/booking/:id" element={<BookingDetailsPage user={user} />} />
      <Route path="/dashboard" element={user ? <Dashboard user={user} /> : <AuthGate />} />
      <Route path="/admin" element={<AdminRoute user={user} adminState={adminState} retryAdminCheck={retryAdminCheck} />} />
      <Route path="/admin/*" element={<AdminRoute user={user} adminState={adminState} retryAdminCheck={retryAdminCheck} />} />
      <Route path="*" element={<Navigate to="/book" replace />} />
    </Routes>}
    {!isAdminRoute&&<Footer />}
    {bookingRulesPath&&!staffAccess&&<BookingRulesDialog required={entryRulesRequired} onClose={()=>setBookingRulesPath(null)} onContinue={()=>{const path=bookingRulesPath;setBookingRulesPath(null);setEntryRulesRequired(false);if(location.pathname!==path)navigate(path,{replace:entryRulesRequired})}}/>}
  </BookingRulesContext.Provider></CourtPricingContext.Provider>
}
