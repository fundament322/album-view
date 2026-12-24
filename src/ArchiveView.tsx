'use client';
import React, {useEffect, useRef, useState} from 'react';
import {ArrowUpRight, ChevronLeft, ChevronRight, Columns2, Crosshair, FileText, Info, Minus, Plus, Scan, UserRound, X} from 'lucide-react';
import {fileURL} from './fan';
import {type Item, type Tree, byId, join} from './model';

type OpenDoc = (e: Item) => void;
type View = {x:number, y:number, k:number};
type Point = {x:number, y:number};
type Region = {label:string, x:number, y:number, w:number, h:number};

const origin:View = {x:0, y:0, k:1};
const clamp = (x:number, min:number, max:number) => Math.min(max, Math.max(min, x));
const sequence = (n:number) => String(n).padStart(4,'0');
const domain = (s:string) => s.match(/https?:\/\/([^/\s]+)/i)?.[1]?.replace(/^www\./,'') || '';
const safeLabel = (s:string) => s.replace(/https?:\/\/\S+/gi, domain);
const pdf = (item:Item) => item.mime==='application/pdf';
const resource = (item:Item) => item.file ? fileURL(item.file) : '';
const validRegion = (r:Region) => !!r.label && r.x>=0 && r.y>=0 && r.w>0 && r.h>0 && r.x+r.w<=1 && r.y+r.h<=1;

function Miniature({doc}:{doc:Item}){
  const [unavailable,setUnavailable] = useState(false);
  if(doc.file && !pdf(doc) && !unavailable){
    return <img loading="lazy" decoding="async" draggable={false} src={resource(doc)} alt="" onError={()=>setUnavailable(true)}/>;
  }
  return <span className="avPaper">
    <span>{pdf(doc)?'PDF':unavailable?'Файл':domain(doc.source)||doc.date}</span>
    <strong>{doc.title}</strong>
    {(doc.transcription||doc.text) && <span>{(doc.transcription||doc.text).slice(0,320)}</span>}
  </span>;
}

export function ArchiveView({docs,grid,zoom,read}:{docs:Item[],grid:boolean,zoom:number,read:OpenDoc}){
  const host=useRef<HTMLDivElement>(null);
  const [cols,columns]=useState(6);
  useEffect(()=>{
    const node=host.current;
    if(!node)return;
    const obs=new ResizeObserver(([entry])=>{
      const w=entry.contentRect.width;
      const base=w<350?2:w<535?3:w<735?4:6;
      columns(Math.round(clamp(base/clamp(zoom,.25,5),1,Math.max(3,Math.floor(w/72)))));
    });
    obs.observe(node);
    return ()=>obs.disconnect();
  },[zoom]);
  return <div ref={host} className="avLibrary">
    {!docs.length?<div className="empty"><FileText/><h2>Семейный архив</h2><p>Здесь пока нет фотографий и документов.</p></div>:
     grid?<div className="avGrid" style={{gridTemplateColumns:'repeat('+cols+', minmax(0,1fr))',rowGap:(27/cols)+'cqi'}}>
      {docs.map(doc=><button type="button" className="avTile" key={doc.id} aria-label={doc.title} title={doc.title} onClick={()=>read(doc)}>
        <Miniature doc={doc}/>
      </button>)}
    </div>:<div className="avList" style={{fontSize:clamp(zoom,.78,1.8)+'rem'}}>
      {docs.map((doc,i)=><button type="button" key={doc.id} className="avIndexRow" onClick={()=>read(doc)}>
        <span>{sequence(i+1)}</span><span className="avIndexIcon">{doc.file&&!pdf(doc)?<img alt="" src={resource(doc)} loading="lazy"/>:<FileText/>}</span>
        <span><strong>{doc.title}</strong><small>{join(doc.date,doc.place,domain(doc.source))}</small></span><ChevronRight/>
      </button>)}
    </div>}
  </div>;
}

function meta(doc:Item){
  return join(doc.date,doc.place,safeLabel(doc.source));
}
function Citation({text}:{text:string}){
  return <div className="avCitation">{text.split(/(https?:\/\/[^\s]+)/gi).map((part,i)=>
    /^https?:\/\//i.test(part)?<a key={i} href={part} target="_blank" rel="noopener noreferrer">{domain(part)} ↗</a>:part
  )}</div>;
}

function Manuscript({doc,active,prev,next,clearMark}:{doc:Item,active?:Region,prev?:()=>void,next?:()=>void,clearMark:()=>void}){
  const [view,setView]=useState<View>(origin),camera=useRef(origin);
  const [animated,animate]=useState(true);
  const stage=useRef<HTMLDivElement>(null);
  const touch=useRef(new Map<number,Point>());
  const swipe=useRef<Point|null>(null);
  const [failed,fail]=useState(false);
  const [native,setNative]=useState([0,0]);
  const [dim,resize]=useState([0,0]);
  const [w,h]=dim,fit=native[0]&&native[1]?Math.min(w/native[0],h/native[1]):0;
  const iw=native[0]*fit,ih=native[1]*fit;
  const [manual,choose]=useState(false);
  const [own,mark]=useState<Region>();
  const [outline,draw]=useState<Region>();
  const anchor=useRef<Point|null>(null);
  const selection=own||active;

  useEffect(()=>{
    const node=stage.current;if(!node)return;
    const ro=new ResizeObserver(([entry])=>resize([entry.contentRect.width,entry.contentRect.height]));
    ro.observe(node);return ()=>ro.disconnect();
  },[]);

  function move(v:View,ease=true,free=false){
    const limitX=Math.max(0,iw*v.k/2-w*.22);
    const limitY=Math.max(0,ih*v.k/2-h*.22);
    const pos=free?v:{x:clamp(v.x,-limitX,limitX),y:clamp(v.y,-limitY,limitY),k:v.k};
    camera.current=pos;animate(ease);setView(pos);
  }
  function reset(){
    mark(undefined);draw(undefined);choose(false);clearMark();move(origin);
  }
  useEffect(()=>{
    if(!selection || !iw || !ih) return;
    const k=clamp(.85*Math.min(w/(selection.w*iw),h/(selection.h*ih)),1,16);
    move({k,x:(.5-selection.x-selection.w/2)*iw*k,y:(.5-selection.y-selection.h/2)*ih*k},true,true);
  },[selection,w,h,iw,ih]);
  useEffect(()=>{
    if(active)mark(undefined);
    if(!active&&!own)move(origin);
  },[active]);
  function local(x:number,y:number):Point{
    const b=stage.current!.getBoundingClientRect();
    return {x:x-b.left-b.width/2,y:y-b.top-b.height/2};
  }
  function normalized(p:Point){
    const v=camera.current;
    return {x:clamp((p.x-v.x)/(iw*v.k)+.5,0,1),y:clamp((p.y-v.y)/(ih*v.k)+.5,0,1)};
  }
  function scale(factor:number,from:Point={x:0,y:0},to=from,ease=true){
    const v=camera.current,k=clamp(v.k*factor,.5,16);
    move({x:to.x+(v.x-from.x)*k/v.k,y:to.y+(v.y-from.y)*k/v.k,k},ease);
  }
  useEffect(()=>{
    const node=stage.current;if(!node||!iw||pdf(doc))return;
    function wheel(event:WheelEvent){
      event.preventDefault();
      scale(Math.exp(-clamp(event.deltaY,-150,150)*(event.ctrlKey?.009:.002)),local(event.clientX,event.clientY),undefined,false);
    }
    node.addEventListener('wheel',wheel,{passive:false});
    return ()=>node.removeEventListener('wheel',wheel);
  },[iw,ih,w,h,doc.id]);
  function press(e:React.PointerEvent<HTMLDivElement>){
    if(e.button!==0||!iw)return;
    const p=local(e.clientX,e.clientY);
    e.currentTarget.setPointerCapture(e.pointerId);
    if(manual){anchor.current=normalized(p);return}
    const pts=touch.current;
    pts.set(e.pointerId,p);
    swipe.current=pts.size===1&&camera.current.k===1&&e.pointerType==='touch'?p:null;
  }
  function drag(e:React.PointerEvent<HTMLDivElement>){
    const p=local(e.clientX,e.clientY);
    if(manual&&anchor.current){
      const a=anchor.current,b=normalized(p);
      draw({label:'Фрагмент',x:Math.min(a.x,b.x),y:Math.min(a.y,b.y),w:Math.abs(a.x-b.x),h:Math.abs(a.y-b.y)});
      return;
    }
    const pts=touch.current,previous=pts.get(e.pointerId);
    if(!previous)return;
    const other=Array.from(pts.entries()).find(([id])=>id!==e.pointerId)?.[1];
    if(other){
      const d=(a:Point)=>Math.hypot(a.x-other.x,a.y-other.y);
      scale(d(p)/Math.max(d(previous),1),other,other,false);
    }else if(!swipe.current){
      const v=camera.current;
      move({...v,x:v.x+p.x-previous.x,y:v.y+p.y-previous.y},false);
    }
    pts.set(e.pointerId,p);
  }
  function release(e:React.PointerEvent<HTMLDivElement>){
    const canceled=e.type==='pointercancel';
    if(anchor.current){
      if(!canceled&&outline&&validRegion(outline)&&outline.w*iw*view.k>5&&outline.h*ih*view.k>5){mark(outline);clearMark()}
      anchor.current=null;draw(undefined);choose(false);
    }
    if(swipe.current&&!canceled){
      const p=local(e.clientX,e.clientY),dx=p.x-swipe.current.x;
      if(Math.abs(dx)>55&&Math.abs(dx)>Math.abs(p.y-swipe.current.y)*1.5)(dx<0?next:prev)?.();
    }
    swipe.current=null;touch.current.delete(e.pointerId);
  }
  const visibleMark=outline||selection;
  return <section className="avManuscript" aria-label={doc.title}>
    <div className="avFrame">
      {pdf(doc)?<iframe title={doc.title} src={resource(doc)}/>:failed?<a className="avFallback" href={resource(doc)} target="_blank" rel="noreferrer">Открыть файл <ArrowUpRight/></a>:
       <div ref={stage} className={'avStage'+(manual?' avSelecting':'')}
         onPointerDown={press} onPointerMove={drag} onPointerUp={release} onPointerCancel={release}
         onDoubleClick={e=>view.k>1?reset():scale(2.5,local(e.clientX,e.clientY))}>
        <div className={'avSheet'+(animated?' avGlide':'')} style={{width:iw,height:ih,transform:'translate(-50%, -50%) translate('+view.x+'px,'+view.y+'px) scale('+view.k+')'}}>
          <img alt={doc.title} draggable={false} src={resource(doc)} onError={()=>fail(true)}
            onLoad={e=>setNative([e.currentTarget.naturalWidth,e.currentTarget.naturalHeight])}/>
          {visibleMark&&<span className="avHighlight" style={{left:visibleMark.x*100+'%',top:visibleMark.y*100+'%',width:visibleMark.w*100+'%',height:visibleMark.h*100+'%',borderWidth:(1/view.k)+'px'}}/>}
        </div>
      </div>}
      {prev&&<button type="button" className="avButton avPrevious" aria-label="Предыдущий документ" onClick={prev}><ChevronLeft/></button>}
      {next&&<button type="button" className="avButton avNext" aria-label="Следующий документ" onClick={next}><ChevronRight/></button>}
      {manual&&<button className="avHint" onClick={()=>choose(false)}>Выделите фрагмент на снимке <X/></button>}
    </div>
    <div className="avCaption">
      <div className="avTitle">
        <em title={doc.title}>{doc.title}</em>
        {meta(doc)&&<small title={meta(doc)}>{meta(doc)}</small>}
      </div>
      {!pdf(doc)&&!failed&&<div className="avZoom">
        <button type="button" disabled={view.k<=.5} aria-label="Уменьшить документ" onClick={()=>scale(.8)}><Minus/></button>
        <button type="button" title="Показать целиком" onClick={reset}>{Math.round(view.k*100)}%</button>
        <button type="button" disabled={view.k>=16} aria-label="Увеличить документ" onClick={()=>scale(1.25)}><Plus/></button>
      </div>}
      {pdf(doc)&&<a className="avPdfLink" href={resource(doc)} target="_blank" rel="noopener noreferrer">Открыть PDF ↗</a>}
    </div>
    {!pdf(doc)&&!failed&&<button type="button" aria-label="Выделить фрагмент" title="Выделить фрагмент" className="avButton avCrop" aria-pressed={manual} onClick={()=>choose(!manual)}><Scan/></button>}
  </section>;
}


type ReaderProps={
  tree:Tree,docs:Item[],item:Item,close:()=>void,read:OpenDoc,profile:(id:string)=>void,
  regions?:Record<string,Region[]>
};

export function Reader({tree,docs,item,close,read,profile,regions}:ReaderProps){
  const [info,details]=useState(false),[full,transcribe]=useState(false);
  const [peer,compare]=useState<Item>(),[focus,focusOn]=useState<Region>();
  const root=useRef<HTMLDivElement>(null),pane=useRef<HTMLDivElement>(null);
  const media=docs.filter(d=>d.file);
  const index=media.findIndex(e=>e.id===item.id);
  const candidates=media.filter(d=>d.id!==item.id)
    .sort((a,b)=>Number(b.people.some(id=>item.people.includes(id)))-Number(a.people.some(id=>item.people.includes(id))));
  const marks=(regions?.[item.id]||[]).filter(validRegion);
  const [all,expand]=useState(false);
  function step(n:number){read(media[(index+n+media.length)%media.length])}
  useEffect(()=>{
    compare(undefined);focusOn(undefined);transcribe(false);expand(false);
  },[item.id]);
  useEffect(()=>{
    if(pane.current)pane.current.scrollTop=0;
  },[full,item.id]);
  useEffect(()=>{
    const previous=document.activeElement;
    root.current?.focus({preventScroll:true});
    return ()=>{if(previous instanceof HTMLElement&&previous.isConnected)previous.focus({preventScroll:true})};
  },[]);
  function tab(e:React.KeyboardEvent){
    if(e.key!=='Tab'||!root.current)return;
    const controls=Array.from(root.current.querySelectorAll<HTMLElement>('button:not(:disabled),a[href],iframe,[tabindex="0"]'));
    const i=controls.indexOf(document.activeElement as HTMLElement);
    if(i===-1||(e.shiftKey?i===0:i===controls.length-1)){
      e.preventDefault();controls[e.shiftKey?controls.length-1:0]?.focus();
    }
  }
  return <div ref={root} tabIndex={-1} role="dialog" aria-modal="true" aria-label="Просмотр документа"
    onKeyDown={tab} className={'avReader'+(peer?' avSplit':info?' avExpanded':'')}>
    <div className="avBar">
      <span className="avNumber" aria-live="polite">{sequence(index+1)}<i>/</i>{sequence(media.length)}</span>
      {peer&&<button type="button" className="avReturn" onClick={()=>compare(undefined)}><ChevronLeft/>К документу</button>}
      <a className="avButton" href={resource(item)} target="_blank" rel="noopener noreferrer" aria-label="Открыть оригинал" title="Открыть оригинал"><ArrowUpRight/></a>
      <button type="button" className="avButton" aria-label="Информация" title="Информация" aria-expanded={info&&!peer}
        onClick={()=>{if(peer){compare(undefined);details(true)}else{details(!info);focusOn(undefined);transcribe(false)}}}><Info/></button>
      <button type="button" className="avButton" aria-label="Закрыть" title="Закрыть" onClick={close}><X/></button>
    </div>
    <div className="avSpread">
      <Manuscript key={item.id} doc={item} active={focus} clearMark={()=>focusOn(undefined)}
        prev={media.length>1&&!peer?()=>step(-1):undefined}
        next={media.length>1&&!peer?()=>step(1):undefined}/>
      {peer&&<Manuscript key={'peer:'+peer.id} doc={peer} clearMark={()=>{}}/>}
    </div>
    {info&&!peer&&<section ref={pane} className="avDetails" aria-label="Сведения о документе">
      {full?<div className="avText">
        <button type="button" className="avBack" onClick={()=>transcribe(false)}><ChevronLeft/>К документу</button>
        <h2>Расшифровка</h2>
        <small>{item.title}</small><p>{item.transcription}</p>
      </div>:<>
        <small>{join(pdf(item)?'PDF':'Семейный архив',item.date,item.place)}</small>
        <h2>{item.title}</h2>
        {item.text&&<p>{item.text}</p>}
        <div className="avLinks">
          {!pdf(item)&&marks.map(r=><button type="button" className="avLink" key={r.label} aria-pressed={focus===r}
            onClick={()=>focusOn(focus===r?undefined:r)}><Crosshair/>{r.label}</button>)}
          {item.people.map(id=>{
            const person=byId(tree,id); if(!person?.name)return null;
            return <button type="button" className="avLink" key={id} onClick={()=>profile(id)}><UserRound/>{person.name}</button>;
          })}
          {candidates.slice(0,all?undefined:3).map(other=>
            <button type="button" className="avLink" key={other.id} title={other.title} onClick={()=>compare(other)}>
              <Columns2/><span>Сравнить · {other.title}</span>
            </button>)}
          {candidates.length>3&&<button type="button" className="avToggle" onClick={()=>expand(!all)}>
            {all?'Свернуть список':'Другие документы ('+(candidates.length-3)+')'}</button>}
        </div>
        {item.transcription&&<button type="button" className="avExcerpt" onClick={()=>transcribe(true)}>
          <small>Расшифровка <ChevronRight/></small>
          <span>{item.transcription.slice(0,600)}</span>
        </button>}
        {item.source&&<Citation text={item.source}/>}
      </>}
    </section>}
  </div>;
}

