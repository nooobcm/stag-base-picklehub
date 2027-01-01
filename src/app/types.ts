

export type User = { id: string; email?: string; user_metadata?: { full_name?: string } }

export type AdminState = { userId: string | null; status: 'none' | 'checking' | 'admin' | 'viewer' | 'denied' | 'error' }
