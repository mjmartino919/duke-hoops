// Finds the post-game video for each Duke game and saves it to data/pressers.json.
// GoDuke.com comes first. YouTube fills in when GoDuke has nothing for a game yet.
// Every run also checks that each saved video still exists, and replaces or removes dead ones.
import {readFile,writeFile} from 'node:fs/promises';
const FILE=new URL('../data/pressers.json',import.meta.url), HOUR=36e5;
const GODUKE='GoDuke';
const CHANNELS=[
  ['Duke Basketball','UC9KCzNMmf0IRcEIsFDgt2bg'],
  ['March Madness','UCKjEtnnXEHsXE9IvCb92V7g'],
  ['ACC Digital Network','UC0hy7TcR1gGD8nQBqrF2FaA'],
  ['Sports Illustrated','UC1m5rqbdOaVhe6OVI97N1Ug'],
  ['Blue Devil Nation','UCRaefE10iqwcxW9PnsXy4yw'],
];
const ORDER=[GODUKE,...CHANNELS.map(c=>c[0])];

/* ---------- which videos count ---------- */
const YES=/press conf|presser|post-?\s?game|speaks?\b|talks?\b|media conf|breaks down|\bon duke.s (win|loss)/i;
const NO=/every bucket|highlight|exclusive|full game|preview|pre-?game|preseason|media day|tipoff|women|wbb|football|diaz|#shorts/i;
export const isPresser=(title,source)=>YES.test(title)&&!NO.test(title)&&(/scheyer/i.test(title)
  ||(source===GODUKE&&/(^|duke )(postgame )?press conf|postgame:/i.test(title))       // "Evans & Harris Postgame: Virginia", but not a visiting coach's
  ||(source==='Duke Basketball'&&/press|post-?\s?game/i.test(title))||/^duke\b.*press conf/i.test(title));

/* ---------- which game a video is about ---------- */
const plain=s=>` ${s.toLowerCase().replace(/&/g,' and ').replace(/['’.]/g,'').replace(/[^a-z0-9]+/g,' ').replace(/\bstate\b/g,'st').trim()} `;
export const namesOf=t=>({words:[...new Set([t.location,t.shortDisplayName,t.nickname,t.displayName].filter(Boolean).map(plain))],abbr:t.abbreviation||''});
// Length of the longest opponent name found in the title, so "Virginia Tech" beats "Virginia".
const named=(title,o)=>Math.max(0,...o.words.filter(w=>plain(title).includes(w)).map(w=>w.length),
  o.abbr.length>1&&new RegExp(`\\b${o.abbr.replace(/\W/g,'\\$&')}\\b`).test(title)?o.abbr.length:0);
export function gameFor(v,games){
  const after=(g,max)=>v.at-g.at>1.5*HOUR&&v.at-g.at<max;
  const hits=games.map(g=>[g,named(v.title,g.opp)]).filter(h=>h[1]), best=Math.max(0,...hits.map(h=>h[1]));
  if(best) return hits.filter(h=>h[1]===best&&after(h[0],120*HOUR)).map(h=>h[0]).at(-1);   // the title has to agree
  return games.filter(g=>after(g,40*HOUR)).at(-1);                                          // the title names no opponent, so go by time
}
const rank=p=>{ const i=ORDER.indexOf(p.source); return (i<0?99:i)*2+(p.alt?1:0); };
export function match(games,found,saved){
  const by=new Map(saved.map(p=>[p.game,p]));
  for(const v of [...found].sort((a,b)=>a.at-b.at)){
    const g=gameFor(v,games); if(!g) continue;
    const {at,title,...p}={game:g.id,...v}; if(!/scheyer/i.test(title)) p.alt=true;       // players only: keep looking for the coach
    if(!by.has(g.id)||rank(p)<rank(by.get(g.id))) by.set(g.id,p);
  }
  return games.filter(g=>by.has(g.id)).map(g=>by.get(g.id));
}

/* ---------- reading the sources ---------- */
const text=s=>s.replace(/&quot;/g,'"').replace(/&#39;/g,"'").replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&amp;/g,'&');
export const parseFeed=xml=>[...xml.matchAll(/<entry>[\s\S]*?<\/entry>/g)].map(([e])=>({
  video:e.match(/<yt:videoId>(.*?)</)?.[1],title:text(e.match(/<title>(.*?)</)?.[1]||''),at:Date.parse(e.match(/<published>(.*?)</)?.[1])}));
export const parseGoDuke=list=>list.filter(x=>x.sport_shortname==='mbball'&&x.format==='Video'&&x.free&&x.jwplayer_id)
  .map(x=>({video:x.jwplayer_id,page:String(x.id),title:x.title,at:Date.parse(x.date_utc)}));

if(process.argv[1]===new URL(import.meta.url).pathname){
  const req=u=>fetch(u,{signal:AbortSignal.timeout(20000)});
  const get=async u=>{ const r=await req(u); if(!r.ok) throw Error(`${r.status} ${u}`); return r; };
  const jw=id=>'https://cdn.jwplayer.com/v2/media/'+id;
  // Only a clear "gone" answer counts as dead. A timeout or a busy server doesn't.
  const dead=async p=>{ try{
    const r=await req(p.source===GODUKE?jw(p.video):'https://www.youtube.com/oembed?format=json&url='+encodeURIComponent('https://www.youtube.com/watch?v='+p.video));
    return [400,401,403,404,410].includes(r.status);
  }catch{ return false; } };

  const base='https://site.api.espn.com/apis/site/v2/sports/basketball/mens-college-basketball/teams/150/schedule?seasontype=';
  const ev=(await Promise.all([2,3].map(t=>get(base+t).then(r=>r.json()).then(j=>j.events||[]).catch(e=>{ if(t===2) throw e; return []; })))).flat();
  const games=ev.filter(e=>e.competitions[0].status.type.completed).map(e=>({id:String(e.id),at:Date.parse(e.date),
    opp:namesOf(e.competitions[0].competitors.find(c=>String(c.id)!=='150').team)})).sort((a,b)=>a.at-b.at);

  const found=[]; let ok=0;
  const read=async(source,fn)=>{ try{ const l=await fn(); ok++; const k=l.filter(v=>isPresser(v.title,source)); console.log(`${source}: ${k.length} of ${l.length}`); found.push(...k.map(v=>({...v,source}))); }catch(e){ console.warn(`${source}: ${e.message}`); } };
  await read(GODUKE,async()=>parseGoDuke(await (await get('https://goduke.com/services/allaccess.ashx/media/get?type=Archive&category=12&sport=7&count=100')).json()));
  for(const [source,id] of CHANNELS) await read(source,async()=>parseFeed(await (await get('https://www.youtube.com/feeds/videos.xml?channel_id='+id)).text()));
  if(!ok) throw Error('No video source could be read');

  const saved=JSON.parse(await readFile(FILE,'utf8')), bad=new Set();
  let out=match(games,found,saved);
  for(let i=0;i<3;i++){                                   // a replacement gets checked too
    const gone=(await Promise.all(out.map(async p=>await dead(p)?p.video:null))).filter(Boolean); if(!gone.length) break;
    gone.forEach(v=>{ bad.add(v); console.log('Gone: '+v); });
    out=match(games,found.filter(v=>!bad.has(v.video)),saved.filter(p=>!bad.has(p.video)));
  }
  for(const p of out) if(p.source===GODUKE&&!p.mp4) try{  // length, and a plain file for browsers that can't play the stream
    const m=(await (await get(jw(p.video))).json()).playlist[0], s=Math.round(m.duration);
    p.length=`${Math.floor(s/60)}:${String(s%60).padStart(2,'0')}`;
    p.mp4=(m.sources.find(x=>x.label==='720p')||m.sources.filter(x=>x.type==='video/mp4').at(-1))?.file||'';
  }catch(e){ console.warn(e.message); }
  await writeFile(FILE,'[\n'+out.map(p=>JSON.stringify(p)).join(',\n')+'\n]\n');
  const no=games.filter(g=>!out.some(p=>p.game===g.id));
  console.log(`${out.length} of ${games.length} games have a video, ${out.filter(p=>p.source===GODUKE).length} from GoDuke${no.length?'. Missing: '+no.map(g=>g.opp.words[0].trim()).join(', '):''}`);
}
