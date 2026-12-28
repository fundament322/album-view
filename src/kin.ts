import type {Person,Tree} from './model';

type Kind='up'|'down'|'sibling'|'family';
type Edge={to:Person,kind:Kind,label:string,tentative?:boolean};
export type Relation={label:string,path:string[],indirect?:boolean};
const gender=(p:Person,m:string,f:string,unknown='Родственник')=>p.sex==='f'?f:p.sex==='m'?m:unknown;
const cap=(s:string)=>s.charAt(0).toUpperCase()+s.slice(1);

// A doubtful parent link qualifies this route, not the person's identity or marriage.
// A personal parent hypothesis already has a separate badge in the profile.
const qualify=(p:Person,label:string,tentative?:boolean)=>
  tentative&&p.hypothesis!=='parent'?label+' · предположительно':label;

function sibling(a:Person,b:Person){
  const mother=a.mother&&a.mother===b.mother,father=a.father&&a.father===b.father;
  const half=a.halfSiblings.includes(b.id)||b.halfSiblings.includes(a.id);
  if(!mother&&!father){
    if(half)return gender(b,'Неполнородный брат','Неполнородная сестра','Брат или сестра по одному родителю');
    if(!a.siblings.includes(b.id)&&!b.siblings.includes(a.id))return '';
  }
  if(mother&&!father&&(half||a.father&&b.father))
    return gender(b,'Единоутробный брат','Единоутробная сестра','Брат или сестра по матери');
  if(father&&!mother&&(half||a.mother&&b.mother))
    return gender(b,'Единокровный брат','Единокровная сестра','Брат или сестра по отцу');
  return gender(b,'Брат','Сестра','Брат или сестра');
}

function neighbors(t:Tree,p:Person):Edge[]{
  const edges:Edge[]=[];
  const coParents=new Map<string,number>();
  for(const child of t.people){
    const other=child.father===p.id?child.mother:child.mother===p.id?child.father:undefined;
    if(other&&!child.tentativeParents?.includes(p.id)&&!child.tentativeParents?.includes(other))
      coParents.set(other,(coParents.get(other)||0)+1);
  }
  for(const to of t.people){
    if(to.id===p.id)continue;
    if(to.id===p.father||to.id===p.mother){
      edges.push({to,kind:'up',label:to.id===p.father?'Отец':'Мать',tentative:p.tentativeParents?.includes(to.id)});
    }else if(to.father===p.id||to.mother===p.id){
      edges.push({to,kind:'down',label:gender(to,'Сын','Дочь','Ребёнок'),tentative:to.tentativeParents?.includes(p.id)});
    }else{
      const label=sibling(p,to),children=coParents.get(to.id);
      if(label){
        const shared=[p.father,p.mother].filter((id):id is string=>!!id&&(id===to.mother||id===to.father));
        const tentative=shared.length>0&&!p.siblings.includes(to.id)&&!to.siblings.includes(p.id)&&
          shared.every(id=>p.tentativeParents?.includes(id)||to.tentativeParents?.includes(id));
        edges.push({to,kind:'sibling',label,tentative});
      }
      // Only explicit step-relations are shown. They never enter blood paths.
      else if(p.stepParents?.includes(to.id))
        edges.push({to,kind:'family',label:gender(to,'Отчим','Мачеха','Мачеха или отчим')});
      else if(to.stepParents?.includes(p.id))
        edges.push({to,kind:'family',label:gender(to,'Пасынок','Падчерица','Пасынок или падчерица')});
      else if(p.partners.includes(to.id)||to.partners.includes(p.id))
        edges.push({to,kind:'family',label:p.firstWife===to.id?'Первая жена':to.firstWife===p.id?'Муж':
          gender(to,'Партнёр','Партнёрша','Партнёр')});
      else if(children)edges.push({to,kind:'family',label:gender(to,'Отец','Мать','Родитель')+(children===1?' общего ребёнка':' общих детей')});
    }
  }
  const order={up:0,sibling:1,down:2,family:3};
  return edges.sort((a,b)=>order[a.kind]-order[b.kind]);
}

export function siblingsOf(t:Tree,p:Person):[string,Person][]{
  const result=new Map<string,[string,Person]>();
  for(const {to,kind,label,tentative} of neighbors(t,p)){
    if(kind==='sibling'&&to.name.trim())result.set(to.id,[qualify(to,label,tentative),to]);
  }
  return [...result.values()];
}

export function relatives(t:Tree,p:Person):[string,Person][]{
  return neighbors(t,p).filter(e=>e.to.name).map(e=>[qualify(e.to,e.label,e.tentative),e.to]);
}

// Count generations on both sides of the common ancestor. A sibling step
// represents one generation up and one down, even with unnamed parents.
function bloodLabel(p:Person,up:number,down:number,side:string){
  const pra=(count:number)=>'пра'.repeat(Math.max(0,count));
  if(!down)return cap(pra(up-2)+gender(p,'дедушка','бабушка','предок'))+side;
  if(!up)return cap(pra(down-2)+gender(p,'внук','внучка','потомок'));
  const degree=Math.min(up,down),gap=Math.abs(up-down);
  if(degree===1){
    if(!gap)return gender(p,'Брат','Сестра','Брат или сестра');
    if(up>down){
      if(gap===1)return gender(p,'Дядя','Тётя')+side;
      return gender(p,'Двоюродный '+pra(gap-2)+'дедушка','Двоюродная '+pra(gap-2)+'бабушка')+side;
    }
    if(gap===1)return gender(p,'Племянник','Племянница');
    return cap(pra(gap-2)+gender(p,'внучатый племянник','внучатая племянница'));
  }
  const prefix=['','','Двоюродн','Троюродн','Четвероюродн','Пятиюродн','Шестиюродн'][degree];
  if(!prefix)return 'Общие предки'+side;
  if(!gap)return gender(p,prefix+'ый брат',prefix+'ая сестра')+side;
  if(gap===1)return (up>down?gender(p,prefix+'ый дядя',prefix+'ая тётя'):gender(p,prefix+'ый племянник',prefix+'ая племянница'))+side;
  return 'Общие предки'+side;
}

export function kinship(t:Tree,focus:string){
  const result=new Map<string,Relation>();
  const root=t.people.find(p=>p.id===focus);
  if(!root)return result;
  result.set(focus,{label:'В центре',path:[focus]});
  const links=new Map(t.people.map(p=>[p.id,neighbors(t,p)]));
  // Blood paths may ascend, cross one sibling link and descend. Never
  // ascend via a child to reach an unrelated parent or their ancestors.
  const queue=[{id:focus,up:0,down:0,path:[focus],tentative:false}];
  for(let i=0;i<queue.length;i++){
    const {id,up,down,path}=queue[i];
    for(const edge of links.get(id)||[]){
      const {to,kind}=edge;
      if(kind==='family'||down&&kind!=='down'||result.has(to.id))continue;
      const a=up+Number(kind!=='down'),b=down+Number(kind!=='up');
      const route=[...path,to.id];
      const side=route[1]===root.father?' по отцу':route[1]===root.mother?' по матери':'';
      const label=path.length===1?edge.label:bloodLabel(to,a,b,side);
      const tentative=queue[i].tentative||!!edge.tentative;
      result.set(to.id,{label:qualify(to,label,tentative),path:route});
      queue.push({id:to.id,up:a,down:b,path:route,tentative});
    }
  }
  // Also expose paths through co-parents or partners without asserting
  // a marriage, blood relationship, or any unrecorded parent.
  const paths=[[focus]],seen=new Set([focus]);
  for(let i=0;i<paths.length;i++){
    const path=paths[i];
    for(const edge of links.get(path[path.length-1])||[]){
      const {to}=edge;
      if(seen.has(to.id))continue;
      seen.add(to.id);
      const route=[...path,to.id];
      paths.push(route);
      if(result.has(to.id))continue;
      const indirect=path.length>1;
      result.set(to.id,{label:indirect?'Связь через семью':edge.label,path:route,indirect});
    }
  }
  return result;
}
