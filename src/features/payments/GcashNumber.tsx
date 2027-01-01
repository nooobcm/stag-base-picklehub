import { useState } from 'react'
import { Check, Copy } from 'lucide-react'

export function GcashNumber(){const [copied,setCopied]=useState(false);async function copy(){try{await navigator.clipboard.writeText('09052692785');setCopied(true);window.setTimeout(()=>setCopied(false),1800)}catch{setCopied(false)}}return <div className="gcash-number-row"><div><small>GCASH NUMBER · M* AN***A S.</small><b>09052692785</b></div><button type="button" className="gcash-copy-button" onClick={copy}>{copied?<Check size={14}/>:<Copy size={14}/>} {copied?'Copied':'Copy number'}</button></div>}
