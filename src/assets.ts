const urls=new Map<string,string>();
export function fileURL(key:string){return urls.get(key)||''}
export function attach(key:string,blob:Blob){
 const prev=urls.get(key);
 if(prev)URL.revokeObjectURL(prev);
 urls.set(key,URL.createObjectURL(blob));
}
export function clearAssets(){
 for(const value of urls.values())URL.revokeObjectURL(value);
 urls.clear();
}
export function initials(name:string){
 const parts=name.split(/[,(]/)[0].trim().split(/\s+/);
 return (parts[0]?.[0]||'?')+(parts.length>=3?parts[parts.length-1][0]:parts.length===2&&!/(ич|на)$/.test(parts[1])?parts[1][0]:'')
}
