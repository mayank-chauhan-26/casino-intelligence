"use client";
import {useEffect,useState} from "react";
import {operators as seedOperators} from "./operators";

export type ResearchProvenance={source_name:string;jurisdiction:string;reference_date:string;source_url:string};
export type ResearchOperator={
 slug:string;name:string;verticals:string[];official_url:string;
 status:string;rating:null;approved_evidence_count:number;provenance?:ResearchProvenance|null;
};
export const PREVIEW_ENDPOINT="https://dvffqttaulvnitdqmvml.supabase.co/functions/v1/clarity-preview-registry";

const fallback:ResearchOperator[]=seedOperators.map(o=>({
 slug:o.slug,name:o.name,verticals:[o.type,...(o.secondary?[o.secondary]:[])],
 official_url:o.url,status:"research_pending",rating:null,approved_evidence_count:0,provenance:null
}));
function normalize(raw:unknown):ResearchOperator[]{
 if(!Array.isArray(raw))throw new Error("Invalid registry response");
 const seen=new Set<string>();
 return raw.filter((item):item is Record<string,unknown>=>Boolean(item)&&typeof item==="object"&&!Array.isArray(item)).map(item=>{
  const slug=String(item.slug||"");
  if(!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)||seen.has(slug))throw new Error("Invalid or duplicated platform slug");
  seen.add(slug);
  const website=String(item.official_url||"");
  const url=website.startsWith("https://")?website:"";
  return {slug,name:String(item.name||"Unnamed platform"),verticals:Array.isArray(item.verticals)?[...new Set(item.verticals.filter((v):v is string=>typeof v==="string"))]:[],
    official_url:url,status:String(item.status||"research_pending"),rating:null,
    approved_evidence_count:0,provenance: (item.provenance&&typeof item.provenance==="object"&&!Array.isArray(item.provenance)) ? {
       source_name:String((item.provenance as Record<string,unknown>).source_name||""),
       jurisdiction:String((item.provenance as Record<string,unknown>).jurisdiction||""),
       reference_date:String((item.provenance as Record<string,unknown>).reference_date||""),
       source_url:String((item.provenance as Record<string,unknown>).source_url||"")
     }:null};
 }).sort((a,b)=>a.name.localeCompare(b.name));
}
export function usePublicRegistry(){
 const [records,setRecords]=useState<ResearchOperator[]>(fallback);
 const [source,setSource]=useState("Local preview fallback");
 const [loading,setLoading]=useState(true);
 const [lastChecked,setLastChecked]=useState<string|null>(null);
 useEffect(()=>{
  let active=true;
  const key=process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY||"";
  async function load(){
   if(!key){if(active){setSource("Local preview fallback (feed not configured)");setLoading(false)}return}
   try{
    const res=await fetch(PREVIEW_ENDPOINT,{headers:{apikey:key,Authorization:"Bearer "+key},cache:"no-store"});
    if(!res.ok)throw new Error("Preview feed unavailable");
    const data=await res.json();
    const list=normalize(data.operators);
    if(!list.length)throw new Error("Empty registry");
    if(active){setRecords(list);setSource("Supabase research preview");setLastChecked(new Date().toISOString())}
   }catch{
    if(active)setSource("Local preview fallback (feed unavailable)");
   }finally{if(active)setLoading(false)}
  }
  load();
  return()=>{active=false};
 },[]);
 return {records,source,loading,lastChecked};
}
export function operatorProfileHref(slug:string){
 return fallback.some(o=>o.slug===slug)?"/operators/"+slug:"/operators/profile?slug="+encodeURIComponent(slug);
}
