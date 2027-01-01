

export async function edgeFunctionErrorMessage(error:unknown){const fnError=error as {message?:string;context?:Response};const fallback=fnError?.message||'Could not send confirmation email.';if(fnError?.context&&typeof fnError.context.json==='function'){try{const body=await fnError.context.json() as {error?:string;message?:string};return body.error||body.message||fallback}catch{}}return fallback}
