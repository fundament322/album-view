import React,{useEffect,useMemo,useState,useRef} from 'react';
import {createRoot} from 'react-dom/client';
import {DescendantList} from './descendants';
import {Fan,home,Zoom} from './fan';
import {kinship,relatives} from './kin';
import {treeSchema,byId,join,lifespan,genWord} from './model';
import {album} from './open.js';
import {Users,Search,ChevronRight,ChevronLeft,BookOpen,Home,X,Network,Image as Frame,RotateCcw} from 'lucide-react';

const norm=s=>s.toLowerCase().replace(/ё/g,'е').trim();
const mount=createRoot(document.getElementById('root'));
function Photo({file,title,photo,show,portrait=false}){
 const [url,set]=useState(''),[tryNo,retry]=useState(0);
 useEffect(()=>{
  let dead=false,src='';
  set('');
  photo(file).then(blob=>{if(!dead){src=URL.createObjectURL(blob);set(src)}}).catch(()=>{if(!dead)set('failed')});
  return ()=>{dead=true;if(src)URL.revokeObjectURL(src)};
 },[file,tryNo]);
 if(!url)return <p role="status">Загружаем снимок…</p>;
 if(url==='failed')return <button className="pill" onClick={()=>retry(tryNo+1)}><RotateCcw/>Загрузить снимок снова</button>;
 return <button className={'pic'+(portrait?' portrait':'')} aria-label={'Увеличить · '+title} onClick={()=>show({url,title})}><img alt={title} src={url}/><span>Увеличить</span></button>
}
function Viewer({tree,photo}){
 const [focus,center]=useState(tree.root),[view,move]=useState(home),[gens,depth]=useState(innerWidth<660?4:innerWidth<950?5:8);
 const [mode,go]=useState({page:'fan'}),[q,search]=useState(''),[image,show]=useState(null),[zoomed,zoom]=useState(false);
 const fan=useMemo(()=>({...tree,people:tree.people.map(p=>({...p,photo:undefined}))}),[tree]);
 const rel=useMemo(()=>kinship(tree,focus),[focus,tree]);
 const people=useMemo(()=>tree.people.filter(p=>p.name).sort((a,b)=>a.name.localeCompare(b.name,'ru')),[tree]);
 const active=byId(tree,focus),person=byId(tree,mode.id),scroll=useRef(null);
 const link=p=>rel.get(p.id)?.label;
 const back=()=>{if(mode.prev)go(mode.prev);else go({page:'fan'})};
 const open=(p)=>{if(p?.name)go({page:'card',id:p.id,prev:{...mode,pos:scroll.current?.scrollTop||0}})};
 const close=()=>{show(null);zoom(false)};
 useEffect(()=>{if(scroll.current)scroll.current.scrollTop=mode.pos||0},[mode]);
 useEffect(()=>{const key=e=>{if(e.key==='Escape'){if(image)close();else back()}};window.addEventListener('keydown',key);return ()=>window.removeEventListener('keydown',key)});
 function select(id){center(id);go({page:'fan'});move(home);search('')}
 function row(p,label){
  return <button className="row" key={p.id} onClick={()=>open(p)}><span className="initial">{p.name[0]}</span><span>{p.name}<small>{join(label,lifespan(p),p.nameStatus==='reading'&&'Имя требует сверки')}</small></span><ChevronRight/></button>
 }
 const list=()=>{search('');go({page:'list'})};
 const found=people.filter(p=>norm(join(p.name,link(p),p.birth,p.birthplace,p.death)).includes(norm(q)));
 const events=person?tree.items.filter(e=>e.people.includes(person.id)):[];
 return <main className="app">
 {mode.page==='fan'&&<>
 <Fan {...{tree:fan,focus,gens,view,move}} choose={(_,x)=>open(x)}/>
 <header><button className="pill" onClick={()=>select(tree.root)}><Home/>К началу</button><button className="pill green" onClick={list}><Users/>Вся семья</button></header>
 <footer><button className="focus" onClick={()=>open(active)}><BookOpen/><span>Открыть карточку<small>{active.name}</small></span><ChevronRight/></button>
 <div className="tools"><select className="pill" aria-label="Число поколений" value={gens} onChange={e=>{depth(Number(e.target.value));move(home)}}>{[3,4,5,6,7,8,9,10].map(n=><option key={n} value={n}>{n} {genWord(n)}</option>)}</select><Zoom {...{view,move}}/></div></footer>
 </>}
 {mode.page!=='fan'&&<>
 <header className="bar"><button className="pill" onClick={back}><ChevronLeft/>Назад</button>{person?<button className="pill green" onClick={()=>select(person.id)}><Network/>В центр</button>:<button className="pill green" onClick={()=>go({page:'fan'})}>Древо</button>}</header>
 <div className="scroll" ref={scroll}><div className="paper">
 {person?<article key={person.id}>
 <small>{join(link(person),person.nameStatus==='role'&&'Имя неизвестно',person.nameStatus==='reading'&&'Имя требует сверки',person.nameStatus==='inferred'&&'Имя по отчествам детей')}</small>
 <h1>{person.name}</h1>
 <DescendantList tree={tree} person={person} open={open}/>
 {person.photo&&<Photo file={person.photo} title={person.name} photo={photo} show={show} portrait/>}
 {(person.birth||person.birthplace)&&<p><b>Рождение</b> · {join(person.birth,person.birthplace)}</p>}
 {(person.death||person.deathplace)&&<p><b>Смерть</b> · {join(person.death,person.deathplace)}</p>}
 {person.bio&&<p>{person.bio}</p>}
 {person.notes&&<section className="note"><h2>Заметки</h2><p>{person.notes}</p></section>}
 {events.length>0&&<h2>Из семейного архива</h2>}
 {events.map(e=><section key={e.id} className="event"><h3>{e.title}</h3><small>{join(e.date,e.place)}</small>
 {e.file&&<Photo file={e.file} title={e.title} photo={photo} show={show}/>}<p>{e.text}</p>
 {e.transcription&&<details><summary>Читать расшифровку</summary><p>{e.transcription}</p></details>}</section>)}
 <h2>Семья</h2>{relatives(tree,person).map(([label,p])=>row(p,label))}
 <button className="pill green all" onClick={list}><Users/>Все родственники</button>
 </article>:<>
 <h1>Вся семья</h1><p>Выбери человека, чтобы прочитать его историю и посмотреть фотографии.</p>
 <label className="find"><Search/><input placeholder="Имя, фамилия или год" aria-label="Поиск по семье" type="search" value={q} onChange={e=>search(e.target.value)}/></label>
 {!q&&<><h2>В центре дерева</h2>{row(active,'')}{relatives(tree,active).map(([label,p])=>row(p,label))}</>}
 <h2>{!q?'По алфавиту':'Результаты поиска'} · {found.length}</h2>
 {found.map(p=>row(p,link(p)))}
 {!found.length&&<p>Совпадений нет. Попробуй ввести часть имени.</p>}
 </>}
 </div></div></>}
 {image&&<div className="screen" role="dialog" aria-modal="true" aria-label={image.title}>
 <button className="pill" autoFocus onClick={close}><X/>Закрыть</button><button className="big" onClick={()=>zoom(!zoomed)} aria-label="Изменить масштаб"><img className={zoomed?'biggest':''} src={image.url} alt={image.title}/></button></div>}
 </main>
}
function problem(kind){
 const text=kind==='browser'?'Попробуйте открыть ссылку в браузере телефона, например в Safari или Chrome.':kind==='link'?'Для просмотра нужна полная ссылка из приглашения. Откройте её целиком из сообщения от родных.':'Не удалось загрузить семейный альбом. Проверьте подключение к интернету и попробуйте ещё раз.';
 mount.render(<main className="loading"><BookOpen/><h1>Семейное древо</h1><p>{text}</p>{kind!=='link'&&<button className="pill green" onClick={()=>location.reload()}>Попробовать снова</button>}</main>);
}
album(location.hash).then(({tree,picture})=>mount.render(<Viewer tree={treeSchema.parse(tree)} photo={picture}/>)).catch(e=>problem(e.message));
window.addEventListener('hashchange',()=>location.reload());
