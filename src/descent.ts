import type {Person,Tree} from './model';

export type Branch = {person:Person,parent:Person,tentative?:boolean};

// Group by generation and keep siblings together. If lines rejoin, show
// the shared descendant once, on a shortest path from the chosen person.
export function descendants(tree:Tree,focus:string):Branch[][] {
  const root=tree.people.find(p=>p.id===focus);
  if(!root)return [];
  const children=new Map<string,Person[]>();
  for(const p of tree.people)for(const id of [p.father,p.mother]){
    if(!id)continue;
    if(!children.has(id))children.set(id,[]);
    children.get(id)!.push(p);
  }
  const seen=new Set([focus]),rows:Branch[][]=[];
  const tentativePaths=new Set<string>();
  let parents=[root];
  while(parents.length){
    const row:Branch[]=[];
    for(const parent of parents)for(const person of children.get(parent.id)||[]){
      if(seen.has(person.id))continue;
      seen.add(person.id);
      const tentative=tentativePaths.has(parent.id)||!!person.tentativeParents?.includes(parent.id);
      if(tentative)tentativePaths.add(person.id);
      row.push({person,parent,tentative});
    }
    if(!row.length)break;
    rows.push(row);
    parents=row.map(b=>b.person);
  }
  return rows;
}

export function generation(d:number){
  if(d===1)return 'Дети';
  if(d===2)return 'Внуки';
  if(d<=5)return 'Пра'+'пра'.repeat(d-3)+'внуки';
  return 'Потомки через '+d+' поколений';
}

export function role(p:Person,d:number){
  if(!p.sex)return d===1?'Ребёнок':'Потомок';
  if(d===1)return p.sex==='m'?'Сын':'Дочь';
  if(d>5)return 'Через '+d+' поколений';
  const word='пра'.repeat(d-2)+(p.sex==='m'?'внук':'внучка');
  return word[0].toUpperCase()+word.slice(1);
}
