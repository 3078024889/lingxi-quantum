"use client";
import {createContext,useCallback,useContext,useEffect,useMemo,useRef,useState} from "react";
export type PreferredCurrency="CNY"|"USD";
type CurrencyContextValue={currency:PreferredCurrency;ready:boolean;setCurrency:(currency:PreferredCurrency)=>void};
const CurrencyContext=createContext<CurrencyContextValue|null>(null),STORAGE="lingxifield:preferred-currency";
function parse(value:unknown):PreferredCurrency|null{return value==="CNY"||value==="USD"?value:null}
export default function CurrencyPreferenceProvider({children}:{children:React.ReactNode}){
 const[currency,setCurrencyState]=useState<PreferredCurrency>("USD"),[ready,setReady]=useState(false);
 const changed=useRef(false);
 const pendingWrite=useRef(Promise.resolve());
 const save=useCallback((value:PreferredCurrency)=>{
  pendingWrite.current=pendingWrite.current.then(async()=>{
   await fetch("/api/preferences/currency",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({currency:value}),signal:AbortSignal.timeout(8000)});
  }).catch(()=>{});
 },[]);
 useEffect(()=>{
  let active=true;
  const miniParam=(()=>{try{return parse(new URLSearchParams(location.search).get("currency"))}catch{return null}})();
  const local=(()=>{try{return parse(localStorage.getItem(STORAGE))}catch{return null}})();
  if(miniParam){
   setCurrencyState(miniParam);setReady(true);
   try{localStorage.setItem(STORAGE,miniParam)}catch{}
   save(miniParam);
   return()=>{active=false};
  }
  void fetch("/api/preferences/currency",{cache:"no-store"}).then(async r=>r.ok?r.json():null).then(data=>{
   if(!active||changed.current)return;const account=parse(data?.accountCurrency),cookie=parse(data?.cookieCurrency),recommended=parse(data?.recommendedCurrency),resolved=account||local||cookie||recommended||"USD";
   setCurrencyState(resolved);try{localStorage.setItem(STORAGE,resolved)}catch{}
  }).catch(()=>{if(active&&!changed.current)setCurrencyState(local||"USD")}).finally(()=>{if(active)setReady(true)});
  return()=>{active=false}
 },[save]);
 const setCurrency=useCallback((next:PreferredCurrency)=>{changed.current=true;setCurrencyState(next);setReady(true);try{localStorage.setItem(STORAGE,next)}catch{};save(next);window.dispatchEvent(new CustomEvent("lingxi:currency",{detail:{currency:next}}))},[save]);
 const value=useMemo(()=>({currency,ready,setCurrency}),[currency,ready,setCurrency]);
 return <CurrencyContext.Provider value={value}>{children}</CurrencyContext.Provider>
}
export function usePreferredCurrency(){const value=useContext(CurrencyContext);if(!value)throw new Error("CurrencyPreferenceProvider is missing");return value}
