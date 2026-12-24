export type Person={id:string,name:string,sex:'m'|'f'|'',siblings:string[],halfSiblings:string[],partners:string[],father?:string,mother?:string,birth:string,death:string,photo?:string,nameStatus?:string};
export type Tree={root:string,people:Person[]};
export const treeSchema={parse(t){if(!Array.isArray(t?.people)||!t.people.some(p=>p.id===t.root)||!Array.isArray(t.items))throw Error('format');return t}};
export const join=(...ss:(string|undefined|false)[])=>ss.filter(Boolean).join(' · ');
export const year=(d:string)=>d.match(/\d{3,4}/)?.[0]||'';
export const lifespan=(p:Person)=>p.death?(year(p.birth)||'?')+' – '+(year(p.death)||'?'):year(p.birth)?'р. '+year(p.birth):'';
export const plural=(n:number,s:string[])=>s[(n%100>=11&&n%100<=14)?2:n%10===1?0:n%10>=2&&n%10<=4?1:2];
export const genWord=(n:number)=>plural(n,['поколение','поколения','поколений']);
export const who=(path:string)=>{
  if(!path)return 'В центре';
  const male=path.endsWith('0');
  if(path.length===1)return male?'Папа':'Мама';
  if(path.length>4)return (male?'Предок':'Прародительница')+' · '+(path.length+1)+' поколение';
  const s='пра'.repeat(path.length-2)+(male?'дедушка':'бабушка');
  return s.charAt(0).toUpperCase()+s.slice(1);
};
export const byId=(t:Tree,id?:string)=>t.people.find(x=>x.id===id);
