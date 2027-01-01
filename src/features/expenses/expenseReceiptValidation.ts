const extensions = new Map([
 ['image/jpeg','jpg'],
 ['image/png','png'],
 ['image/webp','webp'],
])

export const expenseReceiptAccept = [...extensions.keys()].join(',')
export const expenseReceiptExtension = (type:string) => extensions.get(type)
export function validateExpenseReceipt(file:Pick<File,'type'|'size'>) {
 if (!extensions.has(file.type)) return 'Choose a JPG, PNG or WebP image.'
 if (file.size > 5 * 1024 * 1024 || file.size === 0) return 'Choose a nonempty image up to 5 MB.'
 return ''
}
