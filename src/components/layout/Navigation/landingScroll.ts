

export let landingScrollFrame=0

export let landingScrollOriginalBehavior:string|null=null

export function cancelLandingScroll(){
  if(landingScrollFrame)window.cancelAnimationFrame(landingScrollFrame)
  landingScrollFrame=0
  if(landingScrollOriginalBehavior!==null)document.documentElement.style.scrollBehavior=landingScrollOriginalBehavior
  landingScrollOriginalBehavior=null
}

export function smoothScrollToSection(id:string){
  const target=document.getElementById(id)
  if(!target)return
  cancelLandingScroll()
  const headerHeight=document.querySelector<HTMLElement>('.landing-page-active .header')?.getBoundingClientRect().height||0
  const startY=window.scrollY
  const maxY=Math.max(0,document.documentElement.scrollHeight-window.innerHeight)
  const endY=Math.max(0,Math.min(maxY,startY+target.getBoundingClientRect().top-headerHeight-12))
  const distance=endY-startY
  if(Math.abs(distance)<2)return
  landingScrollOriginalBehavior=document.documentElement.style.scrollBehavior
  document.documentElement.style.scrollBehavior='auto'
  if(window.matchMedia('(prefers-reduced-motion: reduce)').matches){
    window.scrollTo(0,endY)
    cancelLandingScroll()
    return
  }
  const duration=Math.min(850,Math.max(500,Math.abs(distance)*0.45))
  let startTime=0
  const step=(time:number)=>{
    if(!startTime)startTime=time
    const progress=Math.min(1,(time-startTime)/duration)
    const eased=progress<.5?4*progress**3:1-Math.pow(-2*progress+2,3)/2
    window.scrollTo(0,startY+distance*eased)
    if(progress<1)landingScrollFrame=window.requestAnimationFrame(step)
    else cancelLandingScroll()
  }
  landingScrollFrame=window.requestAnimationFrame(step)
}
