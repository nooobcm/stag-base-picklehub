import test from 'node:test'
import assert from 'node:assert/strict'
import { expenseTotal, expenseAverage, filterExpenses, emptyExpenseFilters, validExpenseDate, expenseCsv } from '../src/features/expenses/expenseMath.ts'

const rows = [
  { id:'1', title:'Water', amount:100.25, category_id:'a', expense_date:'2026-01-02', payment_method:'Cash', description:'Utility bill', created_at:'2026-01-02', updated_at:'2026-01-02', receipt_file_path:null },
  { id:'2', title:'Net repair', amount:200, category_id:'b', expense_date:'2026-02-03', payment_method:'GCash', description:null, created_at:'2026-02-03', updated_at:'2026-02-03', receipt_file_path:null },
]
test('totals and average use recorded months', () => {
  assert.equal(expenseTotal(rows), 300.25)
  assert.equal(expenseAverage(rows), 150.125)
  assert.equal(expenseAverage([]), 0)
})
test('filters combine and sort without mutating records', () => {
  assert.deepEqual(filterExpenses(rows, {...emptyExpenseFilters, search:'utility', category:'a', month:'2026-01'}).map(r=>r.id), ['1'])
  assert.deepEqual(filterExpenses(rows, {...emptyExpenseFilters, sort:'highest'}).map(r=>r.id), ['2','1'])
  assert.deepEqual(rows.map(r=>r.id), ['1','2'])
})
test('dates reject impossible days', () => {
  assert.equal(validExpenseDate('2026-02-30'), false)
  assert.equal(validExpenseDate('2026-02-28'), true)
})
test('CSV includes category names and escapes values', () => {
  const csv=expenseCsv([{...rows[0],title:'=Water, "bill"'}],[{id:'a',name:'Utilities',description:'',is_default:true}])
  assert.match(csv,/Utilities/)
  assert.match(csv,/'=Water, ""bill""/)
})
