import {mkdirSync, writeFileSync} from "node:fs";
const source='https://rodoslovnaya-gleba-g7p4.fundament322.chatgpt.site/api/family?edition=1';
const r=await fetch(source,{redirect:'error',signal:AbortSignal.timeout(90000)});
if(!r.ok||!r.headers.get('content-type')?.startsWith('application/octet-stream'))throw new Error('Edition unavailable, status '+r.status);
const buf=Buffer.from(await r.arrayBuffer());
let off=0;
function line(){
 const end=buf.indexOf(10,off);
 if(end<0||end>off+40)throw Error('Missing header');
 const str=buf.toString('utf8',off,end);
 off=end+1;return str;
}
if(line()!=='ALBUM01')throw Error('Invalid header');
const version=line(),count=Number(line());
if(!/^[a-f0-9-]{36}$/.test(version)||!Number.isSafeInteger(count)||count<1||count>10000)throw Error('Invalid edition');
const rows=[];
for(let i=0;i<count;i++){
 const size=buf.readUInt32BE(off);off+=4;
 if(size<29||size>18000000||size>buf.length-off)throw Error('Incomplete file');
 rows.push(buf.subarray(off,off+size));off+=size;
}
if(off!==buf.length)throw Error('Unexpected data');
mkdirSync('web/media',{recursive:true});
writeFileSync('web/album.bin', Buffer.concat([Buffer.from(version),rows[0]]));
for(let i=1;i<rows.length;i++)writeFileSync('web/media/'+i+'.bin',rows[i]);
console.log('Complete encrypted edition received. Media files:',rows.length-1);
