import React from 'react';
import {ChevronDown,ChevronRight} from 'lucide-react';
import {type Tree,type Person,join,lifespan} from './model';
import {descendants,generation,role,type Branch} from './descent';

export function DescendantList({tree,person,open}:{tree:Tree,person:Person,open:(p:Person)=>void}){
  const rows=descendants(tree,person.id);
  if(!rows.length)return null;
  const total=rows.reduce((n,row)=>n+row.length,0);
  return <details key={person.id} className="lineage">
    <summary><span>Потомки · {total}</span><ChevronDown/></summary>
    {rows.map((row,i)=><section key={i}>
      <h3>{generation(i+1)} · {row.length}</h3>
      {row.map(({person:p,parent,tentative})=><button key={p.id} disabled={!p.name} onClick={()=>open(p)}>
        <span>{p.name||'Имя неизвестно'}<small>{join(role(p,i+1),tentative&&'предположительно',lifespan(p),
          i>0&&!!parent.name&&(parent.sex==='m'?'Отец — ':parent.sex==='f'?'Мать — ':'Родитель — ')+parent.name,
          p.nameStatus==='reading'&&'Имя требует сверки')}</small></span>
        {p.name&&<ChevronRight/>}
      </button>)}
    </section>)}
  </details>
}

// Coordinates are relative to the centre of the ancestor fan. Each row
// has its own width so a wide generation does not crowd its grandchildren.
export function LowerTree({rows,top,height,width,zoom,choose}:{
  rows:Branch[][],top:number,height:number,width:number,zoom:number,choose:(path:string,p?:Person)=>void
}){
  const step=Math.min(74, height/rows.length);
  const boxH=Math.min(50,step*.71);
  const prev=new Map<string,number>();
  const edges:React.ReactNode[]=[],nodes:React.ReactNode[]=[];
  rows.forEach((row,i)=>{
    const cell=Math.min(154,width/row.length);
    const boxW=cell*.935;
    const y=top+step*(i+1)-boxH/2;
    const start=i?y-step+boxH/2:top;
    const end=y-boxH/2;
    for(const [j,{person:p,parent,tentative}] of row.entries()){
      const x=cell*(j-(row.length-1)/2);
      const from=prev.get(parent.id)??0;
      prev.set(p.id,x);
      const mid=(start+end)/2;
      edges.push(<path key={p.id} strokeDasharray={p.tentativeParents?.includes(parent.id)?'4 3':undefined}
        d={'M'+from+' '+start+' C'+from+' '+mid+' '+x+' '+mid+' '+x+' '+end}/>);
      const kin=role(p,i+1),label=join(kin,tentative&&'предположительно',p.name||'Имя неизвестно',lifespan(p));
      const first=p.name?.split(' ')[0]||'?';
      const lines=boxH>=35&&boxW*zoom>=64;
      const font=Math.min(16,boxH*(lines?.38:.63),Math.max(13/zoom,boxW/(first.length*.6+.8)));
      const chars=Math.max(1,Math.floor((boxW/font-.5)/.6));
      const name=first.length<=chars?first:first.slice(0,Math.max(1,chars-1))+(chars>1?'…':'');
      const caption=kin+(tentative?' ?':'');
      const secondary=Math.min(12,boxH*.29,boxW/(caption.length*.61+1));
      const click=()=>{if(p.name)choose('',p)};
      nodes.push(<g key={p.id} className="branch" transform={'translate('+x+' '+y+')'}
        role={p.name?'button':'img'} aria-label={label} tabIndex={p.name?0:-1} onClick={click}
        onKeyDown={e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();click()}}}>
        <title>{label}</title>
        <rect x={-boxW/2} y={-boxH/2} width={boxW} height={boxH} rx={Math.min(14,boxH*.32)}
          fill={i%2?'#ecf2e9':'#dce9df'} stroke="#94b09e" strokeDasharray={tentative&&!lines?'4 3':undefined} vectorEffect="non-scaling-stroke"/>
        <text y={lines?-boxH*.15:0} fontSize={font} fill="#203f34">{name}</text>
        {lines&&<text className="yr" y={boxH*.23} fontSize={secondary} fill="#345546">{caption}</text>}
      </g>);
    }
  });
  return <g role="group" aria-label="Потомки">
    <g fill="none" stroke="#799787" strokeWidth={1.4} pointerEvents="none">{edges}</g>
    {nodes}
  </g>
}
