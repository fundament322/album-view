import type {Person,Tree} from './model';

export type Limb={
 person:Person, path:string, mass:number,
 parents:[Limb|null,Limb|null],
};
export type Pedigree={root:Limb,levels:Person[][]};
export type Sector={path:string,start:number,end:number,person?:Person,child:Person};

// Expand real links only. A shared ancestor can appear on both sides, but
// the same subtree at a given depth is expanded once, including in the list.
export function ancestry(tree:Tree,center:string):Pedigree{
 const index=new Map(tree.people.map(p=>[p.id,p]));
 const levels:Person[][]=[];
 const seen=new Map<string,Limb|null>();
 const build=(id:string|undefined,path:string):Limb|null=>{
   const person=id?index.get(id):undefined;
   if(!person)return null;
   const d=path.length,key=d+'-'+id;
   if(seen.has(key))return seen.get(key)?{person,path,mass:1,parents:[null,null]}:null;
   const father=build(person.father,path+'0');
   const mother=build(person.mother,path+'1');
   // Unnamed links can connect known people. An empty shared slot by
   // itself is not evidence of another recorded generation.
   if(!person.name.trim()&&!father&&!mother){seen.set(key,null);return null}
   const node:Limb={person,path,parents:[father,mother],mass:Math.max(1,(father?.mass||0)+(mother?.mass||0))};
   seen.set(key,node);
   (levels[d]??=[]).push(person);
   return node
 };
 const root=build(center,'');
 if(!root)throw Error('Выбери человека в центре дерева.');
 return {root,levels}
}

// Preserve four family quadrants. Allocate space within a quadrant according
// to the actual branches so that a single long line stays readable at any depth.
export function fanSectors(root:Limb,half:number){
 const result:Sector[]=[];
 const visit=(node:Limb,start:number,end:number)=>{
   const [father,mother]=node.parents;
   if(!father&&!mother)return;
   const d=node.path.length+1;
   let portion=.5;
   if(d>2){
     const x=father?.mass??0,y=mother?.mass??0;
     if(x&&y)portion=x/(x+y);
     else if(x||y){
       const gap=d<=4?.27:0;
       portion=x?1-gap:gap;
     }
   }
   const middle=start+(end-start)*portion;
   for(const i of [0,1] as const){
     const left=i?middle:start,right=i?end:middle,p=node.parents[i];
     if(right<=left)continue;
     result.push({start:left,end:right,path:node.path+i,person:p?.person,child:node.person});
     if(p)visit(p,left,right)
   }
 };
 visit(root,-half,half);
 return result
}
