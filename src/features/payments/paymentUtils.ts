import { type InvalidEvent } from 'react'

export function shakeInvalidPaymentField(event:InvalidEvent<HTMLInputElement|HTMLSelectElement>){const label=event.currentTarget.closest('label');if(!label)return;label.classList.remove('payment-field-shake');void label.offsetWidth;label.classList.add('payment-field-shake');window.setTimeout(()=>label.classList.remove('payment-field-shake'),520)}
