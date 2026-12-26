"use client";

import { useEffect, useRef } from "react";

/** Pointer-only paint updates; no canvas loop, animation timer or pointer interception. */
export function SignalField() {
  const field=useRef<HTMLDivElement>(null);
  useEffect(()=>{
    const element=field.current;
    if(!element)return;
    const query=matchMedia("(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)");
    let frame=0,x=0,y=0;
    const paint=()=>{frame=0;element.style.setProperty("--field-x",x+"px");element.style.setProperty("--field-y",y+"px");element.dataset.active="true";};
    const move=(event:PointerEvent)=>{
      if(!query.matches||event.pointerType==="touch")return;
      x=event.clientX;y=event.clientY;
      if(!frame)frame=requestAnimationFrame(paint);
    };
    const clear=()=>{element.dataset.active="false";if(frame)cancelAnimationFrame(frame);frame=0;};
    document.addEventListener("pointermove",move,{passive:true});
    document.addEventListener("pointerleave",clear);
    window.addEventListener("blur",clear);
    query.addEventListener("change",clear);
    return()=>{clear();document.removeEventListener("pointermove",move);document.removeEventListener("pointerleave",clear);window.removeEventListener("blur",clear);query.removeEventListener("change",clear);};
  },[]);
  return <div ref={field} className="signal-field" data-active="false" aria-hidden="true"><i/></div>;
}
