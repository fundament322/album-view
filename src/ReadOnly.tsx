'use client';
import {useEffect,useState} from 'react';
import {attach,clearAssets} from './assets';
import Page from './page';
import {normalize,type Tree} from './model';
type Album={tree:Tree,picture:(file:string)=>Promise<Blob>};
type State={tree?:Tree,error?:string,done?:number,total?:number,missing?:number};
export function ReadOnly({openAlbum}:{openAlbum:(hash:string)=>Promise<Album>}){
 const [state,set]=useState<State>({});
 const [warning,warn]=useState(true);
 useEffect(()=>{
  let active=true;
  const reload=()=>location.reload();
  window.addEventListener('hashchange',reload);
  async function load(){
   const data=await openAlbum(location.hash);
   if(!active)return;
   const tree=normalize(data.tree);
   const files=[...new Set([...tree.people.flatMap(p=>[p.photo,...(p.photoExtras||[])]),...tree.items.map(e=>e.file)].filter((k):k is string=>!!k))];
   const total=files.length;
   let done=0,missing=0;
   set({done,total});
   async function fetchNext(){
    while(active&&files.length){
     const key=files.shift()!;
     try{
      const blob=await data.picture(key);
      if(!active)return;
      attach(key,blob);
     }catch{missing++}
     if(active)set({done:++done,total});
    }
   }
   await Promise.all(Array.from({length:Math.min(5,total)},fetchNext));
   if(active)set({tree,missing});
  }
  load().catch(e=>{if(active)set({error:e.message||'connection'})});
  return ()=>{active=false;window.removeEventListener('hashchange',reload);clearAssets()};
 },[openAlbum]);
 if(state.tree)return <><Page initialTree={state.tree}/>{warning&&!!state.missing&&<aside role="status" className="mediaWarning">Часть фотографий не загрузилась.
  <button onClick={()=>location.reload()}>Повторить</button><button onClick={()=>warn(false)}>Закрыть</button></aside>}</>;
 const {error,done,total}=state;
 return <main className="loading familyStart" aria-live="polite">
  <h1>Семейное древо</h1>
  {error==='link'?<p>Откройте ссылку от родных целиком, вместе с частью после знака #.</p>:
   error==='browser'?<p>Откройте семейную ссылку в Safari, Chrome или другом современном браузере.</p>:
   error?<><p>Не удалось загрузить семейный альбом. Проверьте подключение к интернету.</p><button onClick={()=>location.reload()}>Попробовать ещё раз</button></>:
   total?<><p>Загружаем фотографии и документы · {done} из {total}</p><progress value={done} max={total}/></>:<p>Открываем семейный альбом…</p>}
 </main>;
}
