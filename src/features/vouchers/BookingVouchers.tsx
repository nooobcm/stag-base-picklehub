import { useEffect, useState, type FormEvent } from 'react'
import { Check, ChevronDown, Ticket, Trash2 } from 'lucide-react'
import { supabase, peso } from '../../lib/supabase'

export type AppliedVoucher = { code: string; discount: number }
export function AdminBookingVoucher({ booking, onRemoved }: {
  booking: { id: string; status: string; voucher_code?: string | null; voucher_discount?: number }
  onRemoved: () => void
}) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  if (!booking.voucher_code) return null
  async function remove() {
    if (!supabase || !window.confirm('Remove this voucher and restore the original court fee?')) return
    setBusy(true); setError('')
    const { error: issue } = await supabase.rpc('admin_remove_pending_booking_voucher', { p_booking_id: booking.id })
    setBusy(false)
    if (issue) { setError(issue.message); return }
    onRemoved()
  }
  return <div className="admin-booking-voucher">
    <div><b>Voucher · {booking.voucher_code}</b><span>Discount −{peso(Number(booking.voucher_discount || 0))}</span></div>
    {booking.status === 'pending' && <button type="button" className="button button-outline" disabled={busy}
      onClick={() => void remove()}>{busy ? 'Removing…' : 'Remove voucher'}</button>}
    {error && <p className="voucher-error" role="alert">{error}</p>}
  </div>
}
type Voucher = {
  id: string
  code: string
  discount_type: 'fixed' | 'percentage'
  discount_value: number
  expires_on: string | null
  usage_limit: number | null
  redemption_count: number
  enabled: boolean
}
const emptyForm = () => ({
  code: '', type: 'fixed' as Voucher['discount_type'], value: '',
  expires: '', limit: '', enabled: true,
})

export function BookingVoucherEntry({ draft, value, onChange, onBusy }: {
  draft: { id: string; access_token: string }
  value: AppliedVoucher | null
  onChange: (value: AppliedVoucher | null) => void
  onBusy: (busy: boolean) => void
}) {
  const [code, setCode] = useState(value?.code || '')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  useEffect(() => { if (value) setCode(value.code) }, [value])
  async function apply(remove = false) {
    if (!supabase || busy) return
    if (!remove && !code.trim()) { setError('Enter a voucher code.'); return }
    setBusy(true); onBusy(true); setError('')
    const { data, error: issue } = await supabase.rpc('apply_guest_booking_voucher', {
      p_booking_id: draft.id, p_token: draft.access_token, p_code: remove ? '' : code.trim(),
    })
    setBusy(false); onBusy(false)
    if (issue) { setError(issue.message); return }
    if (remove) { onChange(null); setCode(''); return }
    onChange({ code: data.code, discount: Number(data.discount) })
  }
  return <section className="voucher-entry" aria-label="Optional voucher">
    <div className="voucher-entry-heading"><Ticket size={17}/><b>Voucher code</b><small>Optional</small></div>
    <div className="voucher-entry-controls">
      <input aria-label="Voucher code" placeholder="Enter your voucher code" value={code}
        maxLength={40} disabled={busy || Boolean(value)}
        onChange={event => { setCode(event.target.value.toUpperCase()); setError('') }}
        onKeyDown={event => { if (event.key === 'Enter') { event.preventDefault(); void apply() } }}/>
      <button type="button" className="button button-outline" disabled={busy}
        onClick={() => void apply(Boolean(value))}>{busy ? 'Working…' : value ? 'Remove' : 'Apply'}</button>
    </div>
    {error && <p className="voucher-error" role="alert">{error}</p>}
    {value && <div className="voucher-applied" role="status" key={value.code}>
      <Check size={16}/><span>Voucher applied</span><b>−{peso(value.discount)}</b>
    </div>}
  </section>
}

export function AdminVoucherManager() {
  const [items, setItems] = useState<Voucher[]>([])
  const [form, setForm] = useState(emptyForm)
  const [editing, setEditing] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  async function load() {
    if (!supabase) return
    const { data, error: issue } = await supabase.rpc('admin_list_booking_vouchers')
    if (issue) setError(issue.message)
    else setItems((data || []) as Voucher[])
  }
  useEffect(() => { void load() }, [])
  async function save(event: FormEvent) {
    event.preventDefault()
    if (!supabase) return
    setError(''); setMessage(''); setBusy(true)
    const { error: issue } = await supabase.rpc('admin_save_booking_voucher', {
      p_id: editing, p_code: form.code.trim(), p_type: form.type, p_value: Number(form.value),
      p_expires_on: form.expires || null, p_limit: form.limit ? Number(form.limit) : null, p_enabled: form.enabled,
    })
    setBusy(false)
    if (issue) { setError(issue.message); return }
    setMessage(editing ? 'Voucher updated.' : 'Voucher created.')
    setEditing(null); setForm(emptyForm()); await load()
  }
  function edit(item: Voucher) {
    setEditing(item.id); setForm({ code: item.code, type: item.discount_type,
      value: String(item.discount_value), expires: item.expires_on || '',
      limit: item.usage_limit ? String(item.usage_limit) : '', enabled: item.enabled })
    setError(''); setMessage('')
  }
  async function toggle(item: Voucher) {
    if (!supabase) return
    setBusy(true); setError(''); setMessage('')
    const { error: issue } = await supabase.rpc('admin_save_booking_voucher', {
      p_id: item.id, p_code: item.code, p_type: item.discount_type, p_value: item.discount_value,
      p_expires_on: item.expires_on, p_limit: item.usage_limit, p_enabled: !item.enabled,
    })
    setBusy(false)
    if (issue) { setError(issue.message); return }
    setMessage(item.enabled ? 'Voucher disabled.' : 'Voucher enabled.'); await load()
  }
  async function remove(item: Voucher) {
    if (!supabase || !window.confirm(`Delete voucher ${item.code}? Existing booking history will be kept.`)) return
    setBusy(true); setError(''); setMessage('')
    const { error: issue } = await supabase.rpc('admin_delete_booking_voucher', { p_id: item.id })
    setBusy(false)
    if (issue) { setError(issue.message); return }
    if (editing === item.id) { setEditing(null); setForm(emptyForm()) }
    setMessage('Voucher deleted.'); await load()
  }
  return <div className="admin-tools admin-voucher-tools"><details>
    <summary><span><Ticket size={17}/> Vouchers</span><ChevronDown size={16}/></summary>
    <section className="admin-voucher-panel">
      <header className="voucher-panel-intro"><span className="eyebrow">VOUCHER CONTROL</span>
        <h2>Secret vouchers</h2><p>Create codes to share with customers. Discounts apply to court fees.</p>
      </header>
      <div className="voucher-settings-card"><header><h3>{editing ? 'Edit voucher' : 'Create voucher'}</h3>
        <p>Set the discount, expiration date and usage limit.</p></header>
      <form className="admin-voucher-form" onSubmit={save}>
        <label>Voucher code<input required minLength={4} maxLength={40} pattern="[A-Za-z0-9_-]{4,40}"
          value={form.code} onChange={e => setForm({ ...form, code: e.target.value.toUpperCase() })} placeholder="e.g. STAG10"/></label>
        <label>Discount type<select value={form.type} onChange={e => setForm({ ...form, type: e.target.value as Voucher['discount_type'] })}>
          <option value="fixed">Fixed amount (₱)</option><option value="percentage">Percentage (%)</option>
        </select></label>
        <label>Discount value<input type="number" min="1" max={form.type === 'percentage' ? 100 : undefined} step="1"
          required value={form.value} onChange={e => setForm({ ...form, value: e.target.value })}/></label>
        <label><span>Expiration date <small>Optional</small></span><input type="date" value={form.expires}
          onChange={e => setForm({ ...form, expires: e.target.value })}/></label>
        <label>Usage limit<select value={form.limit} onChange={e => setForm({ ...form, limit: e.target.value })}>
          <option value="">Unlimited</option>{[1, 3, 5, 10].map(n => <option key={n} value={n}>{n} use{n === 1 ? '' : 's'}</option>)}
        </select></label>
        <label className="voucher-enabled"><input type="checkbox" checked={form.enabled}
          onChange={e => setForm({ ...form, enabled: e.target.checked })}/> Enabled</label>
        <div className="voucher-form-actions"><button className="button button-dark" disabled={busy}>{editing ? 'Save voucher' : 'Create voucher'}</button>
          {editing && <button type="button" className="button button-outline" onClick={() => { setEditing(null); setForm(emptyForm()) }}>Cancel edit</button>}</div>
      </form>
      {error && <p className="voucher-error" role="alert">{error}</p>}
      {message && <p className="voucher-message" role="status">{message}</p>}
      </div>
      <div className="voucher-list-heading"><h3>Saved vouchers</h3><span>{items.length} voucher{items.length === 1 ? '' : 's'}</span></div>
      <div className="admin-voucher-list">{items.length === 0 ? <p>No vouchers created yet.</p> : items.map(item =>
        <article key={item.id} className="admin-voucher-card">
          <div><b>{item.code}</b><small>{item.discount_type === 'fixed' ? peso(item.discount_value) : item.discount_value + '%'} discount · {item.expires_on ? 'Expires ' + item.expires_on : 'No expiration'}</small>
            <span>{item.usage_limit ? `${item.redemption_count} / ${item.usage_limit} redeemed` : `${item.redemption_count} redeemed · Unlimited`} · {item.enabled ? 'Enabled' : 'Disabled'}</span></div>
          <div className="voucher-card-actions"><button type="button" className="button button-outline" disabled={busy} onClick={() => edit(item)}>Edit</button>
            <button type="button" className="button button-outline" disabled={busy} onClick={() => void toggle(item)}>{item.enabled ? 'Disable' : 'Enable'}</button>
            <button type="button" className="voucher-delete" disabled={busy} aria-label={`Delete ${item.code}`} onClick={() => void remove(item)}><Trash2 size={15}/></button></div>
        </article>)}</div>
    </section>
  </details></div>
}
