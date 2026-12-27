'use client';
import {Fragment, useEffect, useMemo, useRef, useState, type CSSProperties} from 'react';
import {Award, BookOpen, FileText, Flower2, Leaf, ScrollText, X} from 'lucide-react';
import {hypothesisLabel,byId, join, year, type Tree, type Item, type Person} from './model';
import {Portrait,hasPortrait} from './Portrait';
import {fileURL} from './fan';
import {coord} from './places';
import {relatives} from './kin';

type Props={tree:Tree,events:Item[],read:(e:Item)=>void,profile:(id:string)=>void};
const identified=(p:Person|undefined):p is Person=>!!p?.name;
const imageItem=(e:Item)=>e.file && e.mime!=='application/pdf';
const lines=(s:string)=>s.trim().split(/\n+/).filter(Boolean);
const dates=(s:string)=>s.match(/\b\d{4}\b/g)||[];
function short(p:Person) {
 const parts=p.name.split(' (')[0].split(' ');
 return parts.length===3&&/вич|вна|ична|ич$/.test(parts[1])?parts[0]+' '+parts[2]:p.name;
}
function Miniature({e,people}:{e:Item,people:Person[]}) {
 const subject=people.find(hasPortrait);
 if(!e.file&&subject)return <Portrait p={subject}/>;
 const file=imageItem(e)?e.file:'';
 if(file)return <img loading="lazy" decoding="async" alt="" src={fileURL(file)}/>;
 const Icon=e.file?FileText:/наград|орден|медал/i.test(e.title)?Award:e.id.startsWith('birth:')?Leaf:e.id.startsWith('death:')?Flower2:e.source?ScrollText:BookOpen;
 return <span className="tb-imprint"><Icon strokeWidth={1}/></span>;
}
export function Chronicle({tree,events,stories,read,profile,zoom}:Props&{stories:boolean,zoom:number}) {
 const scroller=useRef<HTMLDivElement>(null);
 useEffect(()=>{if(scroller.current)scroller.current.scrollTop=0},[stories]);
 const storiesList=useMemo(()=>{
  const list=events.filter(e=>!!(e.text.trim()||e.transcription.trim()||e.file));
  const included=new Set(list.flatMap(e=>e.people));
  for (const p of tree.people) if(p.name&&p.bio.trim()&&!included.has(p.id)){
   list.push({id:'bio:'+p.id,title:p.name,people:[p.id],date:p.birth,place:p.birthplace,text:p.bio,source:p.source,transcription:''});
  }
  return list.sort((a,b)=>Number(year(a.date)||9999)-Number(year(b.date)||9999));
 },[tree,events]);
 const visible=stories&&storiesList.length?storiesList:events;
 return <div ref={scroller} className="tb-chronicle" style={{'--tb-z':Math.max(.5,Math.min(3,zoom))} as CSSProperties}>
  <div className="tb-column">
   {!visible.length&&<p className="tb-quiet">В хронологии появятся даты и события из карточек семьи.</p>}
   {visible.map((e,i)=>{
    const people=e.people.map(id=>byId(tree,id)).filter(identified);
    const open=()=>e.id.startsWith('bio:')?profile(e.people[0]):read(e);
    const years=dates(e.date);
    const marked=years.length===2?years[0]+'–'+years[1]:year(e.date);
    const text=e.text.trim()||e.transcription.trim();
    const meta=join(e.date!==marked&&e.date,e.place);
    return <article className="tb-event" key={e.id}>
      <time>{marked?.replace('–','–\u200b')||'—'}</time>
      <button className="tb-picture" aria-label={'Открыть «'+e.title+'»'} onClick={open} style={{'--tb-tilt':([-1.8,1.05,-.65,1.25][i%4])+'deg'} as CSSProperties}>
        <Miniature e={e} people={people}/>
      </button>
      <div className="tb-description">
       <h2><button onClick={open}>{e.title}</button></h2>
       {(text||meta)&&<button className="tb-excerpt" onClick={open}>{meta&&<span>{meta}{text?' · ':''}</span>}{text}</button>}
       {people.length>0&&<div className="tb-people">
        <div>{people.slice(0,3).map(p=><button key={p.id} onClick={()=>profile(p.id)} className={'tb-portrait tb-'+p.sex} title={p.name} aria-label={p.name}>
          {hasPortrait(p)?<Portrait p={p}/>:short(p).split(' ').slice(0,2).map(s=>s[0]).join('')}
        </button>)}</div>
        <span>{people.slice(0,3).map((p,n)=><Fragment key={p.id}>{n>0?', ':''}<button onClick={()=>profile(p.id)}>{short(p)}</button></Fragment>)}{people.length>3&&<button className="tb-more" onClick={open}> и ещё {people.length-3}</button>}</span>
       </div>}
      </div>
    </article>
   })}
  </div>
 </div>;
}

function familyTitle(p?:Person){
 const words=p?.name.split(' (')[0].split(' ')||[];
 const surname=words.length>=2?words.at(-1)!:'';
 const stem=surname.match(/^([А-ЯЁ][а-яё-]+(?:ов|ев|ёв|ин|ын))а?$/)?.[1];
 return stem?'Семья '+stem+'ых':'История нашей семьи';
}
function locationSketch(tree:Tree,items:Item[]) {
 const names=Array.from(new Set(items.map(e=>e.place).filter(Boolean)));
 const spots=names.flatMap(name=>{
  const c=coord(tree,name);return c?[{name,x:c[1],y:c[0]}]:[];
 });
 if(spots.length<2)return null;
 const xs=spots.map(e=>e.x),ys=spots.map(e=>e.y);
 const xmid=(Math.max(...xs)+Math.min(...xs))/2,ymid=(Math.max(...ys)+Math.min(...ys))/2;
 const aspect=Math.cos(ymid*Math.PI/180);
 const factor=Math.min(430/Math.max(.001,(Math.max(...xs)-Math.min(...xs))*aspect),225/Math.max(.001,Math.max(...ys)-Math.min(...ys)));
 const placed:{name:string,x:number,y:number}[]=[];
 for(const spot of spots){
  const x=320+(spot.x-xmid)*aspect*factor, y=145-(spot.y-ymid)*factor;
  if(spot.name.length>27||placed.some(p=>Math.abs(p.x-x)<Math.max(p.name.length,spot.name.length)*9+32&&Math.abs(p.y-y)<50))continue;
  placed.push({...spot,x,y});
 }
 if(placed.length<2)return null;
 return <figure className="tb-cartograph">
  <svg viewBox="0 0 640 310" role="img" aria-label="Схема расположения семейных мест">
    <g fill="#eaf0ef" stroke="#718980" strokeWidth=".8" opacity=".8">
      {Array.from({length:60},(_,i)=>{
        const x=20+(i*137)%595,y=20+(i*31+i*i)%265;
        if(placed.some(p=>Math.abs(x-p.x)<115&&Math.abs(y-p.y)<35))return null;
        return <path key={i} transform={'translate('+x+' '+y+')'} d="M0 5v-6 M0 -10l-3 6h1L-5 0Q0 3 5 0L2 -4h1Z"/>;
      })}
    </g>
    {placed.map(({x,y,name})=><g key={name} transform={'translate('+x+' '+y+')'}>
      <circle r="5.8" fill="white" stroke="#655d52" strokeWidth=".8"/><circle r="3.5" fill="#795847"/>
      <text x={x>320?-10:10} y="6" textAnchor={x>320?'end':'start'} fontSize="18" stroke="#fff" strokeWidth="5" paintOrder="stroke" fill="#273c3b">{name}</text>
    </g>)}
    <g transform="translate(591 259)" stroke="#344b49" strokeWidth=".9">
      <circle r="16" strokeWidth=".7" fill="none"/><circle r="13" strokeWidth=".5" fill="none"/>
      {[0,90,180,270].map(a=><g key={a} transform={'rotate('+a+')'}><path d="M0 0L-4 -4L0 -22L4 -4Z" fill="#fff"/><path d="M0 0V-22L4 -4Z" fill="#344b49"/></g>)}
      <text y="-27" stroke="none" fill="#344b49" textAnchor="middle" fontSize="14">С</text>
    </g>
  </svg>
  <figcaption>Места из семейных записей</figcaption>
 </figure>
}
type Chapter={title:string,period:string,kind:'story'|'index'|'preface'|'references',person?:Person,items:Item[]};
function chaptersOf(tree:Tree,events:Item[]){
 const groups=new Map<string,Item[]>(),sources:string[]=[],chapters:Chapter[]=[];
 const remember=(s:string)=>{if(s&&!sources.includes(s))sources.push(s)};
 if(tree.intro?.trim())chapters.push({kind:'preface',title:'Предисловие',period:'',items:[]});
 const eligible=events.filter(e=>!e.omitFromBook&&!e.id.includes(':'));
 for(const e of eligible){
  const id=e.people.find(id=>byId(tree,id)?.name)||'';
  if(!groups.has(id))groups.set(id,[]);
  groups.get(id)!.push(e);
 }
 for(const p of tree.people) if(p.name&&p.bio.trim()&&!groups.has(p.id))groups.set(p.id,[]);
 const stories:Chapter[]=[];
 for(const [id,items] of groups){
  const person=byId(tree,id);
  const years=Array.from(new Set([person?.birth||'',person?.death||'',...items.map(e=>e.date)].flatMap(dates))).sort();
  const period=years.length>1?years[0]+'–'+years.at(-1):years[0]||'';
  const title=items.length===1&&items[0].title?items[0].title:person?.name||'Семейные документы';
  stories.push({kind:'story',person,title,period,items});
 }
 stories.sort((a,b)=>(a.period||'9999').slice(0,4).localeCompare((b.period||'9999').slice(0,4)));
 for(const ch of stories){if(ch.person)remember(ch.person.source);for(const e of ch.items)remember(e.source)}
 chapters.push(...stories,{kind:'index',title:'Именной указатель',period:'',items:[]});
 for(const p of tree.people)if(p.name)remember(p.source);
 if(sources.length)chapters.push({kind:'references',title:'Источники',period:'',items:[]});
 return {chapters,sources,stories};
}
function SourceText({s}:{s:string}){
 const pattern=/(https?:\/\/[^\s]+)/gi;
 return <>{s.split(pattern).map((a,i)=>i%2?<a key={i} href={a} rel="noreferrer" target="_blank">{a.split('/')[2]}</a>:a)}</>;
}
export function FamilyBook({tree,events,read,profile,relation}:Props&{relation:(p:Person)=>string}){
 const pane=useRef<HTMLDivElement>(null),[active,mark]=useState(0),[opened,open]=useState(false);
 const {chapters,sources,stories}=useMemo(()=>chaptersOf(tree,events),[tree,events]);
 const sketch=useMemo(()=>locationSketch(tree,events.filter(e=>!e.omitFromBook)),[tree,events]);
 const title=familyTitle(byId(tree,tree.root));
 function jump(i:number,id?:string){
  open(false);
  const el=document.getElementById(id||'tb-ch-'+i);
  if(!el||!pane.current)return;
  const motion=window.matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth';
  const y=el.getBoundingClientRect().top-pane.current.getBoundingClientRect().top+pane.current.scrollTop;
  pane.current.scrollTo({top:i===0&&!id?0:y-85,behavior:motion});
  mark(i);
 }
 useEffect(()=>{
  const box=pane.current!;let raf=0;
  function follow(){
   const top=box.getBoundingClientRect().top+Math.min(box.clientHeight*.35,210);
   const blocks=box.querySelectorAll<HTMLElement>('.tb-section');let current=0;
   blocks.forEach((s,i)=>{if(s.getBoundingClientRect().top<=top)current=i});
   mark(box.scrollHeight-box.scrollTop-box.clientHeight<3?Math.max(0,blocks.length-1):current);
  }
  function scroll(){cancelAnimationFrame(raf);raf=requestAnimationFrame(follow)}
  function key(e:KeyboardEvent){if(e.key==='Escape')open(false)}
  box.addEventListener('scroll',scroll);window.addEventListener('resize',scroll);window.addEventListener('keydown',key);
  return ()=>{cancelAnimationFrame(raf);box.removeEventListener('scroll',scroll);window.removeEventListener('resize',scroll);window.removeEventListener('keydown',key)};
 },[]);
 const note=(s:string)=>{
  const n=sources.indexOf(s);
  return n>=0?<sup><button className="tb-link" aria-label={'Источник '+(n+1)} onClick={()=>jump(chapters.length-1,'tb-note-'+n)}>{n+1}</button></sup>:null;
 };
 const personLink=(p:Person)=><button className="tb-link" onClick={()=>profile(p.id)}>{p.name}{p.hypothesis?' ?':''}</button>;
 return <div className="tb-reader">
  <div ref={pane} className="tb-scroll">
   <article className="tb-book">
    <h1>{title}</h1>
    {chapters.map((ch,i)=>{
     const p=ch.person;
     const n=stories.indexOf(ch);
     return <section className="tb-section" id={'tb-ch-'+i} key={i}>
      {ch.kind==='story'&&<div className="tb-chapterline">{join('Глава '+(n+1),ch.period)}</div>}
      <h2>{ch.title}</h2>
      {ch.kind==='preface'&&lines(tree.intro||'').map((s,k)=><p key={k}>{s}</p>)}
      {ch.kind==='story'&&<>
       {p&&<>{ch.title!==p.name&&<p>{personLink(p)}{note(p.source)}</p>}
         {lines(p.bio).map((v,k)=><p key={k}>{v}{k===0&&ch.title===p.name&&note(p.source)}</p>)}
         {hasPortrait(p)&&<figure className="tb-photo"><button className="tb-art" onClick={()=>profile(p.id)}><Portrait p={p} alt={p.name}/></button><figcaption>{p.name}</figcaption></figure>}
       </>}
       {ch.items.map(e=><Fragment key={e.id}>
        {ch.title!==e.title&&<h3><button className="tb-link" onClick={()=>read(e)}>{e.title}</button></h3>}
        {(e.date||e.place)&&<div className="tb-dateline">{join(e.date,e.place)}{note(e.source)}</div>}
        {lines(e.text).filter(s=>!p?.bio.includes(s)).map((s,k)=><p key={k}>{s}</p>)}
        {imageItem(e)?<figure>
         <button className="tb-art" onClick={()=>read(e)}><img src={fileURL(e.file!)} alt={e.title}/></button>
         <figcaption>{e.title}{!e.date&&!e.place&&note(e.source)}</figcaption>
        </figure>:<div className="tb-source-link"><button className="tb-link" onClick={()=>read(e)}>{e.file?'Открыть PDF':'Открыть запись'}</button>{!e.date&&!e.place&&note(e.source)}</div>}
        {e.transcription&&e.transcription.trim()!==e.text.trim()&&<blockquote>{e.transcription}</blockquote>}
        {e.people.filter(id=>p?.id!==id).map(id=>byId(tree,id)).filter(identified).map(x=><div key={x.id} className="tb-mention">{personLink(x)} · {relation(x)}</div>)}
       </Fragment>)}
       {n===0&&sketch}
      </>}
      {ch.kind==='index'&&<>
       {!stories.length&&sketch}
       {tree.people.filter(identified).slice().sort((a,b)=>a.name.localeCompare(b.name,'ru')).map(x=>{
        const linked=stories.findIndex(t=>t.person?.id===x.id||t.items.some(e=>e.people.includes(x.id)));
        return <div key={x.id} className="tb-record">
         <h3>{personLink(x)}{note(x.source)}</h3>
         <div className="tb-mention">{join(relation(x),hypothesisLabel(x),x.nameStatus==='reading'&&'Имя требует сверки',x.nameStatus==='inferred'&&'Имя по отчествам детей',x.nameStatus==='role'&&'Имя неизвестно')}</div>
         {(x.birth||x.birthplace)&&<div>{join('Рождение',x.birth,x.birthplace)}</div>}
         {(x.death||x.deathplace)&&<div>{join('Смерть',x.death,x.deathplace)}</div>}
         {relatives(tree,x).map(([label,r])=><div key={r.id}>{label} · {personLink(r)}</div>)}
         {linked>=0&&<div className="tb-mention"><button className="tb-link" onClick={()=>jump(chapters.indexOf(stories[linked]))}>Глава {linked+1} · {stories[linked].title}</button></div>}
        </div>
       })}
      </>}
      {ch.kind==='references'&&<ol className="tb-sources">{sources.map((s,k)=><li key={k} id={'tb-note-'+k}><SourceText s={s}/></li>)}</ol>}
     </section>
    })}
   </article>
  </div>
  <button className="tb-ruler" aria-label="Оглавление" title="Оглавление" aria-expanded={opened} onClick={()=>open(!opened)}>
    {chapters.slice(0,28).map((_c,i)=><i key={i} className={Math.floor(active*Math.min(28,chapters.length)/chapters.length)===i?'tb-current':''}/>)}
  </button>
  {opened&&<><button className="tb-curtain" aria-label="Закрыть оглавление" onClick={()=>open(false)}/>
   <div className="tb-menu" role="dialog" aria-label="Оглавление">
    <div><h2>Оглавление</h2><button aria-label="Закрыть" onClick={()=>open(false)}><X/></button></div>
    {chapters.map((ch,i)=><button key={i} aria-current={active===i?'location':undefined} onClick={()=>jump(i)}><i>{ch.kind==='story'?stories.indexOf(ch)+1:'·'}</i><span>{ch.title}</span></button>)}
   </div></>}
 </div>
}
