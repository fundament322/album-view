import {build} from 'esbuild';
await build({entryPoints:['src/viewer.tsx'],outfile:'web/viewer.js',bundle:true,jsx:'automatic',platform:'browser',format:'iife',target:'es2019',define:{'process.env.NODE_ENV':'"production"'},minify:true,legalComments:'eof'});
