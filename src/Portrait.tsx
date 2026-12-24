import type {Person} from './model';
import {fileURL} from './assets';

// Use the unaltered family image as the source, with a different SVG
// viewport for each person. The archive always shows the complete image.
export function Portrait({p,alt=''}:{p:Person,alt?:string}){
 if(!p.photo)return null;
 if(!p.photoFrame)return <img loading="lazy" decoding="async" alt={alt} src={fileURL(p.photo)}/>;
 const [x,y,size,w,h]=p.photoFrame;
 return <svg className="portraitDetail" role={alt?'img':undefined} aria-label={alt||undefined} aria-hidden={!alt}
    viewBox={[x,y,size,size].join(' ')} overflow="hidden">
   <image width={w} height={h} href={fileURL(p.photo)}/>
 </svg>
}
