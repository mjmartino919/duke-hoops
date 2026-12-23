// Finds the postgame press conference for each recent Duke game and saves it to data/pressers.json.
import {readFile,writeFile} from 'node:fs/promises';
const FILE=new URL('../data/pressers.json',import.meta.url);
// Best source first. A better source replaces a lesser one for the same game.
const CHANNELS=[
  ['Duke Basketball','UC9KCzNMmf0IRcEIsFDgt2bg'],
  ['March Madness','UCKjEtnnXEHsXE9IvCb92V7g'],
  ['ACC Digital Network','UC0hy7TcR1gGD8nQBqrF2FaA'],
  ['Sports Illustrated','UC1m5rqbdOaVhe6OVI97N1Ug'],
  ['Blue Devil Nation','UCRaefE10iqwcxW9PnsXy4yw'],
];
const YES=/press conf|presser|post-?\s?game|speaks?\b|talks?\b|media conf|breaks down|\bon duke.s (win|loss)/i;
const NO=/every bucket|highlight|exclusive|full game|preview|pregame|media day|tipoff|women|wbb|football|diaz|#shorts/i;
const text=s=>s.replace(/&amp;/g,'&').replace(/&quot;/g,'"').replace(/&#39;/g,"'").replace(/&lt;/g,'<').replace(/&gt;/g,'>');
export const isPresser=(title,channel)=>YES.test(title)&&!NO.test(title)&&
  (/scheyer/i.test(title)||(channel==='Duke Basketball'&&/press|post-?\s?game/i.test(title))||/^duke\b.*press conf/i.test(title));
export const parseFeed=xml=>[...xml.matchAll(/<entry>[\s\S]*?<\/entry>/g)].map(([e])=>({
  video:e.match(/<yt:videoId>(.*?)</)?.[1],title:text(e.match(/<title>(.*?)</)?.[1]||''),at:Date.parse(e.match(/<published>(.*?)</)?.[1])}));
export function match(games,found,saved){
  const by=new Map(saved.map(p=>[p.game,p])), order=n=>{ const i=CHANNELS.findIndex(c=>c[0]===n); return i<0?99:i; };
  // Each video belongs to the latest game that tipped at least 90 minutes before it was posted.
  for(const v of found.sort((a,b)=>a.at-b.at)){
    const g=games.filter(g=>v.at-g.at>54e5&&v.at-g.at<40*36e5).at(-1); if(!g) continue;
    const old=by.get(g.id);
    if(!old||order(v.source)<order(old.source)) by.set(g.id,{game:g.id,video:v.video,length:'',source:v.source});
  }
  return [...by.values()];
}
if(process.argv[1]===new URL(import.meta.url).pathname){
  const get=async u=>{ const r=await fetch(u); if(!r.ok) throw Error(`${r.status} ${u}`); return r; };
  const base='https://site.api.espn.com/apis/site/v2/sports/basketball/mens-college-basketball/teams/150/schedule?seasontype=';
  const ev=(await Promise.all([2,3].map(t=>get(base+t).then(r=>r.json()).then(j=>j.events||[]).catch(e=>{ if(t===2) throw e; return []; })))).flat();
  const games=ev.filter(e=>e.competitions[0].status.type.completed).map(e=>({id:String(e.id),at:Date.parse(e.date)})).sort((a,b)=>a.at-b.at);
  const found=[]; let ok=0;
  for(const [source,id] of CHANNELS) try{
    const xml=await (await get('https://www.youtube.com/feeds/videos.xml?channel_id='+id)).text(); ok++;
    for(const v of parseFeed(xml)) if(isPresser(v.title,source)) found.push({...v,source});
  }catch(e){ console.warn(String(e)); }
  if(!ok) throw Error('No YouTube feed could be read');
  const saved=JSON.parse(await readFile(FILE,'utf8')), out=match(games,found,saved);
  await writeFile(FILE,'[\n'+out.map(p=>JSON.stringify(p)).join(',\n')+'\n]\n');
  console.log(`${found.length} candidates, ${out.length} saved (was ${saved.length})`);
}
