import { createContext, useContext } from 'react'

export type CourtRates = Record<number, number>

export type SpecialCourtRate={id:string;court_id:number;start_date:string;end_date:string;start_hour:number;end_hour:number;hourly_rate:number;enabled:boolean}

export type CourtRateResolver=(court:number,date:string,hour:number)=>number

export const CourtPricingContext=createContext<{rates:CourtRates;specialRates:SpecialCourtRate[];rateFor:CourtRateResolver;refresh:()=>Promise<void>}>({rates:{1:250,2:350},specialRates:[],rateFor:(court,_date,_hour)=>court===1?250:350,refresh:async()=>{}})

export const useCourtPricing=()=>useContext(CourtPricingContext)

export const resolveCourtRate=(court:number,date:string,hour:number,rates:CourtRates,specialRates:SpecialCourtRate[])=>specialRates.find(schedule=>schedule.enabled&&schedule.court_id===court&&date>=schedule.start_date&&date<=schedule.end_date&&hour>=schedule.start_hour&&hour<schedule.end_hour)?.hourly_rate||rates[court]||0

export const courtRateGroups=(court:number,date:string,hours:number[],rateFor:CourtRateResolver)=>{const groups=new Map<number,number[]>();for(const hour of [...new Set(hours)].sort((a,b)=>a-b)){const rate=rateFor(court,date,hour);groups.set(rate,[...(groups.get(rate)||[]),hour])}return [...groups.entries()].map(([rate,selectedHours])=>({rate,hours:selectedHours,subtotal:rate*selectedHours.length}))}
