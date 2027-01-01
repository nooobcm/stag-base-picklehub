import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { Activity, Banknote, Building2, CalendarDays, Car, Check, CircleDollarSign, ClipboardList, Coins, Download, Droplets, FileText, Hammer, Lightbulb, Megaphone, Monitor, Package, Pencil, Plus, Shield, ShoppingBag, Trash2, Users, Wrench, X } from 'lucide-react'
import { supabase, peso } from '../../lib/supabase'
import { emptyExpenseFilters, expenseAverage, expenseCsv, expenseTotal, filterExpenses, validExpenseDate, type Expense, type ExpenseCategory, type ExpenseFilters } from '../../features/expenses/expenseMath'
import { expenseReceiptLink, removeExpenseReceipt, uploadExpenseReceipt, validateExpenseReceipt } from '../../features/expenses/expenseReceipts'
import { expenseReceiptAccept } from '../../features/expenses/expenseReceiptValidation'
import '../../features/expenses/expenses.css'

const methods=['Cash','GCash','Bank Transfer','Other']
const icons=[Lightbulb,Wrench,Hammer,Package,Droplets,Building2,Users,ClipboardList,Megaphone,Monitor,FileText,Car,Shield,Coins,ShoppingBag]
const today=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Manila',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date()).reduce((v,p)=>({...v,[p.type]:p.value}),{} as Record<string,string>)
const dateToday=()=>{const d=today();return `${d.year}-${d.month}-${d.day}`}
const prettyDate=(date:string)=>new Date(date.slice(0,10)+'T12:00:00Z').toLocaleDateString('en-PH',{timeZone:'UTC',month:'short',day:'numeric',year:'numeric'})
const errorText=(error:unknown)=>error&&typeof error==='object'&&'message' in error?String(error.message):'Something went wrong. Please try again.'
const categoryIcon=(category:ExpenseCategory|undefined,categories:ExpenseCategory[])=>{const Icon=category?.is_default?icons[categories.filter(c=>c.is_default).findIndex(c=>c.id===category.id)]||CircleDollarSign:CircleDollarSign;return <Icon size={17}/>}
const blankForm=()=>({title:'',amount:'',category_id:'',expense_date:dateToday(),payment_method:'',description:''})
type ExpenseForm=ReturnType<typeof blankForm>

function Modal({title,onClose,children}:{title:string;onClose:()=>void;children:ReactNode}){
 const ref=useRef<HTMLDialogElement>(null)
 useEffect(()=>{const dialog=ref.current;dialog?.showModal();return()=>dialog?.close()},[])
 return <dialog ref={ref} className="expense-dialog" aria-label={title} onCancel={event=>{event.preventDefault();onClose()}}><div className="expense-dialog-head"><h2>{title}</h2><button type="button" className="expense-icon-button" aria-label="Close dialog" onClick={onClose}><X size={19}/></button></div><div className="expense-dialog-content">{children}</div></dialog>
}

export function ExpensesPage({userId}:{userId:string}){
 const [rows,setRows]=useState<Expense[]>([])
 const [categories,setCategories]=useState<ExpenseCategory[]>([])
 const [filters,setFilters]=useState<ExpenseFilters>(emptyExpenseFilters)
 const [loading,setLoading]=useState(true),[busy,setBusy]=useState(false)
 const [error,setError]=useState(''),[message,setMessage]=useState('')
 const [modal,setModal]=useState<'add'|'edit'|'view'|'delete'|'categories'|null>(null)
 const [categoryReturn,setCategoryReturn]=useState<'add'|'edit'|null>(null)
 const [selected,setSelected]=useState<Expense|null>(null)
 const [form,setForm]=useState<ExpenseForm>(blankForm)
 const [categoryForm,setCategoryForm]=useState({id:'',name:'',description:''})
 const [formError,setFormError]=useState('')
 const [receiptFile,setReceiptFile]=useState<File|null>(null)
 const [removeReceipt,setRemoveReceipt]=useState(false)
 const [receiptLink,setReceiptLink]=useState('')
 const [receiptBusy,setReceiptBusy]=useState(false)
 const [year,setYear]=useState(dateToday().slice(0,4))
 const load=useCallback(async()=>{
  if(!supabase){setError('Supabase is not configured.');setLoading(false);return}
  setLoading(true);setError('')
  try{
   const catResult=await supabase.from('expense_categories').select('id,name,description,is_default').order('sort_order').order('name')
   if(catResult.error)throw catResult.error
   const all:Expense[]=[]
   for(let offset=0;;offset+=1000){
    const result=await supabase.from('expenses').select('*').order('id').range(offset,offset+999)
    if(result.error)throw result.error
    const page=(result.data||[]) as Expense[];all.push(...page);if(page.length<1000)break
   }
   setCategories(catResult.data as ExpenseCategory[]);setRows(all)
  }catch(e){setError(errorText(e))}finally{setLoading(false)}
 },[])
 useEffect(()=>{void load()},[load])
 const filtered=useMemo(()=>filterExpenses(rows,filters),[rows,filters])
 const names=useMemo(()=>new Map(categories.map(c=>[c.id,c])),[categories])
 const current=dateToday()
 const monthTotal=expenseTotal(rows.filter(r=>r.expense_date.startsWith(current.slice(0,7))))
 const yearTotal=expenseTotal(rows.filter(r=>r.expense_date.startsWith(current.slice(0,4))))
 const reportRows=filtered.filter(r=>r.expense_date.startsWith(year+'-'))
 const monthly=Array.from({length:12},(_,i)=>expenseTotal(reportRows.filter(r=>Number(r.expense_date.slice(5,7))===i+1)))
 const byCategory=categories.map(c=>({category:c,total:expenseTotal(filtered.filter(r=>r.category_id===c.id))})).filter(c=>c.total>0).sort((a,b)=>b.total-a.total)
 const updateFilter=(key:keyof ExpenseFilters,value:string)=>setFilters(f=>({...f,[key]:value}))
 const open=(kind:NonNullable<typeof modal>,row:Expense|null=null)=>{setSelected(row);setFormError('');setMessage('');setModal(kind);setCategoryReturn(null);setReceiptFile(null);setRemoveReceipt(false);setReceiptLink('');if(kind==='add')setForm(blankForm());if(kind==='edit'&&row)setForm({title:row.title,amount:String(row.amount),category_id:row.category_id,expense_date:row.expense_date,payment_method:row.payment_method||'',description:row.description||''});if(kind==='categories')setCategoryForm({id:'',name:'',description:''})}
 const close=()=>{if(!busy){setModal(modal==='categories'?categoryReturn:null);setCategoryReturn(null);setFormError('')}}
 const manageFormCategories=()=>{setCategoryReturn(modal==='edit'?'edit':'add');setCategoryForm({id:'',name:'',description:''});setFormError('');setMessage('');setModal('categories')}
 const save=async(event:FormEvent)=>{
  event.preventDefault();if(!supabase)return
  const amount=Number(form.amount)
  if(!form.title.trim()||!names.has(form.category_id)||!validExpenseDate(form.expense_date)||!Number.isFinite(amount)||amount<=0||amount>9999999999.99||!/^\d+(\.\d{1,2})?$/.test(form.amount)){setFormError('Enter a title, valid category and date, and a positive amount with up to two decimal places.');return}
  setBusy(true);setFormError('')
  let uploadedPath:string|null=null
  const previousPath=modal==='edit'?selected?.receipt_file_path||null:null
  try{
   if(receiptFile)uploadedPath=await uploadExpenseReceipt(receiptFile)
   const receiptPath=uploadedPath||(removeReceipt?null:previousPath)
   const payload={title:form.title.trim(),amount,category_id:form.category_id,expense_date:form.expense_date,payment_method:form.payment_method||null,description:form.description.trim()||null,receipt_file_path:receiptPath,updated_at:new Date().toISOString()}
   const result=modal==='edit'&&selected?await supabase.from('expenses').update(payload).eq('id',selected.id):await supabase.from('expenses').insert({...payload,created_by:userId})
   if(result.error)throw result.error
   let cleanupWarning=''
   if(previousPath&&previousPath!==receiptPath){try{await removeExpenseReceipt(previousPath)}catch{cleanupWarning=' The previous receipt file could not be removed.'}}
   setModal(null);setMessage((modal==='edit'?'Expense updated.':'Expense added.')+cleanupWarning);await load()
  }catch(e){if(uploadedPath){try{await removeExpenseReceipt(uploadedPath)}catch{setError('An uploaded receipt could not be cleaned up.')}}setFormError(errorText(e))}finally{setBusy(false)}
 }
 const remove=async()=>{if(!supabase||!selected)return;setBusy(true);setFormError('');try{const {error}=await supabase.from('expenses').delete().eq('id',selected.id);if(error)throw error;let warning='';if(selected.receipt_file_path){try{await removeExpenseReceipt(selected.receipt_file_path)}catch{warning=' The receipt file could not be removed.'}}setModal(null);setMessage('Expense deleted.'+warning);await load()}catch(e){setFormError(errorText(e))}finally{setBusy(false)}}
 const viewReceipt=async()=>{if(!selected?.receipt_file_path)return;setReceiptBusy(true);setFormError('');try{setReceiptLink(await expenseReceiptLink(selected.receipt_file_path))}catch(e){setFormError(errorText(e))}finally{setReceiptBusy(false)}}
 const saveCategory=async(event:FormEvent)=>{
  event.preventDefault();if(!supabase)return
  if(!categoryForm.name.trim()||!categoryForm.description.trim()){setFormError('Enter a category name and description.');return}
  if(categories.some(c=>c.id!==categoryForm.id&&c.name.toLowerCase()===categoryForm.name.trim().toLowerCase())){setFormError('A category with this name already exists.');return}
  setBusy(true);setFormError('')
  try{
   const data={name:categoryForm.name.trim(),description:categoryForm.description.trim(),updated_at:new Date().toISOString()}
   const result=categoryForm.id?await supabase.from('expense_categories').update(data).eq('id',categoryForm.id):await supabase.from('expense_categories').insert({...data,is_default:false,sort_order:100})
   if(result.error)throw result.error
   setCategoryForm({id:'',name:'',description:''});setMessage('Category saved.');await load()
  }catch(e){setFormError(errorText(e))}finally{setBusy(false)}
 }
 const deleteCategory=async(category:ExpenseCategory)=>{
  if(!supabase||category.is_default||rows.some(r=>r.category_id===category.id))return
  if(!window.confirm(`Delete category “${category.name}”?`))return
  setBusy(true);setFormError('')
  try{const {error}=await supabase.from('expense_categories').delete().eq('id',category.id);if(error)throw error;setMessage('Category deleted.');await load()}catch(e){setFormError(errorText(e))}finally{setBusy(false)}
 }
 const exportCsv=()=>{
  const blob=new Blob(['\uFEFF',expenseCsv(filtered,categories)],{type:'text/csv;charset=utf-8;'})
  const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=`stag-base-expenses-${current}.csv`;a.click();URL.revokeObjectURL(url)
 }
 const field=(key:keyof ExpenseForm,value:string)=>setForm(f=>({...f,[key]:value}))
 return <main className="page-shell expense-page">
  <div className="expense-heading"><div><span className="eyebrow">STAG BASE · FINANCE</span><h1>Expenses <em>tracker.</em></h1><p>Record and review business spending.</p></div><div className="expense-actions"><button className="button button-outline" onClick={()=>open('categories')}><ClipboardList size={16}/> Categories</button><button className="button button-dark" onClick={()=>open('add')} disabled={loading||!categories.length}><Plus size={17}/> Add Expense</button></div></div>
  {error&&<div className="alert alert-error" role="alert">{error} <button type="button" onClick={()=>void load()}>Retry</button></div>}
  {message&&<div className="alert alert-success" role="status"><Check size={16}/> {message}</div>}
  {loading?<div className="loading-inline"><div className="spinner"/> Loading expenses…</div>:<>
   <div className="expense-kpis">{[['This month',peso(monthTotal),CalendarDays],['This year',peso(yearTotal),Banknote],['Recorded expenses',String(rows.length),ClipboardList],['Average monthly',peso(expenseAverage(rows)),Activity]].map(([label,value,Icon])=>{const Symbol=Icon as typeof Activity;return <article className="expense-kpi" key={String(label)}><Symbol size={19}/><small>{String(label)}</small><strong>{String(value)}</strong></article>})}</div>
   <p className="expense-hint">Average monthly spending uses months with recorded expenses.</p>
   <section className="expense-panel"><div className="expense-section-heading"><div><h2>Expense records</h2><p>Search and filter your spending history.</p></div><button className="button button-outline" onClick={exportCsv} disabled={!filtered.length}><Download size={16}/> Export CSV</button></div>
    <div className="expense-filters">
     <label>Search<input type="search" placeholder="Name or description" value={filters.search} onChange={e=>updateFilter('search',e.target.value)}/></label>
     <label>Category<select value={filters.category} onChange={e=>updateFilter('category',e.target.value)}><option value="">All categories</option>{categories.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
     <label>Payment method<select value={filters.method} onChange={e=>updateFilter('method',e.target.value)}><option value="">All methods</option>{methods.map(m=><option key={m}>{m}</option>)}</select></label>
     <label>Month / year<input type="month" value={filters.month} onChange={e=>updateFilter('month',e.target.value)}/></label>
     <label>From<input type="date" value={filters.from} max={filters.to||undefined} onChange={e=>updateFilter('from',e.target.value)}/></label>
     <label>To<input type="date" value={filters.to} min={filters.from||undefined} onChange={e=>updateFilter('to',e.target.value)}/></label>
     <label>Sort<select value={filters.sort} onChange={e=>updateFilter('sort',e.target.value)}><option value="newest">Newest first</option><option value="oldest">Oldest first</option><option value="highest">Highest amount</option><option value="lowest">Lowest amount</option></select></label>
     <button type="button" className="button button-outline" onClick={()=>setFilters(emptyExpenseFilters)}>Clear filters</button>
    </div>
    <div className="expense-filter-total"><span>{filtered.length} matching records</span><strong>{peso(expenseTotal(filtered))}</strong></div>
    {!filtered.length?<div className="expense-empty">No expenses match these filters.</div>:<div className="expense-table-wrap"><table className="expense-table"><thead><tr><th>Expense</th><th>Category</th><th>Date</th><th>Amount</th><th>Payment</th><th>Actions</th></tr></thead><tbody>{filtered.map(row=><tr key={row.id}><td data-label="Expense"><b>{row.title}</b>{row.receipt_file_path&&<span className="expense-receipt-indicator" title="Receipt attached"><FileText size={14}/> Receipt</span>}</td><td data-label="Category"><span className="expense-category-label">{categoryIcon(names.get(row.category_id),categories)} {names.get(row.category_id)?.name||'Unknown category'}</span></td><td data-label="Date">{prettyDate(row.expense_date)}</td><td data-label="Amount"><b>{peso(Number(row.amount))}</b></td><td data-label="Payment">{row.payment_method||'—'}</td><td data-label="Actions"><div className="expense-row-actions"><button onClick={()=>open('view',row)}>View</button><button aria-label={`Edit ${row.title}`} onClick={()=>open('edit',row)}><Pencil size={15}/></button><button aria-label={`Delete ${row.title}`} onClick={()=>open('delete',row)}><Trash2 size={15}/></button></div></td></tr>)}</tbody></table></div>}
   </section>
   <section className="expense-panel"><div className="expense-section-heading"><div><h2>Spending reports</h2><p>Based on the active record filters.</p></div></div>
    <div className="expense-charts"><div><div className="expense-chart-heading"><h3>Monthly trend</h3><label>Year <select value={year} onChange={e=>setYear(e.target.value)}>{[...new Set([current.slice(0,4),...rows.map(r=>r.expense_date.slice(0,4))])].sort().reverse().map(y=><option key={y}>{y}</option>)}</select></label></div><div className="expense-bars">{monthly.map((amount,i)=><div key={i} title={`${i+1}/${year}: ${peso(amount)}`}><span>{peso(amount)}</span><i style={{height:`${Math.max(amount?3:0,amount/Math.max(...monthly,1)*100)}%`}}/><small>{new Date(2020,i,1).toLocaleString('en',{month:'short'})}</small></div>)}</div></div>
    <div><h3>Highest spending categories</h3>{!byCategory.length?<p className="expense-hint">No spending in this period.</p>:<div className="expense-category-bars">{byCategory.map(({category,total})=><div key={category.id}><span>{category.name}</span><b>{peso(total)}</b><i style={{width:`${total/byCategory[0].total*100}%`}}/></div>)}</div>}</div></div>
   </section>
  </>}
  {(modal==='add'||modal==='edit')&&<Modal title={modal==='add'?'Add Expense':'Edit Expense'} onClose={close}><form className="expense-form" onSubmit={save}>
   <label>Expense title<input required maxLength={160} value={form.title} onChange={e=>field('title',e.target.value)}/></label>
   <div className="expense-form-grid"><label>Amount (₱)<input required type="number" min="0.01" max="9999999999.99" step="0.01" value={form.amount} onChange={e=>field('amount',e.target.value)}/></label><label>Expense date<input required type="date" value={form.expense_date} onChange={e=>field('expense_date',e.target.value)}/></label></div>
   <label>Category<select required value={form.category_id} onChange={e=>field('category_id',e.target.value)}><option value="">Choose category</option>{categories.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
   {names.get(form.category_id)&&<p className="expense-category-help">{names.get(form.category_id)?.description}</p>}
   <button type="button" className="expense-text-button" onClick={manageFormCategories}>Manage categories</button>
   <label>Payment method (optional)<select value={form.payment_method} onChange={e=>field('payment_method',e.target.value)}><option value="">Select method</option>{methods.map(m=><option key={m}>{m}</option>)}</select></label>
   <label>Description / notes (optional)<textarea rows={3} maxLength={4000} value={form.description} onChange={e=>field('description',e.target.value)}/></label>
   <label>Receipt (optional)<input type="file" accept={expenseReceiptAccept} disabled={busy} onChange={event=>{const file=event.target.files?.[0]||null;const issue=file?validateExpenseReceipt(file):'';setFormError(issue);setReceiptFile(issue?null:file);if(issue)event.target.value='';if(file&&!issue)setRemoveReceipt(false)}}/></label>
   <p className="expense-hint">JPG, PNG or WebP images only, up to 5 MB.</p>
   {modal==='edit'&&selected?.receipt_file_path&&!receiptFile&&<div className="expense-receipt-controls"><span>{removeReceipt?'Receipt will be removed on save.':'A receipt is attached.'}</span><button type="button" className="expense-text-button" onClick={()=>setRemoveReceipt(value=>!value)}>{removeReceipt?'Undo removal':'Remove receipt'}</button></div>}
   {formError&&<p className="expense-error" role="alert">{formError}</p>}
   <div className="expense-dialog-actions"><button type="button" className="button button-outline" onClick={close} disabled={busy}>Cancel</button><button className="button button-dark" disabled={busy}>{busy?'Saving…':'Save expense'}</button></div>
  </form></Modal>}
  {modal==='view'&&selected&&<Modal title="Expense details" onClose={close}><div className="expense-detail"><h3>{selected.title}</h3><dl><dt>Category</dt><dd>{names.get(selected.category_id)?.name}</dd><dt>Category description</dt><dd>{names.get(selected.category_id)?.description}</dd><dt>Amount</dt><dd>{peso(Number(selected.amount))}</dd><dt>Expense date</dt><dd>{prettyDate(selected.expense_date)}</dd><dt>Payment method</dt><dd>{selected.payment_method||'—'}</dd><dt>Recorded</dt><dd>{prettyDate(selected.created_at)}</dd><dt>Notes</dt><dd>{selected.description||'—'}</dd><dt>Receipt</dt><dd>{selected.receipt_file_path?<div className="expense-receipt-controls"><button type="button" className="expense-text-button" disabled={receiptBusy} onClick={()=>void viewReceipt()}>{receiptBusy?'Loading…':'Prepare receipt link'}</button>{receiptLink&&<a href={receiptLink} target="_blank" rel="noreferrer">Open receipt</a>}</div>:'—'}</dd></dl>{formError&&<p className="expense-error" role="alert">{formError}</p>}<button className="button button-dark" onClick={()=>open('edit',selected)}><Pencil size={15}/> Edit expense</button></div></Modal>}
  {modal==='delete'&&selected&&<Modal title="Delete expense?" onClose={close}><p>Delete “{selected.title}”? This cannot be undone.</p>{formError&&<p className="expense-error" role="alert">{formError}</p>}<div className="expense-dialog-actions"><button className="button button-outline" onClick={close} disabled={busy}>Back</button><button className="button expense-delete" onClick={()=>void remove()} disabled={busy}>{busy?'Deleting…':'Delete expense'}</button></div></Modal>}
  {modal==='categories'&&<Modal title="Expense categories" onClose={close}>{message&&<p role="status">{message}</p>}<div className="expense-category-list">{categories.map(c=><div key={c.id}><span className="expense-category-label">{categoryIcon(c,categories)} <b>{c.name}</b></span><p>{c.description}</p><div className="expense-row-actions"><button onClick={()=>setCategoryForm({id:c.id,name:c.name,description:c.description})}>Edit</button>{!c.is_default&&<button disabled={rows.some(r=>r.category_id===c.id)||busy} onClick={()=>void deleteCategory(c)}>Delete</button>}</div></div>)}</div>
   <form className="expense-form" onSubmit={saveCategory}><h3>{categoryForm.id?'Edit category':'Add custom category'}</h3><label>Name<input required maxLength={100} disabled={categories.some(c=>c.id===categoryForm.id&&c.is_default)} value={categoryForm.name} onChange={e=>setCategoryForm(f=>({...f,name:e.target.value}))}/></label><label>Description<textarea required rows={2} maxLength={1000} value={categoryForm.description} onChange={e=>setCategoryForm(f=>({...f,description:e.target.value}))}/></label>{formError&&<p className="expense-error" role="alert">{formError}</p>}<div className="expense-dialog-actions">{categoryForm.id&&<button type="button" className="button button-outline" onClick={()=>setCategoryForm({id:'',name:'',description:''})}>New category</button>}<button className="button button-dark" disabled={busy}>Save category</button></div></form>
  </Modal>}
 </main>
}
