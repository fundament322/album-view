// The reading key stays in the link fragment and in this browser.
export async function album(hash){
  const token=hash.slice(1);
  if(!/^[a-zA-Z0-9_-]{43}$/.test(token))throw Error('link');
  if(!globalThis.crypto?.subtle)throw Error('browser');
  const bytes=Uint8Array.from(atob(token.replace(/-/g,'+').replace(/_/g,'/')+'='),c=>c.charCodeAt(0));
  const key=await crypto.subtle.importKey('raw',bytes,'AES-GCM',false,['decrypt']);
  const decode=new TextDecoder();
  const encode=new TextEncoder();
  async function get(path){
    const r=await fetch(path,{credentials:'omit',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer'});
    if(!r.ok)throw Error('connection');
    return new Uint8Array(await r.arrayBuffer());
  }
  const doc=await get('./album.bin');
  const edition=decode.decode(doc.subarray(0,36));
  if(!/^[0-9a-f-]{36}$/.test(edition))throw Error('connection');
  const read=async (n,raw)=>new Uint8Array(await crypto.subtle.decrypt({
    name:'AES-GCM',iv:raw.subarray(0,12),additionalData:encode.encode(edition+'/'+n)
  },key,raw.subarray(12)));
  const catalog=await read(0,doc.subarray(36)).catch(()=>{throw Error('link')});
  const {tree,entries}=JSON.parse(decode.decode(catalog));
  async function picture(file){
    const n=entries.indexOf(file)+1;
    if(!n)throw Error('image');
    const data=await read(n,await get('./media/'+n+'.bin?v='+edition));
    const type=['image/jpeg','image/png','image/webp','image/gif'][data[0]];
    if(!type)throw Error('image');
    return new Blob([data.subarray(1)],{type});
  }
  return {tree,picture};
}
