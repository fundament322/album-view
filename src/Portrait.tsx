import {useRef,useState} from 'react';
import type {Person} from './model';
import {fileURL} from './assets';

export function hasPortrait(p:Person){
 if(!p.photo)return false;
 if(p.photoOriginal===true)return true;
 const f=p.photoFrame;
 if(!f||f.length!==5||!f.every(Number.isFinite))return false;
 const [x,y,size,w,h]=f;
 return x>=0&&y>=0&&size>0&&x+size<=w&&y+size<=h;
}

// Keep the viewport square at every zoom level. A missing frame is never permission
// to use a full archive page or group photograph as a portrait.
export function Portrait({p,alt='',side,className='portraitDetail'}:{p:Person,alt?:string,side?:number,className?:string}){
 if(!p.photo||!hasPortrait(p))return null;
 const href=fileURL(p.photo);
 if(!href)return null;
 if(p.photoOriginal)return side===undefined?
   <img className={className} loading="lazy" decoding="async" alt={alt} src={href} style={{objectFit:'contain'}}/>:
   <image x={-side/2} y={-side/2} width={side} height={side} href={href} preserveAspectRatio="xMidYMid meet"/>;
 const [x,y,size,w,h]=p.photoFrame!;
 const coords=side===undefined?{}:{x:-side/2,y:-side/2,width:side,height:side};
 return <svg {...coords} className={side===undefined?className:undefined} role={alt?'img':undefined} aria-label={alt||undefined} aria-hidden={!alt}
    viewBox={[x,y,size,size].join(' ')} preserveAspectRatio="xMidYMid slice" overflow="hidden" style={{overflow:'hidden'}}>
   <image width={w} height={h} href={href}/>
 </svg>
}

export function MorePortraits({p}:{p:Person}){
 const ref=useRef<HTMLDialogElement>(null);
 const [active,choose]=useState(0);
 if(!p.photoExtras?.length)return null;
 const photos:Person[]=p.photoExtras.map(photo=>({...p,photo,photoOriginal:false,photoFrame:[0,0,800,800,800]}));
 if(hasPortrait(p))photos.unshift(p);
 return <div className="morePortraits">
   {photos.map((item,i)=><button type="button" key={item.photo} aria-label={'Увеличить портрет '+(i+1)} onClick={()=>{choose(i);ref.current?.showModal()}}><Portrait p={item}/></button>)}
   <dialog className="portraitZoom" aria-label="Портреты" ref={ref} onKeyDown={e=>e.stopPropagation()} onClick={()=>ref.current?.close()}>
     <button type="button" aria-label="Закрыть портрет">×</button>
     <Portrait p={photos[active]||photos[0]} alt={p.name}/>
   </dialog>
 </div>;
}
