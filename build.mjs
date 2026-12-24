import {build,transform} from 'esbuild';
import {readFileSync,writeFileSync} from 'node:fs';
await build({entryPoints:['src/viewer.tsx'],outfile:'web/viewer.js',bundle:true,jsx:'automatic',platform:'browser',format:'iife',target:'es2019',define:{'process.env.NODE_ENV':'"production"'},minify:true,charset:'utf8',legalComments:'eof'});
const css=['globals','review','archiveview','timebook','places','siblings'].map(x=>readFileSync('src/'+x+'.css','utf8')).join('\n');
writeFileSync('web/album.css',(await transform(css,{loader:'css',minify:true,charset:'utf8'})).code);
