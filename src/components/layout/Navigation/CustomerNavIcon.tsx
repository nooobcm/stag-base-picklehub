import type { ReactNode } from 'react'

const drawings: Record<string, ReactNode> = {
  home: <><path d="M3 11 12 3l9 8M6 10v10h12V10"/><path d="M10 20v-6h4v6"/></>,
  courts: <><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M12 5v14M3 12h18M7 5v14m10-14v14"/></>,
  'how-it-works': <><circle cx="6" cy="6" r="2"/><circle cx="18" cy="18" r="2"/><path d="M8 6h7a4 4 0 0 1 0 8H9a4 4 0 0 0 0 4h7"/></>,
  'about-us': <><circle cx="12" cy="8" r="3"/><path d="M5 20v-2a7 7 0 0 1 14 0v2M3 9a3 3 0 0 1 2-3m16 3a3 3 0 0 0-2-3"/></>,
  contact: <><path d="M19 10c0 5-7 11-7 11S5 15 5 10a7 7 0 1 1 14 0Z"/><circle cx="12" cy="10" r="2.5"/></>,
  bookings: <><rect x="4" y="5" width="16" height="16" rx="3"/><path d="M8 3v4m8-4v4M4 10h16m-12 5 2 2 5-5"/></>,
  admin: <><rect x="3" y="3" width="8" height="8" rx="2"/><rect x="14" y="3" width="7" height="5" rx="2"/><rect x="3" y="14" width="8" height="7" rx="2"/><rect x="14" y="11" width="7" height="10" rx="2"/></>,
  'sign-out': <><path d="M11 4H5v16h6m4-12 4 4-4 4m-6-4h10"/></>,
}

export function CustomerNavIcon({ name }: { name: string }) {
  return <svg className="customer-nav-icon" viewBox="0 0 24 24" fill="none"
    stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"
    aria-hidden="true">{drawings[name]}</svg>
}
