import { supabase } from '../../lib/supabase'
import { expenseReceiptExtension, validateExpenseReceipt } from './expenseReceiptValidation'
export { validateExpenseReceipt } from './expenseReceiptValidation'

const bucket = 'expense-receipts'
export async function uploadExpenseReceipt(file:File) {
 const error = validateExpenseReceipt(file)
 if (error) throw new Error(error)
 if (!supabase) throw new Error('Supabase is not configured.')
 const path = `expenses/${crypto.randomUUID()}.${expenseReceiptExtension(file.type)}`
 const result = await supabase.storage.from(bucket).upload(path,file,{contentType:file.type,upsert:false})
 if (result.error) throw result.error
 return path
}
export async function expenseReceiptLink(path:string) {
 if (!supabase) throw new Error('Supabase is not configured.')
 const {data,error} = await supabase.storage.from(bucket).createSignedUrl(path,60)
 if (error) throw error
 return data.signedUrl
}
export async function removeExpenseReceipt(path:string) {
 if (!supabase) throw new Error('Supabase is not configured.')
 const {error} = await supabase.storage.from(bucket).remove([path])
 if (error) throw error
}
