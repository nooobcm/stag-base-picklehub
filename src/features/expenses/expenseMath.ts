export type ExpenseCategory={id:string;name:string;description:string;is_default:boolean}
export type Expense={id:string;title:string;amount:number;category_id:string;expense_date:string;payment_method:string|null;description:string|null;receipt_file_path:string|null;created_at:string;updated_at:string}
export type ExpenseFilters={search:string;category:string;from:string;to:string;month:string;sort:string;method:string}
export const emptyExpenseFilters:ExpenseFilters={search:'',category:'',from:'',to:'',month:'',sort:'newest',method:''}
export const expenseTotal=(rows:Expense[])=>rows.reduce((sum,row)=>sum+Math.round(Number(row.amount)*100),0)/100
export const expenseAverage=(rows:Expense[])=>{const months=new Set(rows.map(row=>row.expense_date.slice(0,7)));return months.size?expenseTotal(rows)/months.size:0}
export function filterExpenses(rows:Expense[],filters:ExpenseFilters){
 const query=filters.search.trim().toLowerCase()
 return rows.filter(row=>(!query||[row.title,row.description||''].some(value=>value.toLowerCase().includes(query)))&&(!filters.category||row.category_id===filters.category)&&(!filters.method||row.payment_method===filters.method)&&(!filters.from||row.expense_date>=filters.from)&&(!filters.to||row.expense_date<=filters.to)&&(!filters.month||row.expense_date.startsWith(filters.month)))
 .sort((a,b)=>filters.sort==='highest'?Number(b.amount)-Number(a.amount):filters.sort==='lowest'?Number(a.amount)-Number(b.amount):filters.sort==='oldest'?a.expense_date.localeCompare(b.expense_date)||a.created_at.localeCompare(b.created_at):b.expense_date.localeCompare(a.expense_date)||b.created_at.localeCompare(a.created_at))
}
export function validExpenseDate(value:string){if(!/^\d{4}-\d{2}-\d{2}$/.test(value))return false;const date=new Date(value+'T00:00:00Z');return !Number.isNaN(date.getTime())&&date.toISOString().slice(0,10)===value}
export function csvCell(value:unknown){let text=String(value??'');if(/^[\s]*[=+\-@]/.test(text))text="'"+text;return '"'+text.replaceAll('"','""')+'"'}
export function expenseCsv(rows:Expense[],categories:ExpenseCategory[]){
 const names=new Map(categories.map(category=>[category.id,category.name]))
 return [['Expense title','Category','Amount','Expense date','Payment method','Description','Created date'],...rows.map(row=>[row.title,names.get(row.category_id)||'',Number(row.amount).toFixed(2),row.expense_date,row.payment_method||'',row.description||'',row.created_at])].map(row=>row.map(csvCell).join(',')).join('\r\n')
}
