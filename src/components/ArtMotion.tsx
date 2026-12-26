"use client";
import { useEffect, useRef } from "react";

/** No JS animation loop. Pause SVG stroke animations offscreen, on hidden tabs,
 * and under reduced-motion. The base drawing is always visible. */
export function ArtMotion({children,className=""}: {children:React.ReactNode;className?:string}) {
  const ref=useRef<HTMLDivElement>(null);
  useEffect(()=>{
    const el=ref.current;if(!el)return;
    const preference=window.matchMedia("(prefers-reduced-motion: reduce)");
    let visible=false;
    const update=()=>{el.dataset.motion=visible&&!document.hidden&&!preference.matches?"play":"pause";};
    const observer=new IntersectionObserver(entries=>{visible=entries[0]?.isIntersecting??false;update();},{threshold:0.05});
    observer.observe(el);document.addEventListener("visibilitychange",update);preference.addEventListener("change",update);
    return()=>{observer.disconnect();document.removeEventListener("visibilitychange",update);preference.removeEventListener("change",update);};
  },[]);
  return <div ref={ref} className={"motion-art "+className} data-motion="pause" aria-hidden="true">{children}</div>;
}
