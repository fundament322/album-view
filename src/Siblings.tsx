'use client';
import {useEffect,useRef,useState,type ReactNode} from 'react';
import {ChevronLeft,ChevronRight,LocateFixed} from 'lucide-react';
import type {Tree,Person} from './model';
import {year} from './model';
import {siblingsOf} from './kin';
import {Portrait,hasPortrait} from './Portrait';

type Props={tree:Tree,person:Person,profile:(id:string)=>void,mount:(id:string)=>void};
function short(p:Person){
 const parts=p.name.split(' (')[0].trim().split(/\s+/);
 return parts.length===3&&/вич$|вна$|ична$/.test(parts[1])?parts[0]+' '+parts[2]:parts.join(' ');
}
function Row({entries,profile,mount}:{entries:[string,Person][]}&Pick<Props,'profile'|'mount'>){
 const list=useRef<HTMLDivElement>(null);
 const [edges,mark]=useState(0);
 useEffect(()=>{
  const el=list.current!;
  const measure=()=>mark((el.scrollLeft>2?1:0)|(el.scrollWidth-el.scrollLeft-el.clientWidth>2?2:0));
  const observer=new ResizeObserver(measure);
  observer.observe(el);
  for(const node of el.children)observer.observe(node);
  el.addEventListener('scroll',measure);
  measure();
  return ()=>{observer.disconnect();el.removeEventListener('scroll',measure)};
 },[entries.length]);
 function scroll(dir:number){
  const el=list.current!;
  el.scrollBy({left:dir*Math.max(160,el.clientWidth-48),behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
 }
 return <div className={'sibRow'+(edges?' overflowing':'')} role="group" aria-label={'Братья и сёстры, всего '+entries.length}>
   {edges!==0&&<button type="button" className="sibArrow" disabled={!(edges&1)} aria-label="Предыдущие братья и сёстры" onClick={()=>scroll(-1)}><ChevronLeft/></button>}
   <div className="sibScroll" ref={list}>
    {entries.map(([label,p])=>{
      const name=short(p), role=label.replace('Единоутробный брат','Брат по матери').replace('Единоутробная сестра','Сестра по матери').replace('Единокровный брат','Брат по отцу').replace('Единокровная сестра','Сестра по отцу');
      return <div className="sibCard" key={p.id}>
       <button type="button" className="sibOpen" aria-label={role+' · '+p.name} title={p.name} onClick={()=>profile(p.id)}>
        <span className={'sibAvatar '+p.sex}>{hasPortrait(p)?<Portrait p={p}/>:name[0]}</span>
        <span className="sibText"><b>{name}</b><small>{role}{year(p.birth)&&' · '+year(p.birth)}</small></span>
       </button>
       <button type="button" className="sibCenter" title="В центр дерева" aria-label={'В центр дерева · '+p.name} onClick={()=>mount(p.id)}><LocateFixed/></button>
      </div>
    })}
   </div>
   {edges!==0&&<button type="button" className="sibArrow" disabled={!(edges&2)} aria-label="Следующие братья и сёстры" onClick={()=>scroll(1)}><ChevronRight/></button>}
 </div>
}
export function TreeFamily({children,tree,person,profile,mount}:Props&{children:ReactNode}){
 const entries=siblingsOf(tree,person);
 if(!entries.length)return <>{children}</>;
 const kids=tree.people.some(x=>x.mother===person.id||x.father===person.id);
 return <>
  <div className={'sibStage'+(kids?' withKids':'')}>{children}</div>
  <div className="sibDock"><Row key={person.id} {...{entries,profile,mount}}/></div>
 </>;
}
export function CardSiblings({tree,person,profile,mount}:Props){
 const entries=siblingsOf(tree,person);
 if(!entries.length)return null;
 return <div className="sibInCard"><Row key={person.id} {...{entries,profile,mount}}/></div>;
}
