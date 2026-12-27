'use client';
import {ancestry} from './ancestry';
import {TreeFamily,CardSiblings} from './Siblings';
import {kinship,relatives} from './kin';
import {ArchiveView,Reader} from './ArchiveView';
import {Chronicle,FamilyBook} from './TimeBook';
import {FileText,GitFork,Minus,ChartPie,Calendar,Link2,Scan} from 'lucide-react';
import {useEffect,useMemo,useRef,useState,Fragment} from 'react';
import {Archive,BookOpen,CalendarDays,Check,ChevronDown,ChevronLeft,ChevronRight,Layers,List,MapPin,Network,Plus,Search,Users,X,Info,House} from 'lucide-react';
import {hypothesisLabel,byId,eventList,genWord,join,lifespan,plural,normalize,year,type Tree,type Item,type Person} from './model';
import {DescendantList} from './descendants';
import {Fan,home,Zoom} from './fan';
import {Places,coord,nearbyPlaces} from './places';
import {fileURL,initials} from './assets';
import {Portrait,hasPortrait,MorePortraits} from './Portrait';
type Panel={type:'person'|'search'|'item'|'place'|'places'|'help'|'history',id?:string};
export function Avatar({p}:{p:Person}){return <span className={'avatar '+p.sex}>{hasPortrait(p)?<Portrait p={p}/>:initials(p.name)}</span>}
export function Preview({e}:{e:Item}){
 return e.mime==='application/pdf'?<span className="pdf"><FileText/>PDF</span>:e.file?<img loading="lazy" src={fileURL(e.file)} alt={e.title}/>:<FileText/>
}
const pages=['Дерево','Архив','Хронология','Места','Книга'];
const icons=[Network,Archive,CalendarDays,MapPin,BookOpen];
const url='https?://[^\\s]+';
function Sources({value}:{value:string}){return <div className="source">{value.split(new RegExp('('+url+')','g')).map((s,i)=>/^https?:\/\//.test(s)?<a key={i} href={s} target="_blank" rel="noopener noreferrer">{s.split('/')[2]}</a>:<Fragment key={i}>{s}</Fragment>)}</div>}
function ProfilePortrait({p}:{p:Person}){
 const ref=useRef<HTMLDialogElement>(null);
 if(!hasPortrait(p))return <span className="avatarButton"><Avatar p={p}/></span>;
 return <>
  <button className="avatarButton" aria-label="Увеличить портрет" onClick={()=>ref.current?.showModal()}><Avatar p={p}/></button>
  <dialog ref={ref} className="portraitZoom" aria-label={p.name} onKeyDown={e=>e.stopPropagation()} onClick={()=>ref.current?.close()}>
   <button type="button" aria-label="Закрыть портрет"><X/></button>
   <Portrait p={p} alt={p.name}/>
  </dialog>
 </>;
}
function status(p:Person){
 if(p.hypothesis)return hypothesisLabel(p);
 if(p.nameStatus==='reading')return 'Имя требует сверки';
 return p.nameStatus==='role'?'Имя неизвестно':p.nameStatus==='inferred'?'Имя по отчествам детей':'';
}
const norm=(s:string)=>s.toLowerCase().replaceAll('ё','е');
const matches=(q:string,...words:string[])=>norm(words.join(' ')).includes(norm(q).trim());
const fileRef=(s:string)=>s.match(/https?:\/\/[^\s]+/)?.[0]||'';
function collection(t:Tree){
 const docs=t.items.filter(e=>e.file);
 const urls=new Set<string>(docs.map(e=>fileRef(e.source)).filter(Boolean));
 const records:Item[]=[];
 for(const p of t.people){
   const ref=fileRef(p.source);
   if(ref&&!urls.has(ref)){
     urls.add(ref);
     const members=t.people.filter(x=>x.source.includes(ref)).map(x=>x.id);
     const shared=t.items.find(e=>!e.file&&fileRef(e.source)===ref&&members.every(id=>e.people.includes(id)));
     const title=p.name;
     records.push(shared||{id:'ref:'+p.id,title,people:members,date:'',place:'',text:p.bio,transcription:'',source:p.source})
   }
 }
 return [...docs,...records];
}
export default function Page({initialTree}:{initialTree:Tree}){
 const tree=useMemo(()=>normalize(initialTree),[initialTree]);
 const [pageZoom,adjust]=useState(1),[compact,shrink]=useState(false);
 const [past,backtrack]=useState<Panel[]>([]);
 const [focus,center]=useState(tree.root),[tab,show]=useState(0),[list,listing]=useState(false);
 const [view,move]=useState(home),[panel,setPanel]=useState<Panel|null>(null),[menu,pop]=useState(''),[q,query]=useState(''),[pt,section]=useState(0);
 const [stories,filter]=useState(true),[grid,gallery]=useState(true);
 const [yearFilter,season]=useState('');
 const body=useRef<HTMLDivElement>(null);
 const people=tree.people.filter(p=>p.name),events=eventList(tree),docs=collection(tree),shown=events.filter(e=>!yearFilter||year(e.date)===yearFilter);
 const locations=[...new Set(shown.map(e=>e.place).filter(Boolean))];
 const main=byId(tree,tree.root)!,selected=byId(tree,focus)||main;
 const pedigree=useMemo(()=>ancestry(tree,selected.id),[tree,selected.id]);
 const gens=pedigree.levels.length;
 const relations=useMemo(()=>kinship(tree,selected.id),[tree,selected.id]);
 const bookRelations=useMemo(()=>tab===4&&selected.id!==tree.root?kinship(tree,tree.root):relations,[tab,selected.id,tree,relations]);
 const distance=(p:Person)=>relations.get(p.id)?.path.length??Infinity;
 const family=people.slice().sort((a,b)=>distance(a)-distance(b));
 const person=byId(tree,panel?.id),item=docs.find(e=>e.id===panel?.id)||events.find(e=>e.id===panel?.id);
 const modal=panel?.type==='item'&&item?.file;
 const place=panel?.id||'';
 const linked=events.filter(e=>person&&e.people.includes(person.id));
 const matchesFamily=family.filter(p=>matches(q,p.name,relation(p),p.birth,p.death,p.birthplace,p.bio,p.notes));
 function open(p:Panel|null,back=false){
   if(!back)backtrack(log=>!p?[]:!panel||modal||panel.type===p.type&&panel.id===p.id?log:[...log.slice(-19),panel]);
   shrink(false);pop('');setPanel(p);query('');section(0);
 }
 function profile(id:string){open({type:'person',id})}
 function read(e:Item){open({type:'item',id:e.id})}
 function go(i:number){adjust(1);show(i);listing(false);move(home);open(null);if(body.current)body.current.scrollTop=0}
 function mount(id:string){center(id);go(0)}
 function clickMenu(name:string){pop(menu===name?'':name)}
 function previous(){
   if(!past.length)return close();
   backtrack(past.slice(0,-1));open(past[past.length-1],true)
 }
 function close(){
   open(null)
 }
 useEffect(()=>{
   function key(e:KeyboardEvent){
     if(e.key==='Escape'){menu?pop(''):close()}
     if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='k'){e.preventDefault();open({type:'search'})}
     if(modal&&(e.key==='ArrowRight'||e.key==='ArrowLeft'))cycle(e.key==='ArrowLeft'?-1:1)
   }
   window.addEventListener('keydown',key);return ()=>window.removeEventListener('keydown',key);
 });
 const media=docs.filter(x=>x.file);
 function cycle(step:number){if(!media.length)return;read(media[(media.findIndex(e=>e.id===item?.id)+step+media.length)%media.length])}
 function row(p:Person,role?:string){
   return <button className="row" key={p.id} onClick={()=>profile(p.id)}><Avatar p={p}/><span><b>{p.name}</b><small>{join(role,status(p),lifespan(p),p.birthplace)}</small></span><ChevronRight/></button>
 }
 function eventRow(e:Item){
   return <button className="row" key={e.id} onClick={()=>read(e)}><span className="thumb"><Preview e={e}/></span><span><b>{e.title}</b><small>{join(e.date,e.place)}</small></span><ChevronRight/></button>
 }
 function display(e:Item){return <>
   <small>{join(e.date,e.place)||(e.id.startsWith('ref:')?'Источник':'Семейный архив')}</small><h2>{e.title}</h2>
   <p className="prose">{e.text}</p>
   {e.transcription&&<><h3>Расшифровка</h3><p className="prose">{e.transcription}</p></>}
   {e.source&&<><h3>Источник</h3><Sources value={e.source}/></>}
   {e.people.length>0&&<h3>Люди</h3>}{e.people.map(id=>row(byId(tree,id)!))}
 </>}
 function chooser(_path:string,p?:Person){
   if(p?.name)profile(p.id)
 }
 function shortName(id:string){
   const p=byId(tree,id);
   if(!p?.name)return 'Имя неизвестно';
   if(p.nameStatus==='role')return p.name;
   return p.name.startsWith('Мать ')?p.name:p.name.split(' ')[0];
 }
 function relation(p:Person,book=false){
   const info=(book?bookRelations:relations).get(p.id);
   if(!info)return 'Родство пока не указано';
   if(info.indirect)return info.path.map(shortName).join(' → ');
   return info.label;
 }
 function trail(p:Person){
   const route=relations.get(p.id)?.path;
   if(!route||route.length<2)return null;
   return <div className="trail" aria-label="Связь с человеком в центре">
     {route.map((id,i)=><Fragment key={id}>{i>0&&<ChevronRight aria-hidden="true"/>}
       {i===route.length-1||!byId(tree,id)?.name?<span>{shortName(id)}</span>:
        <button title={byId(tree,id)?.name} onClick={()=>profile(id)}>{shortName(id)}</button>}
     </Fragment>)}
   </div>
 }
 function kinLine(p:Person){
   return relatives(tree,p)
     .map(([s,x])=><button key={x.id} onClick={()=>profile(x.id)}><Avatar p={x}/><span><b>{x.name.split(' ')[0]}</b><small>{join(s,x.hypothesis==='parent'&&'предположительно')}</small></span></button>)
 }
 function changeZoom(n:number){
   adjust(Math.max(.5,Math.min(3,n)));
 }
 const panelBody=()=>{if(!panel)return null;
  switch(panel.type){
   case 'item':return item&&display(item);
   case 'person':if(!person)return null;
    const pictures=docs.filter(e=>e.people.includes(person.id));
    const bio=person.bio||'';
    return <><div className="identity"><ProfilePortrait p={person}/><div><h2>{person.name}</h2><button className="who" onClick={()=>section(1)}>{join(relations.get(person.id)?.label||'Родство пока не указано',status(person),lifespan(person))}<ChevronRight/></button></div></div>
      <MorePortraits p={person}/>
      <CardSiblings tree={tree} person={person} profile={profile} mount={mount}/>
      <div className="actions"><button className="primary" onClick={()=>mount(person.id)}><GitFork/>В центр</button></div>
      <div className="segments profileTabs">{['История','Семья','Источники','Заметки'].map((s,i)=><button key={i} className={pt===i?'on':''} onClick={e=>{section(i);const a=e.currentTarget.closest('aside');if(a&&a.scrollTop>120)a.scrollTo({top:e.currentTarget.parentElement!.offsetTop-60})}}>{s}</button>)}</div>
      {pt===0&&<>
        {person.id!==focus&&relations.has(person.id)&&<details className="route"><summary><Link2/>Родственная связь · {shortName(focus)}<ChevronRight/></summary>{trail(person)}</details>}
        {bio&&<p className="prose">{bio}</p>}
        {pictures.length>0&&<><h3>Архив<button className="openAll" onClick={()=>section(2)}>{pictures.length} {plural(pictures.length,['материал','материала','материалов'])}<ChevronRight/></button></h3>
         <div className="film">{pictures.map(e=><button key={e.id} title={e.title} onClick={()=>read(e)}><Preview e={e}/>{!e.file&&<span>{e.title}</span>}</button>)}</div></>}
        {linked.length>0&&<h3>События жизни</h3>}
        <div className="life">{linked.map(e=><button className="milestone" key={e.id} onClick={()=>read(e)}>
           <span><small>{join(e.date,e.place)}</small><b>{e.title.split(' · ')[0]}</b>{e.text&&<span>{e.text}</span>}{e.source&&<small><FileText/>{fileRef(e.source).split('/')[2]||'Источник'}</small>}</span>
           {e.file&&<Preview e={e}/>}</button>)}</div>
        <DescendantList tree={tree} person={person} open={p=>profile(p.id)}/>
        {relatives(tree,person).length>0&&<><h3>Семья</h3><div className="bonds">{kinLine(person)}</div></>}
      </>}
      {pt===1&&<><DescendantList tree={tree} person={person} open={p=>profile(p.id)}/><small>Близкие · {person.name}</small>{relatives(tree,person).map(([s,x])=>row(x,s))}</>}
      {pt===2&&<><Sources value={person.source||'Источники пока не указаны.'}/>{pictures.map(eventRow)}{linked.filter(e=>!e.file&&e.source&&e.source!==person.source&&!pictures.some(doc=>doc.id===e.id)).map(eventRow)}</>}
      {pt===3&&<p className="prose">{person.notes||'Заметок пока нет.'}</p>}
    </>;
   case 'search':return <><h2>Поиск</h2><p className="sub">В центре · {selected.name}</p><input placeholder="Имя, родство, год или город"  aria-label="Поиск" autoFocus value={q} onChange={e=>query(e.target.value)}/>
    <h3>Семья · {matchesFamily.length}</h3>{matchesFamily.map(p=>row(p,relation(p)))}
    {q&&<><h3>События и материалы</h3>{[...events,...docs.filter(e=>!e.file&&!events.some(event=>event.id===e.id))].filter(e=>matches(q,e.title,e.date,e.place,e.text,e.transcription,e.source)).map(eventRow)}</>}
    </>;
   case 'places':return <><h2>Места семьи</h2><input aria-label="Фильтр мест" placeholder="Поиск по названию" value={q} onChange={e=>query(e.target.value)}/>{locations.filter(s=>matches(q,s)).map(s=><button className="row" key={s} onClick={()=>open({type:'place',id:s})}><MapPin/><span>{s}<small>{!coord(tree,s)?'Нужны координаты':shown.filter(e=>e.place===s).length+' '+plural(shown.filter(e=>e.place===s).length,['событие','события','событий'])}</small></span><ChevronRight/></button>)}</>;
   case 'place':{
     const here=shown.filter(e=>e.place===place);
     const locals=people.filter(p=>here.some(e=>e.people.includes(p.id)));
     const near=nearbyPlaces(tree,shown,place,5);
     return <><small className="placehead"><MapPin/>Места семьи</small><h2>{place}</h2>
      <div className="segments profileTabs">{['Люди · '+locals.length,'События · '+here.length].map((s,i)=><button className={pt===i?'on':''} key={s} onClick={()=>section(i)}>{s}</button>)}</div>
      {near.length>0&&<details className="route"><summary><MapPin/>Рядом · {near.length}<ChevronRight/></summary>{near.map(s=><button key={s} className="row" onClick={()=>open({type:'place',id:s})}>{s}<ChevronRight/></button>)}</details>}
      {pt?here.map(eventRow):locals.map(p=>row(p,relation(p)))}
      <button className="soft wide" onClick={()=>open({type:'places'})}><List/>Все места</button>
     </>;
   }
   case 'history':{
     const levels=pedigree.levels;
     return <div className="history">
       <h2>Поколения семьи</h2><p className="sub">В центре · {selected.name}</p>
       <p>В веере {gens} {genWord(gens)}. Первое поколение — человек в центре. Глубина меняется автоматически по самой длинной известной линии предков.</p>
       {levels.map((level,i)=>{
         const names=level.filter(x=>x.name.trim());
         return <details key={i} open={i===gens-1}>
           <summary><span>{i+1}-е поколение</span><em>{names.length} {plural(names.length,['человек','человека','человек'])}</em></summary>
           {names.length?names.map(p=>row(p,relation(p))):<small>Связующее поколение. Имена пока неизвестны.</small>}
         </details>
       })}
       <button className="soft wide" onClick={()=>mount(selected.id)}><Layers/>Показать все поколения</button>
     </div>
   }
   case 'help':return <><h2>Как читать дерево</h2><p>В центре — выбранный человек. Слева расположены предки отца, справа — матери. Каждый следующий ряд веера уходит на одно поколение в прошлое. Под выбранным человеком показаны дети, внуки и следующие поколения. Нажми на имя, чтобы открыть карточку. В разделе «Потомки» есть список всех поколений потомков.</p>
    <p>У каждой ветви своя длина. Внизу указана глубина самой длинной линии предков с учётом человека в центре. Нажми на число поколений, чтобы посмотреть имена по рядам.</p><p>Братья, сёстры, супруги и дети есть в списке семьи и в разделе «Семья» каждой карточки. Нажми «В центр» в карточке. В списке семьи и в поиске родство пересчитается для выбранного человека. В семейной книге оно всегда указано относительно автора.</p><p>Приближай ветви колёсиком или двумя пальцами. Чтобы вернуться к исходному масштабу, нажми на проценты.</p></>;
  }
 };
 return <main className={'page page'+tab}>
  <header>
   <button className="brand float" aria-label="Меню родословной" onClick={()=>clickMenu('home')}><i>Родословная</i><ChevronDown/></button>
   <div className="topright">
    <button className="float search" aria-label="Поиск" onClick={()=>open({type:'search'})}><Search/><span>Поиск</span><kbd>⌘ K</kbd></button>
   </div>
  </header>
  {tab===0&&!list&&<><TreeFamily tree={tree} person={selected} profile={profile} mount={mount}><Fan {...{tree,focus,pedigree,choose:chooser,view,move}}/></TreeFamily>
    {focus!==tree.root&&<button className="float backroot" onClick={()=>mount(tree.root)}><House/>К началу</button>}</>}
  {tab===3&&<Places selected={panel?.type==='place'?place:undefined} sidebar={panel?.type==='place'} tree={tree} events={shown} open={s=>open({type:'place',id:s})} view={view} move={move}/>}
  {tab===1&&<div className="float segments upper">{['Галерея','Указатель'].map((s,i)=><button key={i} className={grid===(i===0)?'on':''} onClick={()=>gallery(i===0)}>{s}</button>)}</div>}
  {tab===2&&<div className="float segments upper">{['Истории','Все события'].map((s,i)=><button key={i} className={stories===(i===0)?'on':''} onClick={()=>filter(i===0)}>{s}</button>)}</div>}
  {(tab===0?list:tab===1)&&<div className="scroll" key={tab} ref={body}>
    {tab===0&&<div className="content"><h1>Семья</h1><p className="sub">В центре · {selected.name} · {people.length} {plural(people.length,['человек','человека','человек'])}</p><button className="familyResearch" onClick={()=>open({type:'history'})}><Layers/>Поколения · {gens} {genWord(gens)}<ChevronRight/></button>{family.map(p=>row(p,relation(p)))}</div>}
    {tab===1&&<ArchiveView docs={docs} grid={grid} zoom={pageZoom} read={read}/>}
  </div>}
  {tab===2&&<div className="body"><Chronicle {...{tree,events,stories,read,profile}} zoom={pageZoom}/></div>}
  {tab===4&&<div className="body"><FamilyBook {...{tree,events,read,profile}} relation={p=>relation(p,true)}/></div>}
  <nav className="float segments bottom">{pages.map((s,i)=>{const Icon=icons[i];return <button key={i} className={tab===i?'on':''} onClick={()=>go(i)}><Icon/>{s}</button>})}</nav>
  <div className="controls">
   {tab===0&&<>{!list&&<button className="float select depthCount" title="По поколениям · глубина определяется автоматически" onClick={()=>open({type:'history'})}><Layers/>{gens} {genWord(gens)}<ChevronDown/></button>}
    <button className="float select layout" aria-label="Вид дерева" onClick={()=>clickMenu('layout')}>{list?<Users/>:<ChartPie/>}<span>{list?'Семья':'Веер'}</span><ChevronDown/></button></>}
   {tab===3&&<button className="float select" onClick={()=>clickMenu('years')}><Calendar/>{yearFilter||'Все годы'}<ChevronDown/></button>}
   {(tab===0&&!list||tab===3)&&<Zoom view={view} move={move} factor={tab===0?15:100}/>}
   {(tab===1||tab===2)&&<><div className="float group zoom">
    <button aria-label="Отдалить" onClick={()=>changeZoom(pageZoom/1.25)}><Minus/></button><button title="Исходный масштаб" onClick={()=>adjust(1)}>{Math.round(pageZoom*100)}%</button>
    <button aria-label="Приблизить" onClick={()=>changeZoom(pageZoom*1.25)}><Plus/></button></div>
    <button className="float round" aria-label="Показать целиком" onClick={()=>{adjust(1);body.current?.scrollTo(0,0);document.querySelector('.tb-chronicle')?.scrollTo(0,0)}}><Scan/></button></>}
  </div>
  {menu&&<div className="dismiss" onClick={()=>pop('')}><div className={'pop float '+menu} onClick={e=>e.stopPropagation()}>
    {menu==='layout'&&<><button onClick={()=>{listing(false);move(home);pop('')}}><ChartPie/>Веер{!list&&<Check/>}</button><button onClick={()=>{listing(true);pop('')}}><Users/>Вся семья · {people.length}{list&&<Check/>}</button></>}
    {menu==='years'&&<button onClick={()=>open({type:'places'})}><MapPin/>Места · {locations.length}</button>}
    {menu==='home'&&<><button onClick={()=>mount(tree.root)}><House/>К началу</button><button onClick={()=>{go(0);listing(true)}}><Users/>Вся семья · {people.length}</button><button onClick={()=>open({type:'history'})}><Layers/>Поколения · {gens} {genWord(gens)}</button><button onClick={()=>open({type:'help'})}><Info/>Как читать дерево</button></>}
    {menu==='years'&&['',...new Set(events.filter(e=>e.place).map(e=>year(e.date)).filter(Boolean))].map(s=><button key={s} onClick={()=>{season(s);move(home);pop('')}}>{s||'Все годы'}{yearFilter===s&&<Check/>}</button>)}
  </div></div>}
  {modal&&item?<Reader tree={tree} docs={media} item={item} close={close} read={read} profile={profile} regions={tree.regions}/>:
    panel&&<div className={'shade sheet-'+panel.type} onClick={close}><aside key={panel.type+(panel.id||'')} role="dialog" aria-modal="true" aria-label="Сведения" onClick={e=>e.stopPropagation()} onScroll={e=>shrink(e.currentTarget.scrollTop>120)}>
      <div className={'close'+(compact?' compact':'')}>
       {past.length>0&&<button aria-label="Назад" onClick={previous}><ChevronLeft/></button>}
       <span>{compact&&panel.type==='person'&&person&&<><Avatar p={person}/>{person.name.split(' (')[0]}</>}</span>
       <button aria-label="Закрыть" onClick={close}><X/></button>
      </div>
      {panelBody()}
    </aside></div>}
 </main>
}
