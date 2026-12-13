"use client";

import {useRef} from "react";

type Props={
 label:string;
 width:number;
 min:number;
 max:number;
 rtl:boolean;
 mirror:boolean;
 onResize:(width:number)=>void;
};

export function SiaiColumnResize({label,width,min,max,rtl,mirror,onResize}:Props){
 const drag=useRef<{x:number;width:number}|null>(null);
 const resize=(next:number)=>onResize(Math.min(max,Math.max(min,Math.round(next))));
 return <span className="siai-column-resize"
  role={mirror?undefined:"separator"} tabIndex={mirror?undefined:0}
  aria-label={label} aria-orientation={mirror?undefined:"vertical"}
  aria-valuemin={mirror?undefined:min} aria-valuemax={mirror?undefined:max} aria-valuenow={mirror?undefined:width}
  title={label}
  onPointerDown={event=>{
   if(event.button!==0||!event.isPrimary)return;
   event.preventDefault();
   if(!mirror)event.currentTarget.focus({preventScroll:true});
   drag.current={x:event.clientX,width};
   event.currentTarget.setPointerCapture(event.pointerId);
  }}
  onPointerMove={event=>{
   if(!drag.current||!event.currentTarget.hasPointerCapture(event.pointerId))return;
   resize(drag.current.width+(event.clientX-drag.current.x)*(rtl?-1:1));
  }}
  onLostPointerCapture={()=>{drag.current=null;}}
  onKeyDown={event=>{
   const step=event.shiftKey?32:8;
   const change=rtl?-step:step;
   const next=event.key==="ArrowLeft"?width-change:event.key==="ArrowRight"?width+change:
    event.key==="Home"?min:event.key==="End"?max:null;
   if(next===null)return;
   event.preventDefault();
   resize(next);
  }}
 />;
}
