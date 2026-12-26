// Redraws icons/launch-3/*.png, the still iOS shows while the app opens from the home screen,
// and prints the <link> tags for index.html. Needs Playwright: node scripts/launch-stills.mjs
import {createRequire} from 'node:module';
import {mkdirSync,readFileSync} from 'node:fs';
const {chromium}=createRequire(import.meta.url)('playwright');
// width, height, pixel ratio of each iPhone screen
const SIZES=[[440,956,3],[420,912,3],[402,874,3],[430,932,3],[393,852,3],[390,844,3],[428,926,3],[375,812,3],[414,896,3],[414,896,2],[375,667,2]];
const root=new URL('../',import.meta.url), read=f=>readFileSync(new URL(f,root),'utf8');
const out=new URL('icons/launch-3/',root); mkdirSync(out,{recursive:true});
const page=read('index.html'), css=page.match(/<style>([^]*?)<\/style>/)[1], code=page.match(/<script id="splash-code">([^]*?)<\/script>/)[1];
const b=await chromium.launch();
for(const [w,h,r] of SIZES){
  const p=await b.newPage({viewport:{width:w,height:h},deviceScaleFactor:r});
  await p.setContent(`<meta name="theme-color"><style>body{margin:0}${css}#splash :is(.ban,.hoop){display:none}</style>`);
  await p.addScriptTag({content:code});
  const f=`${w*r}x${h*r}.png`;
  await p.screenshot({path:new URL(f,out).pathname});
  console.log(`<link rel="apple-touch-startup-image" media="(device-width:${w}px) and (device-height:${h}px) and (-webkit-device-pixel-ratio:${r}) and (orientation:portrait)" href="icons/launch-3/${f}">`);
  await p.close();
}
await b.close();
