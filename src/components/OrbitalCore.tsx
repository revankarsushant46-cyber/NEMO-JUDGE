"use client";
import {useEffect,useRef} from "react";
import {cross,dot,icoMesh,mul,norm,perspective,rotate,sub,type Vec3} from "./orbital-geometry";

const outer=icoMesh(2);
const inner=icoMesh(true);
const primaryRibs=icoMesh(true);
const orbitSpecs=[
  {radius:1.32,tilt:.34,roll:-.47,offset:.25,color:"#c2ff62",label:"SOURCE"},
  {radius:1.45,tilt:1.02,roll:.82,offset:2.5,color:"#81d348",label:"REQUIREMENTS"},
  {radius:1.56,tilt:1.35,roll:-.16,offset:4.8,color:"#b6ff7b",label:"EVIDENCE"}
];
const PI2=Math.PI*2;
type Point=[number,number,number];
function line(ctx:CanvasRenderingContext2D,a:Point,b:Point,stroke:string,width=1){
  ctx.beginPath();ctx.moveTo(a[0],a[1]);ctx.lineTo(b[0],b[1]);ctx.strokeStyle=stroke;ctx.lineWidth=width;ctx.stroke();
}
function ringPoint(spec:typeof orbitSpecs[number],angle:number,offset=0):Vec3{
  const r=spec.radius+offset;
  return rotate([r*Math.cos(angle),r*Math.sin(angle),0],0,spec.tilt,spec.roll);
}
function renderCore(ctx:CanvasRenderingContext2D,w:number,h:number,time:number,small:boolean){
  const cx=w*(small ? .50 : .60),cy=h*(small ? .48 : .43);
  const radius=Math.min(w*(small ? .30 : .43),h*(small ? .35 : .47));
  const yaw=.21+time*.19,tilt=.28+Math.sin(time*.17)*.10,roll=-.14;
  const view=(v:Vec3)=>rotate(v,yaw,tilt,roll);
  const project=(v:Vec3)=>perspective(v,cx,cy,radius);
  ctx.clearRect(0,0,w,h);
  ctx.lineCap="round";ctx.lineJoin="round";
  const glow=ctx.createRadialGradient(cx,cy,0,cx,cy,radius*1.72);
  glow.addColorStop(0,"rgba(90,175,27,.28)");glow.addColorStop(.44,"rgba(70,137,23,.14)");glow.addColorStop(1,"rgba(0,0,0,0)");
  ctx.fillStyle=glow;ctx.fillRect(0,0,w,h);
  // Fixed in-world datum circle: a quiet layer behind the rotating object.
  ctx.save();ctx.strokeStyle="rgba(124,172,85,.14)";ctx.lineWidth=1;ctx.setLineDash([2,8]);ctx.beginPath();ctx.arc(cx,cy,radius*1.57,0,PI2);ctx.stroke();ctx.restore();
  const orbitMeshes=orbitSpecs.map(spec=>{
    const p=Array.from({length:97},(_,i)=>project(view(ringPoint(spec,i/96*PI2))));
    const phase=(spec.offset+time*(.56+spec.radius*.1))%PI2;
    const signal=project(view(ringPoint(spec,phase)));
    return {spec,p,phase,signal};
  });
  const drawOrbits=(front:boolean)=>{
    for(const {spec,p,phase,signal} of orbitMeshes){
      // Dual rails and engraved graduations give the orbital track mechanical depth.
      const rail=Array.from({length:97},(_,i)=>project(view(ringPoint(spec,i/96*PI2,.025))));
      ctx.beginPath();
      for(let i=0;i<96;i++){
        const a=p[i],b=p[i+1];
        if(((a[2]+b[2])/2>0)!==front)continue;
        ctx.moveTo(a[0],a[1]);ctx.lineTo(b[0],b[1]);
        if(i%2===0){ctx.moveTo(rail[i][0],rail[i][1]);ctx.lineTo(rail[i+1][0],rail[i+1][1]);}
      }
      ctx.strokeStyle=front?"rgba(108,190,64,.6)":"rgba(78,120,62,.15)";ctx.lineWidth=front?1.35:.65;ctx.stroke();
      if(front){
        ctx.beginPath();
        for(let i=0;i<96;i+=3){
          const a=p[i];if(a[2]<0)continue;
          const b=project(view(ringPoint(spec,i/96*PI2,i%12===0?.063:.032)));
          ctx.moveTo(a[0],a[1]);ctx.lineTo(b[0],b[1]);
        }
        ctx.strokeStyle="rgba(164,231,104,.57)";ctx.lineWidth=.85;ctx.stroke();
      }
      // A wide but deliberately faint green emissive pass beneath a sharp signal.
      for(let pass=0;pass<2;pass++){
        ctx.beginPath();
        for(let i=0;i<29;i++){
          const a=project(view(ringPoint(spec,phase-i*.018)));
          const b=project(view(ringPoint(spec,phase-(i+1)*.018)));
          if(((a[2]+b[2])/2>0)!==front)continue;
          ctx.moveTo(a[0],a[1]);ctx.lineTo(b[0],b[1]);
        }
        ctx.strokeStyle=pass===0?(front?"rgba(130,255,43,.22)":"rgba(130,255,43,.065)"):(front?"rgba(207,255,145,.94)":"rgba(174,225,111,.27)");
        ctx.lineWidth=pass===0?7:1.8;ctx.stroke();
      }
      if((signal[2]>0)===front){
        ctx.save();ctx.fillStyle=spec.color;ctx.shadowBlur=front?19:4;ctx.shadowColor=spec.color;
        ctx.beginPath();ctx.arc(signal[0],signal[1],front?4.3:2.0,0,PI2);ctx.fill();
        if(front){ctx.shadowBlur=0;ctx.fillStyle="#edffd6";ctx.beginPath();ctx.arc(signal[0],signal[1],1.6,0,PI2);ctx.fill();}
        ctx.restore();
      }
    }
  };
  drawOrbits(false);
  const shell=small?primaryRibs:outer;
  const verts=shell.vertices.map(view),projected=verts.map(project);
  const scan=Math.sin(time*.62)*.83;
  const light=norm([-.43,.64,.88]),half=norm([-.24,.34,1]);
  // Faint back-side structure and bright front-side detail are composited separately.
  ctx.beginPath();
  for(const [a,b] of shell.edges){if((verts[a][2]+verts[b][2])/2>=-.05)continue;ctx.moveTo(projected[a][0],projected[a][1]);ctx.lineTo(projected[b][0],projected[b][1]);}
  ctx.strokeStyle="rgba(103,169,70,.13)";ctx.lineWidth=.75;ctx.stroke();
  const coreVerts=inner.vertices.map(v=>view(rotate(mul(v,.70),-time*.31,.18,.12)));
  const coreProj=coreVerts.map(project);
  const faces=inner.faces.map((f,index)=>{
    const [a,b,c]=f;const normal=norm(cross(sub(coreVerts[b],coreVerts[a]),sub(coreVerts[c],coreVerts[a])));
    return {f,index,normal,depth:(coreVerts[a][2]+coreVerts[b][2]+coreVerts[c][2])/3};
  }).sort((a,b)=>a.depth-b.depth);
  const sampleMaterial=(normal:Vec3,depth:number)=>{
    const diffuse=Math.max(0,dot(normal,light));
    const spec=Math.pow(Math.max(0,dot(normal,half)),18);
    const rim=Math.pow(1-Math.max(0,normal[2]),2.8);
    const shadow=.82+Math.max(0,depth)*.18;
    return [Math.round((8+diffuse*25+spec*33+rim*9)*shadow),Math.round((12+diffuse*38+spec*45+rim*23)*shadow),Math.round((10+diffuse*22+spec*27+rim*6)*shadow)];
  };
  const blendPoint=(a:Point,b:Point,c:Point,u:number,v:number):Point=>[a[0]*(1-u-v)+b[0]*u+c[0]*v,a[1]*(1-u-v)+b[1]*u+c[1]*v,0];
  for(const {f,index,normal,depth} of faces){
    if(normal[2]<-.025)continue;
    const [a,b,c]=f.map(i=>coreProj[i]);
    const colors=f.map(i=>sampleMaterial(norm(coreVerts[i]),depth));
    const order=[0,1,2].sort((x,y)=>colors[x][1]-colors[y][1]);
    const points=[a,b,c],lo=points[order[0]],hi=points[order[2]];
    const gradient=ctx.createLinearGradient(lo[0],lo[1],hi[0],hi[1]);
    const tint=(i:number,boost:number)=>"rgb("+colors[i].map(n=>Math.min(255,n+boost)).join(",")+")";
    gradient.addColorStop(0,tint(order[0],-1));gradient.addColorStop(.52,tint(order[1],1));gradient.addColorStop(1,tint(order[2],5));
    ctx.beginPath();ctx.moveTo(a[0],a[1]);ctx.lineTo(b[0],b[1]);ctx.lineTo(c[0],c[1]);ctx.closePath();ctx.fillStyle=gradient;ctx.fill();
    const lum=Math.max(0,dot(normal,light));
    ctx.strokeStyle=`rgba(140,199,112,${.13+lum*.25})`;ctx.lineWidth=.95;ctx.stroke();
    // Selected faces have recessed circuit channels and tiny terminal pads.
    if(!small&&index%3===0&&normal[2]>.22){
      const v0=blendPoint(a,b,c,.15,.17),v1=blendPoint(a,b,c,.44,.17),v2=blendPoint(a,b,c,.44,.36),v3=blendPoint(a,b,c,.22,.52);
      ctx.beginPath();ctx.moveTo(v0[0],v0[1]);ctx.lineTo(v1[0],v1[1]);ctx.lineTo(v2[0],v2[1]);ctx.lineTo(v3[0],v3[1]);
      ctx.strokeStyle="rgba(1,6,3,.8)";ctx.lineWidth=2.5;ctx.stroke();
      ctx.strokeStyle=`rgba(153,239,96,${.21+lum*.37})`;ctx.lineWidth=.8;ctx.stroke();
      for(const pt of [v0,v3]){ctx.beginPath();ctx.arc(pt[0],pt[1],1.4,0,PI2);ctx.fillStyle="#83bb54";ctx.fill();}
    }
  }
  // Fine shell facets are translucent; three depth bands share strokes to keep rendering light.
  for(let band=0;band<3;band++){
    ctx.beginPath();
    for(const [a,b] of shell.edges){const depth=(verts[a][2]+verts[b][2])/2;
      if(depth<-.05||Math.min(2,Math.floor(Math.max(0,depth)*3))!==band)continue;
      ctx.moveTo(projected[a][0],projected[a][1]);ctx.lineTo(projected[b][0],projected[b][1]);}
    ctx.strokeStyle=`rgba(170,242,111,${.18+band*.18})`;ctx.lineWidth=.9+band*.14;ctx.stroke();
  }
  const ribs=primaryRibs.vertices.map(view),ribsProj=ribs.map(project);
  ctx.beginPath();
  for(const [a,b] of primaryRibs.edges){if((ribs[a][2]+ribs[b][2])/2<.13)continue;ctx.moveTo(ribsProj[a][0],ribsProj[a][1]);ctx.lineTo(ribsProj[b][0],ribsProj[b][1]);}
  ctx.strokeStyle="rgba(113,255,58,.085)";ctx.lineWidth=5;ctx.stroke();
  ctx.strokeStyle="rgba(174,254,115,.55)";ctx.lineWidth=1.15;ctx.stroke();
  // A luminous wave connects the nearby junctions and moves along the solid form.
  ctx.beginPath();
  for(const [a,b] of shell.edges){const depth=(verts[a][2]+verts[b][2])/2,y=(verts[a][1]+verts[b][1])/2;if(depth<.12||Math.abs(y-scan)>.105)continue;ctx.moveTo(projected[a][0],projected[a][1]);ctx.lineTo(projected[b][0],projected[b][1]);}
  ctx.strokeStyle="rgba(116,255,49,.15)";ctx.lineWidth=6.5;ctx.stroke();
  ctx.strokeStyle="rgba(213,255,152,.90)";ctx.lineWidth=1.5;ctx.stroke();
  for(let i=0;i<verts.length;i++){
    const v=verts[i];if(v[2]<.02)continue;
    const intensity=Math.max(0,1-Math.abs(v[1]-scan)*10);
    const p=projected[i],bright=intensity>.59 || (i%21===0);
    ctx.save();ctx.beginPath();ctx.arc(p[0],p[1],bright?2.2+intensity*1.2:1.1,0,PI2);
    ctx.fillStyle=bright?"#dfffaa":"rgba(156,207,123,.53)";
    if(bright){ctx.shadowBlur=9+intensity*9;ctx.shadowColor="#afff45";}ctx.fill();ctx.restore();
  }
  drawOrbits(true);
  // Labels are anchored in 3D to visible orbital junctions; never pretend to show live telemetry.
  if(!small){
    for(const {spec,signal} of orbitMeshes){
      if(signal[2]<.15||signal[0]<w*.29||signal[0]>w*.94||signal[1]<55||signal[1]>h*.82)continue;
      const left=signal[0]>cx;const side=left?-1:1;
      const x=signal[0]+side*22,y=signal[1]-22;
      ctx.save();ctx.font="600 11px monospace";ctx.textAlign=left?"right":"left";ctx.textBaseline="middle";
      ctx.strokeStyle="rgba(177,235,132,.6)";ctx.lineWidth=1;
      ctx.beginPath();ctx.moveTo(signal[0],signal[1]);ctx.lineTo(x,y);ctx.lineTo(x+side*9,y);ctx.stroke();
      ctx.fillStyle="#cae6c1";ctx.fillText(spec.label,x+side*12,y);ctx.restore();
    }
  }
}
export function OrbitalCore(){
  const frameRef=useRef<HTMLDivElement>(null);
  const canvasRef=useRef<HTMLCanvasElement>(null);
  useEffect(()=>{
    const element=frameRef.current,canvas=canvasRef.current;if(!element||!canvas)return;
    const ctx=canvas.getContext("2d",{alpha:true});if(!ctx)return;
    const pref=matchMedia("(prefers-reduced-motion: reduce)");
    let width=0,height=0,dpr=1,visible=false,raf=0,last=0,elapsed=0,disposed=false;
    const small=()=>width<700;
    const paint=()=>{if(width<1||height<1)return;ctx.setTransform(dpr,0,0,dpr,0,0);renderCore(ctx,width,height,elapsed,small());element.dataset.rendered="true";};
    const stop=()=>{if(raf)cancelAnimationFrame(raf);raf=0;last=0;element.dataset.running="false";};
    const tick=(now:number)=>{raf=0;if(disposed||!visible||document.hidden||pref.matches){stop();return;}
      if(!last)last=now;
      if(now-last>=30){elapsed+=Math.min((now-last)/1000,.065);last=now;paint();}
      raf=requestAnimationFrame(tick);
    };
    const reconcile=()=>{if(disposed)return;if(visible&&!document.hidden&&!pref.matches){if(!raf){last=0;raf=requestAnimationFrame(tick);}element.dataset.running="true";}else{stop();paint();}};
    const resize=()=>{const rect=element.getBoundingClientRect();width=Math.round(rect.width);height=Math.round(rect.height);dpr=Math.max(1,Math.min(devicePixelRatio||1,1.4,Math.sqrt(1900000/Math.max(1,width*height))));
      canvas.width=Math.max(1,Math.round(width*dpr));canvas.height=Math.max(1,Math.round(height*dpr));paint();};
    resize();
    const ro=new ResizeObserver(resize);ro.observe(element);
    const io=new IntersectionObserver(entries=>{visible=entries[0]?.isIntersecting??false;reconcile();},{threshold:.06});io.observe(element);
    document.addEventListener("visibilitychange",reconcile);pref.addEventListener("change",reconcile);
    return()=>{disposed=true;stop();ro.disconnect();io.disconnect();document.removeEventListener("visibilitychange",reconcile);pref.removeEventListener("change",reconcile);};
  },[]);
  return <figure className="orbital-core" aria-label="Illustrative rotating 3D repository evidence network, not a live audit">
    <div ref={frameRef} className="orbital-viewport" data-rendered="false" data-running="false" aria-hidden="true">
      <svg className="orbital-fallback" viewBox="0 0 800 600" fill="none" aria-hidden="true"><g transform="translate(480 260)"><circle r="180" stroke="#7ba64b" strokeOpacity=".4"/><ellipse rx="260" ry="91" transform="rotate(-29)" stroke="#8bbe58"/><ellipse rx="255" ry="90" transform="rotate(56)" stroke="#547d4c"/><path d="m0-170 155 90v160L0 170-155 80V-80Z M0-170 0 170M-155-80 155 80M155-80-155 80M-155-80 0-18 155-80M-155 80 0-18 155 80" stroke="#b4ff36" strokeWidth="1.5" fill="#152619" fillOpacity=".3"/><circle r="5" fill="#b4ff36"/></g></svg>
      <canvas ref={canvasRef} className="orbital-canvas"/>
    </div>
    <figcaption><span>Repository · Requirements · Evidence</span><small>Illustrative 3D verification network</small></figcaption>
  </figure>
}
