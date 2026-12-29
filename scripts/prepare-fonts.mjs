// Download the site's existing Google Fonts for local, cacheable delivery.
// Run manually: node scripts/prepare-fonts.mjs
import { mkdir, writeFile } from 'node:fs/promises';
const destination=new URL('../public/fonts/',import.meta.url);
await mkdir(destination,{recursive:true});
const source='https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@400..700&family=Inter:wght@400..600&family=IBM+Plex+Mono:wght@400;500&display=swap';
const response=await fetch(source,{headers:{'User-Agent':'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36'}});
if(!response.ok) throw new Error('Font stylesheet unavailable');
const stylesheet=await response.text();
const faces=[];
for(const match of stylesheet.matchAll(/\/\* (latin(?:-ext)?) \*\/\s*(@font-face \{[\s\S]*?\})/g)) {
  const [,subset,block]=match;
  const family=block.match(/font-family: '([^']+)'/)[1];
  const weight=block.match(/font-weight: ([^;]+)/)[1].replaceAll(' ','-');
  const remote=block.match(/url\(([^)]+)\)/)[1];
  const filename=family.toLowerCase().replaceAll(' ','-')+'-'+weight+'-'+subset+'.woff2';
  const font=await fetch(remote);
  if(!font.ok) throw new Error('Font unavailable: '+family);
  const bytes=Buffer.from(await font.arrayBuffer());
  await writeFile(new URL(filename,destination),bytes);
  faces.push(block.replace(remote,'/fonts/'+filename));
  console.log(filename+': '+bytes.length+' bytes');
}
if(faces.length<4) throw new Error('Expected all three typefaces');
for(const family of ['spacegrotesk','inter','ibmplexmono']) {
  const license=await fetch('https://raw.githubusercontent.com/google/fonts/main/ofl/'+family+'/OFL.txt');
  if(!license.ok) throw new Error('Font license unavailable: '+family);
  await writeFile(new URL('OFL-'+family+'.txt',destination),await license.text());
}
await writeFile(new URL('../src/fonts.css',import.meta.url),'/* Locally hosted fonts. Licenses: public/fonts/OFL-*.txt. */\n'+faces.join('\n'));
