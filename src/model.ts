export type Person={
  hypothesis?:'parent'|'surname', nameStatus?:'role'|'inferred'|'reading', id:string, name:string, sex:'m'|'f'|'',
  tentativeParents?:string[],firstWife?:string,
  father?:string,mother?:string,siblings:string[],halfSiblings:string[],partners:string[],stepParents?:string[],
  photo?:string,photoOriginal?:boolean,photoExtras?:string[],photoFrame?:[number,number,number,number,number],birth:string,death:string,
  birthplace:string,deathplace:string,bio:string,source:string,notes:string
};
export type Item={
  id:string,title:string,date:string,place:string,text:string,people:string[],
  file?:string,mime?:string,omitFromBook?:boolean,source:string,transcription:string
};
export type Tree={
 root:string,people:Person[],items:Item[],coords:Record<string,[number,number]>,intro?:string,
 kinshipVersion?:number,regions?:Record<string,{label:string,x:number,y:number,w:number,h:number}[]>
};
export function normalize(tree:Tree){
 if (!tree.people?.some(p=>p.id===tree.root)) throw Error('Не удалось открыть дерево.');
 return {...tree, intro:tree.intro||'',coords:tree.coords||{},
    people:tree.people.map(p=>Object.assign({bio:'',source:'',birthplace:'',notes:'',deathplace:'',birth:'',death:'',siblings:[],halfSiblings:[],partners:[]},p)),
    items:(tree.items||[]).map(e=>Object.assign({title:'',people:[],text:'',date:'',place:'',source:'',transcription:''},e))};
}
export type Parent='father'|'mother';
export const join=(...ss:(string|undefined|false)[])=>ss.filter(Boolean).join(' · ');

export function hypothesisLabel(p?:Person){
  if(p?.hypothesis==='parent')return 'Предположительно';
  if(p?.hypothesis==='surname')return 'Фамилия указана предположительно';
  return '';
}
export const year=(d:string)=>d.match(/\d{3,4}/)?.[0]||'';
export const lifespan=(p:Person)=>p.death?(year(p.birth)||'?')+' – '+(year(p.death)||'?'):year(p.birth)?'р. '+year(p.birth):'';
export const plural=(n:number,s:string[])=>s[(n%100>=11&&n%100<=14)?2:n%10===1?0:n%10>=2&&n%10<=4?1:2];
export const genWord=(n:number)=>plural(n,['поколение','поколения','поколений']);
export const byId=(t:Tree,id?:string)=>t.people.find(x=>x.id===id);
export function eventList(t:Tree){
  const events=[...t.items];
  for(const p of t.people)for(const kind of ['birth','death'] as const){
    const place=kind==='birth'?p.birthplace:p.deathplace;
    if(p.name&&(p[kind]||place))events.push({id:kind+':'+p.id,title:(kind==='birth'?'Рождение':'Смерть')+' · '+p.name,
      date:p[kind],place,text:'',people:[p.id],transcription:'',source:p.source});
  }
  function time(d:string){
    const y=year(d)||'9999',parts=d.split(/[./-]/);
    return y.padStart(4,'0')+(parts.length===3?parts[1].padStart(2,'0')+(parts[0]===y?parts[2]:parts[0]).padStart(2,'0'):'0000');
  }
  return events.sort((a,b)=>time(a.date).localeCompare(time(b.date)));
}
