import { ArrowRight, LockKeyhole } from 'lucide-react'
import { Link, useLocation } from 'react-router-dom'
import { ExpensesPage } from '../pages/admin/ExpensesPage'
import { type User, type AdminState } from "./types"
import { ViewerBookingsDashboard } from "../pages/admin/ViewerBookingsPage"
import { AdminReportsPage } from "../pages/admin/ReportsPage"
import { AdminDashboard } from "../pages/admin/AdminDashboardPage"

export function AuthGate({admin=false,next}:{admin?:boolean;next?:string}) { return <div className="auth-gate"><div className="auth-icon"><LockKeyhole/></div><h2>{admin?'Admin access required':'Log in to book a court'}</h2><p>{admin?'Sign in with an authorized administrator account.':'Create an account or sign in to see availability and manage your bookings.'}</p><Link className="button button-dark" to={`/login?next=${encodeURIComponent(next||(admin?'/admin':'/book'))}`}>Continue to log in <ArrowRight size={16}/></Link></div> }

export function AdminRoute({user,adminState,retryAdminCheck}:{user:User|null;adminState:AdminState;retryAdminCheck:()=>void}){
 const location=useLocation()
 if(!user)return <AuthGate admin next={`${location.pathname}${location.search}`}/>
 if(adminState.userId!==user.id||adminState.status==='checking')return <div className="loading-page"><div className="spinner"/>Verifying administrator access…</div>
 if(adminState.status==='error')return <main className="page-shell"><div className="alert alert-error" role="alert">Could not verify administrator access because of a connection problem. Your session is still active.<button type="button" className="button button-outline" onClick={retryAdminCheck}>Retry</button></div></main>
 if(adminState.status==='viewer')return <ViewerBookingsDashboard/>
 if(adminState.status!=='admin')return <AuthGate admin/>
 return location.pathname==='/admin/expenses'?<ExpensesPage userId={user.id}/>:location.pathname==='/admin/reports'?<AdminReportsPage/>:<AdminDashboard/>
}
