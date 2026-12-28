'use client';
import React,{useEffect,useRef,useState,useMemo} from 'react';
import {hypothesisLabel,type Tree,type Person,lifespan} from './model';
import {Portrait,hasPortrait} from './Portrait';
import {fanSectors,type Pedigree} from './ancestry';
import {descendants} from './descent';
import {LowerTree} from './descendants';
import {Minus,Plus,Scan} from 'lucide-react';

export const home={x:0,y:0,k:1};
export type View=typeof home;
export type Camera={view:View,move:(v:View)=>void};
export const bound=(x:number,min:number,max:number)=>Math.max(min,Math.min(x,max));
export function zoom(v:View,f:number,x=0,y=0){
  const k=bound(v.k*f,.25,40);
  return {x:x+(v.x-x)*k/v.k,y:y+(v.y-y)*k/v.k,k};
}
export function Zoom({view:v,move,factor=100}:Camera&{factor?:number}){return <><div className="float group zoom">
  <button aria-label="Отдалить" onClick={()=>move(zoom(v,1/1.25))}><Minus/></button>
  <button title="Исходный масштаб" onClick={()=>move(home)}>{Math.round(v.k*factor)}%</button>
  <button aria-label="Приблизить" onClick={()=>move(zoom(v,1.25))}><Plus/></button></div>
  <button className="float round" title="Показать целиком" aria-label="Показать целиком" onClick={()=>move(home)}><Scan/></button></>}
export function Surface({view,move,children,label}:{label:string,children:(w:number,h:number)=>React.ReactNode}&Camera){
  const el=useRef<HTMLDivElement>(null),moved=useRef(false),pts=useRef(new Map<number,number[]>());
  const [size,resize]=useState([0,0]);
  const v=useRef(view); v.current=view;
  function change(n:View){move(n);v.current=n}
  useEffect(()=>{
    const d=el.current!;
    const obs=new ResizeObserver(()=>resize([d.clientWidth,d.clientHeight]));obs.observe(d);
    const wheel=(e:WheelEvent)=>{e.preventDefault();const r=d.getBoundingClientRect();
      change(zoom(v.current,Math.exp(-bound(e.deltaY,-180,180)*(e.ctrlKey?.009:.0018)),e.clientX-r.left-r.width/2,e.clientY-r.top-r.height/2))};
    d.addEventListener('wheel',wheel,{passive:false});
    return ()=>{obs.disconnect();d.removeEventListener('wheel',wheel)};
  },[move]);
  function release(e:React.PointerEvent){pts.current.delete(e.pointerId)}
  return <div ref={el} className="surface" aria-label={label}
    onPointerDown={e=>{if(e.button!==0)return;const p=pts.current;if(!p.size)moved.current=false;
      p.set(e.pointerId,[e.clientX,e.clientY,e.clientX,e.clientY]);}}
    onPointerMove={e=>{
      const p=pts.current,prev=p.get(e.pointerId);if(!prev)return;
      const x=e.clientX,y=e.clientY;
      if(p.size===1&&!moved.current&&Math.hypot(x-prev[2],y-prev[3])<5)return;
      moved.current=true;el.current!.setPointerCapture(e.pointerId);
      const other=[...p.entries()].find(([i])=>i!==e.pointerId)?.[1];
      let next=v.current;
      if(other){
        const r=el.current!.getBoundingClientRect(),[a,b]=other;
        const ratio=Math.hypot(x-a,y-b)/Math.max(1,Math.hypot(prev[0]-a,prev[1]-b));
        next=zoom(next,ratio,a-r.left-r.width/2,b-r.top-r.height/2);
      }else next={...next,x:next.x+x-prev[0],y:next.y+y-prev[1]};
      change(next);p.set(e.pointerId,[x,y,prev[2],prev[3]]);
    }}
    onPointerLeave={e=>{if(!el.current?.hasPointerCapture(e.pointerId))release(e)}}
    onPointerUp={release} onPointerCancel={release}
    onClickCapture={e=>{if(moved.current&&e.detail){e.stopPropagation();e.preventDefault()}}}>
    {size[0]>0&&children(size[0],size[1])}</div>
}

const rad=Math.PI/180;
const polar=(r:number,a:number)=>[r*Math.sin(a*rad),-r*Math.cos(a*rad)];
function wedge(s:number,e:number,r:number,R:number){
  return 'M'+polar(r,s)+' L'+polar(R,s)+' A'+R+','+R+' 0 0 1 '+polar(R,e)+' L'+polar(r,e)+' A'+r+','+r+' 0 0 0 '+polar(r,s)+'Z'
}
import {fileURL,initials} from './assets';
export {fileURL};
const colors=[[206,194,172],[185,215,181],[178,202,215],[214,183,181]];
function shade(branch:number,opacity:number){
  return 'rgb('+colors[branch].map((c,i)=>Math.round(c*opacity+[246,245,239][i]*(1-opacity))).join(',')+')';
}
type FanProps={tree:Tree,focus:string,pedigree:Pedigree,choose:(path:string,p?:Person)=>void};
export function Fan({view,move,...data}:FanProps&Camera){
  return <Surface label="Веер родословной" view={view} move={move}>{(w,h)=>
    <Drawing key={data.focus} {...data} {...{w,h,view}}/>}</Surface>
}
type Hint={x:number,y:number,title:string};
function Drawing({w,h,tree,focus,pedigree,choose,view:v}:FanProps&{w:number,h:number,view:View}){
 const small=w<751&&h>w,root=pedigree.root.person,count=pedigree.levels.length-1,k=v.k;
 const [hint,tip]=useState<Hint|null>(null);
 const rows=useMemo(()=>descendants(tree,focus),[tree,focus]);
 const depth=rows.length,space=Math.max(150,h-(small?212:Math.max(125,h*.22)));
 const R=count===0?Math.min(135,space*.35,w*.32):
   depth?Math.max(65,Math.min(w*.463,space*.97/(1.32+depth*.31))):Math.min(w*(small?.48:.45),h*(small?.52:.582));
 const a=depth?90:103.5;
 const hole=count?R*(small?.188:count<3?.2:.15):R*.56;
 const portrait=Math.min(hole*.82,Math.max(24,.098*R)),nameY=portrait*.86,dateY=portrait*1.22;
 const anchor=dateY+8;
 const lower=Math.min(74*depth,Math.max(22,space-R-anchor));
 const y=depth?((h-(small?50:0)+R-anchor-lower)/2):!count?h*.51:small?h*.46+R*.37:h*.725;
 const x=w/2+v.x,dy=h/2+v.y+(y-h/2)*k;
 const radii=useMemo(()=>{
   const n=count;
   const weights=Array.from({length:n},(_,i)=>1/(1+.075*i));
   const one=(R-hole)/(weights.reduce((a,b)=>a+b,0)||1);
   let r=hole;return [hole,...weights.map(v=>r+=v*one)]
 },[R,hole,count]);
 const sectors=useMemo(()=>{
   // Sectors are visited parent-first along each path from the centre.
   const uncertain=new Set<string>();
   return fanSectors(pedigree.root,a).map(sector=>{
     const {path,child,person}=sector;
     const tentative=uncertain.has(path.slice(0,-1))||!!(person&&child.tentativeParents?.includes(person.id));
     if(tentative)uncertain.add(path);
     return {...sector,tentative};
   });
 },[pedigree,a]);
 function enter(ev:React.PointerEvent<SVGGElement>,title:string){
   if(ev.pointerType==='touch'||ev.buttons)return;
   const box=ev.currentTarget.ownerSVGElement!.getBoundingClientRect();
   tip({x:bound(ev.clientX-box.left,100,w-100),y:Math.max(45,ev.clientY-box.top-10),title})
 }
 function action(label:string,click:()=>void){
   return {role:'button',tabIndex:0,'aria-label':label,onClick:click,
     onPointerMove:(e:React.PointerEvent<SVGGElement>)=>enter(e,label),onPointerLeave:()=>tip(null),
     onKeyDown:(e:React.KeyboardEvent)=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();click()}}}
 }
 const list=useMemo(()=>sectors.map(({path,start,end:stop,person:p,tentative})=>{
   const d=path.length,r=radii[d-1],end=radii[d],mid=(start+stop)/2;
   const ring=(r+end)/2,len=ring*(stop-start)*rad,thick=end-r;
   const [tx,ty]=polar(ring,mid),b=d===1?(path==='0'?0:2):parseInt(path.slice(0,2),2);
   const name=p?.name?.split(/[,(]/)[0].trim()||'',words=name.split(' ');
   const note=p?.hypothesis?hypothesisLabel(p):tentative?'Родство под вопросом':'';
   const title=name?p!.name+(note?' · '+note:'')+(d>1?' · '+(path[0]==='0'?'по отцу':'по матери'):''):'Имя неизвестно';
   const tangent=d<=2||len>=thick*1.18;
   const long=words.length>=3&&p?.nameStatus!=='role'?words[0]+' '+words.at(-1):name;
   const horizontal=tangent?len:thick,vertical=tangent?thick:len;
   const label=(p?.nameStatus==='role'?'Имя неизвестно':k>=1.8&&horizontal*k>=long.length*5.7+6?long:words[0])+(note?' ?':'');
   const fontBase=R*(d<=2?.038:.034)*(small?1.44:1);
   const fs=Math.min(Math.max(11,fontBase),21/k,vertical*.42,horizontal/(label.length*.565+1.25));
   const visible=!!name&&fs*k>=(small?5.8:6.4)&&vertical*k>=9;
   const years=p?.nameStatus==='inferred'?'по отчеству':p?.name?lifespan(p):'';
   const line=visible&&years&&fs*k>=10&&vertical>=fs*2.35&&horizontal>fs*.49*years.length;
   const hue=shade(b,Math.max(.35,1-.092*(d-1)));
   const click=()=>choose(path,p);
   return <g className={'sector'+(name?' known':' blank')} key={path} {...(name?action(title,click):{'aria-hidden':true as const})}>
     <path d={wedge(start,stop,r,end)} fill={hue} fillOpacity={name?1:.24}
       stroke="#faf9f4" strokeOpacity=".8" strokeWidth={Math.min(1.7,.98*k)} vectorEffect="non-scaling-stroke"/>
     {visible&&<g className="sectorText" transform={'translate('+tx+' '+ty+') rotate('+(tangent?mid:(mid<0?mid+90:mid-90))+')'}>
       <text y={line?-fs*.43:0} fontSize={fs}>{label}</text>
       {line&&<text className="yr" y={fs*.74} fontSize={fs*.675}>{years}</text>}
     </g>}
   </g>
 }),[sectors,radii,k,tree,choose]);
 const parts=root.name.split(/[,(]/)[0].trim().split(' '),name=(parts.length>2?parts[0]+' '+parts.at(-1):parts.join(' '))+(root.hypothesis?' ?':'');
 const rootLabel=root.name+(root.hypothesis?' · '+hypothesisLabel(root):'');
 return <><svg className="fan" width={w} height={h} viewBox={'0 0 '+w+' '+h} onPointerDown={()=>tip(null)} onPointerLeave={()=>tip(null)}>
    <defs><clipPath id="crop"><rect x={-portrait/2} y={-portrait/2} width={portrait} height={portrait} rx={portrait*.11}/></clipPath></defs>
    <g transform={'translate('+x+' '+dy+') scale('+k+')'}>
      {list}
      {depth>0&&<LowerTree rows={rows} top={anchor} height={lower} zoom={k} width={w-20} choose={choose}/>}
      <g className="root" role="button" aria-label={rootLabel} tabIndex={0} onClick={()=>choose('',root)} onPointerMove={e=>enter(e,rootLabel)} onPointerLeave={()=>tip(null)} onKeyDown={e=>{if(e.key==='Enter'||e.key===' ')choose('',root)}}>
        <circle r={hole} fill="transparent"/>
        <g clipPath="url(#crop)">
          <rect x={-portrait/2} y={-portrait/2} width={portrait} height={portrait} fill="#dfdace"/>
          {!hasPortrait(root)?<text fontStyle="italic" fontSize={portrait*.46} fill="#534d42">{initials(root.name)}</text>:<Portrait p={root} side={portrait}/>}
        </g>
        <text y={nameY} fontSize={portrait*Math.min(.34,5.25/name.length)} fill="#27231f">{name}</text>
        <text y={dateY} className="yr" fill="#655f54" fontSize={portrait*.242}>{lifespan(root)}</text>
      </g>
    </g>
  </svg>{hint&&<div className="tip" style={{left:hint.x,top:hint.y}}>{hint.title}</div>}</>
}
