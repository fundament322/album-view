'use client';
import React,{useEffect,useRef,useState,useMemo} from 'react';
import {type Tree,type Person,who,byId,lifespan} from './model';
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
export function Zoom({view:v,move}:Camera){return <><div className="float group zoom">
  <button aria-label="Отдалить" onClick={()=>move(zoom(v,1/1.25))}><Minus/></button>
  <button title="Исходный масштаб" onClick={()=>move(home)}>{Math.round(v.k*100)}%</button>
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
const colors=[[202,179,147],[149,189,147],[140,176,201],[211,151,145]];
function shade(branch:number,opacity:number){
  return 'rgb('+colors[branch].map((c,i)=>Math.round(c*opacity+[249,248,241][i]*(1-opacity))).join(',')+')';
}
const fileURL=()=>'';
const short=(s:string,n:number)=>s.length<=n?s:s.slice(0,Math.max(1,n-1))+'…';
export function Fan({tree,focus,gens,choose,view,move}:{tree:Tree,focus:string,gens:number,choose:(path:string,p?:Person)=>void}&Camera){
  return <Surface label="Веер родословной" view={view} move={move}>{(w,h)=>
    <Drawing {...{w,h,tree,focus,gens,choose,view}}/>}</Surface>
}
function Drawing({w,h,tree,focus,gens,choose,view:v}:{w:number,h:number,tree:Tree,focus:string,gens:number,choose:(path:string,p?:Person)=>void,view:View}){
  const root=byId(tree,focus)!,small=w<740;
  const top=h<540?65:small?80:88,bottom=h<540?68:w<921?154:99,space=Math.max(143,h-top-bottom);
  const rows=useMemo(()=>descendants(tree,focus).slice(0,gens-1),[tree,focus,gens]);
  const depth=rows.length;
  const R=depth?Math.max(46,Math.min(w*.475,(space-56)/(1.11+.265*depth))):
    Math.max(70,Math.min(w*(small?.485:.456),space/1.245));
  const hole=Math.min(R*.245,Math.max(42,R*.116)),a=depth?90:103.5;
  const rr=Math.min(hole*.79,small?33:51);
  const titleY=rr+(R<120?14:23);
  const dateY=titleY+(R<120?14:22);
  const anchor=(lifespan(root)||focus===tree.root?dateY:titleY)+(R<120?8:12);
  const lower=Math.min(74*depth,Math.max(10,space-R-anchor));
  const y=top+(depth?(space+R-anchor-lower)/2:(space+R*.755)/2);
  const x=w/2,k=v.k,dy=h/2+v.y+(y-h/2)*k;
  const count=gens-1;
  const weights=Array.from({length:count},(_,i)=>[1.23,1.16,1.10,1.03,1,.95,.89,.82][i]||.7);
  const unit=(R-hole)/weights.reduce((a,b)=>a+b,0);
  const list=useMemo(()=>{
    const idx=new Map(tree.people.map(p=>[p.id,p]));
    let r=hole;
    const elements:React.ReactNode[]=[];
    let level:[string,Person|undefined][]=[['',root]];
    for(let d=1;d<=count;d++){
      const end=r+unit*weights[d-1],thick=end-r;
      const next:typeof level=[];
      const width=2*a/2**d;
      for(const [prev,child] of level)for(const bit of ['0','1']){
        const path=prev+bit;
        const person=idx.get((bit==='0'?child?.father:child?.mother)||'');
        const i=parseInt(path,2);
        if(d>8&&!person&&!child)continue;
        if(d<8||person)next.push([path,person]);
        const start=-a+i*width,mid=start+width/2,ring=(end+r)/2;
        const branch=d===1?(i?2:0):Math.floor(i/2**(d-2));
        const strength=(person?.name?1.06:d===1?.92:d===2?.79:d===3?.67:d===4?.57:d===5?.49:.38)+(d>3?.075*Math.sin(i*37+d):0);
        const title=person?.name||who(path);
        const [cx,cy]=polar(ring,mid);
        const len=ring*width*rad;
        const words=person?.name.split(" ")||[];
        const long=words.length>2?words[0]+" "+words.slice(-1)[0]:person?.name||who(path);
        const tangent=d<=2||(d===3&&len>thick&&!!person?.name);
        const label=person?.name&&k*(tangent?len:thick)<long.length*7+6?(person.nameStatus==="role"||words[0]==="Мать"?who(path):words[0]):long;
        const rotate=tangent?mid:(mid<0?mid+90:mid-90);
        const horizontal=tangent?len:thick,vertical=tangent?thick:len;
        const ratio=Math.min(1.75,Math.max(1,k));
        const size=Math.min((d===1?20:d===2?17:14)/ratio,vertical*.42,horizontal/(Math.min(18,label.length)*.61+1.25));
        const visible=size*k>=9.3&&(person?.name||d<=3||(d===4&&k>=1.8))&&vertical*k>=15;
        const secondary=person?.nameStatus==='inferred'?'по отчествам':person?.name?lifespan(person):'';
        const showYear=visible&&secondary&&vertical>size*2.35&&horizontal>size*.49*secondary.length;
        const add=false;
        const plusR=Math.min(10/ratio,vertical*.145);
        const offset=add?plusR*1.22:showYear?-size*.5:0;
        const enabled=!!person?.name;
        const click=()=>choose(path,person);
        elements.push(<g className="sector" key={path} tabIndex={enabled?0:-1} role="button"
          aria-label={(person?.name?'':'Имя неизвестно · ')+title+(d>1?' · '+(path[0]==='0'?'по отцу':'по матери'):'')}
          onClick={click} onKeyDown={e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();click()}}}>
          <title>{(person?.name?person.name+' · ':'Имя неизвестно · ')+who(path)+(d>1?(path[0]==='0'?' по отцу':' по матери'):'')}</title>
          <path d={wedge(start,start+width,r,end)} fill={shade(branch,strength)} stroke="#f9f8f2"
            strokeWidth={Math.min(1.4,d<=3?1.25:.84,len*k*.24)} vectorEffect="non-scaling-stroke"/>
          {(visible||add)&&<g className="sectorText" transform={'translate('+cx+' '+cy+') rotate('+rotate+')'}>
            {add&&<g transform={'translate(0 '+(visible?-size*.7:0)+')'}><circle r={plusR} fill="#ffffff85"/>
              <path d={'M-'+plusR*.45+' 0h'+plusR*.9+' M0 -'+plusR*.45+'v'+plusR*.9} stroke="#3b4039" strokeWidth={1.15/ratio}/></g>}
            {visible&&<text y={offset} fontSize={size}>{short(label,Math.floor(horizontal/size*1.6)-1)}</text>}
            {showYear&&<text y={size*.71} fontSize={size*.72} className="yr">{secondary}</text>}
          </g>}
        </g>);
      }
      r=end;level=next;
    }
    return elements;
  },[tree,root,count,hole,unit,k,a,choose]);
  return <svg className="fan" width={w} height={h} viewBox={'0 0 '+w+' '+h}>
    <defs><clipPath id="crop"><circle r={rr}/></clipPath></defs>
    <g transform={'translate('+(x+v.x)+' '+dy+') scale('+k+')'}>
      {list}
      {depth>0&&<LowerTree rows={rows} top={anchor} height={lower} zoom={k} width={w-20} choose={choose}/>}
      <g role="button" className="root" aria-label={root.name} tabIndex={0} onClick={()=>choose('',root)} onKeyDown={e=>{if(e.key==='Enter')choose('',root)}}>
        <circle r={rr+3} fill="#fbf9f2" stroke="#ac9c7866" strokeWidth={.9}/>
        <circle r={rr} fill="#364b41"/>
        {!root.photo?<text fontStyle="italic" fontSize={rr*1.1} y={1} fill="#fffaf0">{root.name.slice(0,1).toUpperCase()}</text>:
          <image clipPath="url(#crop)" x={-rr} y={-rr} width={2*rr} height={2*rr} href={fileURL()} preserveAspectRatio="xMidYMid slice"/>}
        <text y={titleY} fontSize={R<120?13:small?17:21} fill="#2c312d">{short(root.name.split(" ").length>2?root.name.split(" ")[0]+" "+root.name.split(" ").slice(-1)[0]:root.name,small?23:35)}</text>
        <text y={dateY} className="yr" fill="#74736b" fontSize={R<120?10:13}>{lifespan(root)}</text>
      </g>
    </g>
  </svg>
}
