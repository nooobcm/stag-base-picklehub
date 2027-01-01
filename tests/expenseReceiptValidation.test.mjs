import test from 'node:test'
import assert from 'node:assert/strict'
import { expenseReceiptAccept, expenseReceiptExtension, validateExpenseReceipt } from '../src/features/expenses/expenseReceiptValidation.ts'

test('accepts the three image formats through the 5 MB limit', () => {
 assert.equal(expenseReceiptAccept, 'image/jpeg,image/png,image/webp')
 for (const [type,extension] of [['image/jpeg','jpg'],['image/png','png'],['image/webp','webp']]) {
  assert.equal(validateExpenseReceipt(new File(['image'], 'receipt', {type})), '')
  assert.equal(validateExpenseReceipt({type,size:5*1024*1024}), '')
  assert.equal(expenseReceiptExtension(type), extension)
 }
})
test('rejects PDF and unsupported formats', () => {
 for (const type of ['application/pdf','image/gif','image/svg+xml','application/octet-stream','']) {
  assert.notEqual(validateExpenseReceipt({type,size:100}), '')
  assert.equal(expenseReceiptExtension(type), undefined)
 }
})
test('rejects empty and oversized images', () => {
 assert.notEqual(validateExpenseReceipt({type:'image/png',size:0}), '')
 assert.notEqual(validateExpenseReceipt({type:'image/jpeg',size:5*1024*1024+1}), '')
})
