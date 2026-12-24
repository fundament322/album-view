'use client';
import {useEffect,useState,useMemo,useRef,useLayoutEffect} from 'react';
import {Surface,type Camera,bound} from './fan';
import {MapPin} from 'lucide-react';
import cities from './cities.json';
import geo from './map-detail.json';
import {type Tree,type Item,plural} from './model';
const places=cities as [string,number,number][];
const norm=(s:string)=>s.toLowerCase().replace(/ё/g,'е').replace(/^г\.\s*/,'').trim();
const index=new Map(places.map(([s,a,b])=>[norm(s),[a,b]]));
export const coord=(t:Tree,s:string):number[]|undefined=>Object.prototype.hasOwnProperty.call(t.coords,s)?t.coords[s]:index.get(norm(s));
const lat=(a:number)=>-Math.asinh(Math.tan(bound(a,-85,85)*Math.PI/180))*180/Math.PI;
type Point={s:string,x:number,y:number,n:number,ids:string[]};
type Cluster=Point&{members:Point[]};
type Props=Camera&{tree:Tree,events:Item[],open:(s:string)=>void,selected?:string,sidebar?:boolean};
const rad=Math.PI/180;
const unique=(items:Item[])=>Array.from(new Set(items.map(item=>item.place).filter(Boolean)));
export function nearbyPlaces(tree:Tree,events:Item[],selected:string,limit=5):string[]{
 const base=coord(tree,selected);if(!base)return [];
 const [a,b]=base;
 return unique(events).flatMap(name=>{
  const p=coord(tree,name);if(!p||name===selected)return [];
  const d=Math.sin((p[0]-a)*rad/2)**2+Math.cos(a*rad)*Math.cos(p[0]*rad)*Math.sin((p[1]-b)*rad/2)**2;
  return [{name,d}];
 }).sort((a,b)=>a.d-b.d).slice(0,Math.max(0,limit)).map(p=>p.name);
}
const countryLabels:[string,number,number][]=[['ПОЛЬША',52,19],['БЕЛАРУСЬ',53.7,27.5],['УКРАИНА',49,31.9],['РОССИЯ',58.3,47.5],['КАЗАХСТАН',48.4,64.5],['ФИНЛЯНДИЯ',64,27],['ГРУЗИЯ',42,43.6],['ШВЕЦИЯ',62,15],['МОНГОЛИЯ',46,104],['ТУРЦИЯ',39.3,34.8],['КИТАЙ',36,104],['НОРВЕГИЯ',61.2,8.5]];
const major=['Москва','Санкт-Петербург','Киев','Минск','Самара','Екатеринбург','Челябинск','Казань','Варшава','Омск','Уфа','Саратов','Волгоград','Пермь','Краснодар','Харьков','Рига','Новосибирск','Хельсинки','Владивосток','Нижний Новгород','Берлин','Воронеж','Мурманск','Архангельск','Вологда','Смоленск','Оренбург','Владимир','Тюмень','Гомель','Сочи','Калининград','Красноярск','Ростов-на-Дону','Курган','Баку','Курск','Одесса','Алматы','Вильнюс','Рязань','Астана','Ульяновск','Орск','Златоуст','Львов'];
const towns=[...major.flatMap(s=>{const p=index.get(norm(s));return p?[{s,x:p[1],y:lat(p[0]),major:true}]:[]}),
 ...places.filter(([s])=>!['Ленинград','Петроград',...major].includes(s)).map(([s,a,b])=>({s:s.split(',')[0],x:b,y:lat(a),major:false}))];
function toPoints(tree:Tree,events:Item[]){
 const groups=new Map<string,Set<string>>();
 for(const e of events)if(e.place){
  const ids=groups.get(e.place)||new Set<string>();
  for(const p of e.people)ids.add(p);
  groups.set(e.place,ids);
 }
 return [...groups].flatMap(([s,set])=>{
  const v=coord(tree,s); if(!v)return [];
  return [{s,x:v[1],y:lat(v[0]),ids:[...set],n:set.size||events.filter(e=>e.place===s).length}];
 }).sort((a,b)=>b.n-a.n||a.s.localeCompare(b.s,'ru'));
}
function aggregate(points:Point[],scale:number,threshold:number,chosen:string){
 const clusters:Cluster[]=[];
 for(const point of points){
  const cluster=clusters.find(g=>Math.hypot((g.x-point.x)*scale,(g.y-point.y)*scale)<threshold);
  if(!cluster){clusters.push({...point,members:[point]});continue}
  const total=cluster.n+point.n;
  cluster.x=(cluster.x*cluster.n+point.x*point.n)/total;
  cluster.y=(cluster.y*cluster.n+point.y*point.n)/total;
  cluster.n=total;cluster.members.push(point);
 }
 for(const g of clusters){
  const totalPeople=new Set(g.members.flatMap(p=>p.ids)).size;
  if(totalPeople)g.n=totalPeople;
  const candidate=g.members.find(p=>p.s===chosen);
  if(candidate){g.s=chosen;g.x=candidate.x;g.y=candidate.y}
 }
 return clusters;
}
const drawLabel=(s:string)=>s.length>27?s.slice(0,25).trimEnd()+'…':s;
type GeoProps={w:number,h:number,scale:number,left:number,top:number,land:string};
function Geography({w,h,scale,left,top,land}:GeoProps){
 const canvas=useRef<HTMLCanvasElement>(null);
 const paths=useMemo(()=>({land:new Path2D(land),lakes:new Path2D(geo.lakes),rivers:new Path2D(geo.rivers),regions:new Path2D(geo.regions),borders:new Path2D(geo.borders)}),[land]);
 useLayoutEffect(()=>{
  const el=canvas.current;if(!el)return;
  const ratio=Math.min(2,window.devicePixelRatio||1);
  const W=Math.round(w*ratio),H=Math.round(h*ratio);
  if(el.width!==W||el.height!==H){el.width=W;el.height=H}
  const ctx=el.getContext('2d');if(!ctx)return;
  ctx.setTransform(1,0,0,1,0,0);
  ctx.fillStyle=land?'#dce6e7':'#f8f6ef';ctx.fillRect(0,0,W,H);
  if(!land)return;
  ctx.setTransform(scale*ratio,0,0,scale*ratio,left*ratio,top*ratio);
  ctx.fillStyle='#f8f6f0';ctx.fill(paths.land,'evenodd');
  const line=(path:Path2D,color:string,size:number)=>{
   ctx.lineWidth=size/scale;ctx.strokeStyle=color;ctx.stroke(path)
  };
  ctx.lineJoin='round';ctx.lineCap='round';
  line(paths.borders,'#deddd5',.82);
  if(scale>=4)line(paths.regions,'#e7e5df',.62);
  ctx.fillStyle='#dce6e7';ctx.fill(paths.lakes,'evenodd');
  if(scale>7)line(paths.rivers,'#d7e3e5',bound(scale*.012,.83,3.8));
 },[w,h,scale,left,top,land,paths]);
 return <canvas aria-hidden="true" ref={canvas} className="mp-world"/>;
}
type SceneProps=Camera&{w:number,h:number,entries:Point[],land:string,selected:string,sidebar:boolean,open:Props['open']};
function Scene({view,move,w,h,entries,land,selected,sidebar,open}:SceneProps){
 const xs=entries.map(e=>e.x),ys=entries.map(e=>e.y);
 const mid=(arr:number[],def:number)=>arr.length?(Math.max(...arr)+Math.min(...arr))/2:def;
 const mx=mid(xs,46),my=mid(ys,lat(55));
 const small=w<660,landscape=h<550;
 const marginTop=landscape?66:92,marginBottom=landscape?72:small?165:98;
 const base=Math.min(Math.max(100,w-(small?100:170))/Math.max(entries.length?13:58,Math.max(...xs)-Math.min(...xs)),Math.max(100,h-marginTop-marginBottom)/Math.max(entries.length?9:30,Math.max(...ys)-Math.min(...ys)));
 const scale=base*view.k,cx=w/2+view.x,cy=h/2+view.y+(marginTop-marginBottom)*.5*view.k;
 const left=cx-mx*scale,top=cy-my*scale;
 const screenX=(x:number)=>left+x*scale,screenY=(y:number)=>top+y*scale;
 const clusters=aggregate(entries,scale,small?43:53,selected);
 const [picker,show]=useState<string[]>([]);
 const anim=useRef(0);
 function stop(){cancelAnimationFrame(anim.current)}
 function fly(x:number,y:number,k:number,panel:boolean){
  stop();
  const activePanel=document.querySelector('main.page aside')?.getBoundingClientRect();
  const panelWidth=activePanel?.width||Math.min(w*.38,460);
  const shiftX=panel&&!small?-Math.min(w*.3,panelWidth*.5+7):0;
  const shiftY=panel&&small?-Math.min(175,h*.20):0;
  const target={k,x:(mx-x)*base*k+shiftX,y:(my-y)*base*k-(marginTop-marginBottom)*.5*k+shiftY};
  if(window.matchMedia('(prefers-reduced-motion: reduce)').matches){move(target);return}
  const t0=performance.now(),duration=k===view.k?400:510;
  function step(now:number){
   const t=Math.min(1,(now-t0)/duration),p=1-(1-t)**3;
   move({x:view.x+(target.x-view.x)*p,y:view.y+(target.y-view.y)*p,k:view.k+(target.k-view.k)*p});
   if(t<1)anim.current=requestAnimationFrame(step);
  }
  anim.current=requestAnimationFrame(step);
 }
 const focus=entries.find(p=>p.s===selected);
 useEffect(()=>{
  show([]);
  if(focus)fly(focus.x,focus.y,view.k,sidebar);
  return stop;
 },[selected,sidebar,w,h,focus?.x,focus?.y,base,mx,my]);
 useEffect(()=>{
  const cancel=()=>{stop();show(old=>old.length?[]:old)};
  const tap=(e:Event)=>{stop();if(!(e.target as Element)?.closest('.mp-chooser'))show(old=>old.length?[]:old)};
  window.addEventListener('pointerdown',tap,true);window.addEventListener('wheel',cancel,{passive:true,capture:true});
  return ()=>{window.removeEventListener('pointerdown',tap,true);window.removeEventListener('wheel',cancel,true);stop()};
 },[]);
 function visit(g:Cluster){
  if(g.members.length===1){if(selected===g.s)fly(g.x,g.y,view.k,sidebar);else open(g.s);return}
  const gap=Math.max(...g.members.map(p=>Math.hypot(p.x-g.x,p.y-g.y)));
  if(view.k>=39.999||gap*base*40<18){show(g.members.map(e=>e.s));return}
  fly(g.x,g.y,bound(Math.max(view.k*2.35,85/(base*gap)),view.k,40),sidebar);
 }
 const labelSpace:{x:number,y:number,a:number,b:number}[]=[];
 const allow=(x:number,y:number,a:number,b:number)=>{
  if(x+a<0||x-a>w||y+b<0||y-b>h||labelSpace.some(p=>Math.abs(p.x-x)<p.a+a&&Math.abs(p.y-y)<p.b+b))return false;
  labelSpace.push({x,y,a,b});return true;
 };
 const markers=clusters.map(g=>{
  const x=screenX(g.x),y=screenY(g.y);
  const r=g.n===1?6:g.n<10?13:g.n<100?15:18;
  const title=g.members.length===1||g.s===selected?drawLabel(g.s):g.members.length+' '+plural(g.members.length,['место','места','мест']);
  if(x<-45||x>w+45||y<-60||y>h+35)return null;
  labelSpace.push({x,y,a:r+4,b:r+3});
  return {x,y,g,r,title};
 }).filter(x=>x!=null).sort((a,b)=>Number(b.g.s===selected)-Number(a.g.s===selected));
 const buttons=markers.map(({g,x,y,r,title})=>{
  const active=g.s===selected;
  const lx=bound(x,Math.min(w/2,title.length*3.5+7),Math.max(w/2,w-title.length*3.5-7));
  const below=y+r+14;
  const labelY=allow(lx,below,title.length*3.55+5,9)?below:allow(lx,y-r-15,title.length*3.55+5,9)?y-r-15:0;
  const tip=g.members.map(e=>e.s).join(' · ');
  return <g className={'mp-dot'+(active?' mp-selected':'')} key={g.members.map(e=>e.s).join(';')} tabIndex={0} role="button" aria-label={tip+' · '+g.n} aria-pressed={active}
    transform={'translate('+x+' '+y+')'} onClick={()=>visit(g)} onKeyDown={e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();visit(g)}}}>
    <title>{tip}</title><circle r={22} fill="transparent"/>
    <circle className="mp-spot" r={r}/>{g.n>1&&<text className="mp-count" y={.6} style={{fontSize:g.n>999?10:11.5}}>{g.n.toLocaleString('ru-RU')}</text>}
    {!!labelY&&<text x={lx-x} y={labelY-y} className="mp-name">{title}</text>}
   </g>
 });
 return <>
  <Geography {...{w,h,land,scale,left,top}}/>
  <svg className="mp-map" width={w} height={h} viewBox={'0 0 '+w+' '+h}>
   {scale<21&&countryLabels.map(([s,a,b])=>{
    const x=screenX(b),y=screenY(lat(a));
    return allow(x,y,s.length*4+10,23)?<text key={s} x={x} y={y} className="mp-region">{s}</text>:null;
   })}
   {scale>5&&towns.map((town,i)=>{
    if(!town.major&&scale<115)return null;
    const x=screenX(town.x),y=screenY(town.y);
    if(!allow(x,y+7,Math.max(town.s.length*3.6+10,town.major?58:47),town.major?24:20))return null;
    return <g key={i} className="mp-town" transform={'translate('+x+' '+y+')'}><circle r={1.65}/><text y={14}>{town.s}</text></g>
   })}
   {buttons}
  </svg>
  {picker.length>0&&<div className="mp-chooser float" onPointerDown={e=>e.stopPropagation()}>
   <strong>Места поблизости</strong>{picker.map(s=><button key={s} onClick={()=>{show([]);open(s)}}>{s}</button>)}
   <button onClick={()=>show([])}>Закрыть</button></div>}
 </>;
}
let savedLand='';
export function Places({tree,events,open,view,move,selected='',sidebar=!!selected}:Props){
 const [land,set]=useState(savedLand),[err,error]=useState(false),[reload,retry]=useState(0);
 useEffect(()=>{
  if(savedLand){set(savedLand);return}
  let active=true;error(false);
  fetch('./land.json',{cache:'force-cache'}).then(r=>r.json()).then(v=>{
   if(typeof v!=='string'||!v.startsWith('M'))throw Error();
   savedLand=v;if(active)set(v);
  }).catch(()=>{if(active)error(true)});
  return ()=>{active=false};
 },[reload]);
 const entries=toPoints(tree,events);
 return <><Surface label="Карта семьи" view={view} move={move}>{(w,h)=>
   <Scene {...{view,move,w,h,land,entries,selected,sidebar,open}}/>}</Surface>
 {(!entries.length||err)&&<div className="mapNote float mp-message"><MapPin/><strong>{err?'Не удалось загрузить карту':'Для этих событий на карте нет отметок'}</strong>
 {err&&<button className="primary" onClick={()=>retry(v=>v+1)}>Повторить</button>}</div>}
 <small className="mp-credits">Natural Earth · <a href="./map-licenses.txt" target="_blank" rel="noreferrer">World Atlas · Russia Cities Data</a></small>
 </>
}
