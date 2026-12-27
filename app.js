/* Duke Hoops. No build step: edit and reload.
   Data: ESPN's public JSON feeds (read straight from the phone) and data/pressers.json. */
{
const DUKE='150', SITE='https://site.api.espn.com/apis/', CBB='sports/basketball/mens-college-basketball/';
const SOCIAL='https://www.threads.com/@dukembb';   // address the Social tab opens. The tab is hidden when this is empty.
const PREVIEW=window.PREVIEW||null;               // saved copy of the feeds, only in the preview build
const $=s=>document.querySelector(s), view=$('#view');
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const now=()=>PREVIEW?new Date(PREVIEW.at):new Date();
const ui={stats:'players',standings:'acc',game:'summary',box:'duke',plays:'scoring',sort:'avgPoints',nba:'games',nsort:'avgPoints'};
const mem={}, scrollPos={};
let asked=0;                                      // when the last pull to refresh started: anything saved earlier is fetched again
let route='', timer, seq=0;

/* ---------- data ---------- */
async function json(url){
  const r=await fetch(url,{cache:'no-store'}); if(!r.ok) throw Error(r.status); return r.json();
}
// Keeps a compact copy so the app opens instantly and still reads offline.
async function load(key,ttl,fn){
  if(PREVIEW){ if(PREVIEW.cache[key]) return structuredClone(PREVIEW.cache[key]); throw Error('not in preview'); }
  if(!mem[key]) try{ mem[key]=JSON.parse(localStorage.getItem('dh2:'+key)); }catch{}
  const m=mem[key];
  if(m&&Date.now()-m.t<ttl&&(m.t>=asked||ttl>=864e5)) return m.v;   // finished games don't change, so they stay saved
  try{
    const v=await fn(); mem[key]={t:Date.now(),v};
    try{ localStorage.setItem('dh2:'+key,JSON.stringify(mem[key])); }catch{}
    return v;
  }catch(e){ if(m) return m.v; throw e; }
}
const tvOf=b=>(b||[]).map(x=>({n:x.media?.shortName||x.station||'',t:x.type?.shortName||''}))
  .filter(x=>x.n&&!/radio/i.test(x.t)&&!/ERADM|SXM/.test(x.n)).map(x=>x.n)[0]||'';
const dash=r=>String(r||'').replace(/-/g,'–');
const withConf=(all,conf)=>all?dash(all)+(conf?` (${dash(conf)})`:''):'';
const rankOf=r=>r>0&&r<=25?r:0;
function side(c){
  const t=c.team, R=c.record||c.records||[], rec=k=>{ const x=R.find(r=>r.type===k); return x?x.displayValue||x.summary:''; };
  return {id:String(t.id),abbr:t.abbreviation,name:t.shortDisplayName||t.nickname||t.location,
    color:t.color||'',rank:rankOf(c.curatedRank?.current??c.rank),score:c.score?.displayValue??c.score??'',
    rec:withConf(rec('total'),rec('vsconf')),line:(c.linescores||[]).map(l=>l.displayValue),poss:!!c.possession};
}
function gameOf(e,c){
  const s=c.status, T=s.type, h=c.competitors.find(x=>x.homeAway==='home'), a=c.competitors.find(x=>x!==h);
  return {id:String(e.id),date:c.date||e.date,tbd:(c.timeValid??e.timeValid)===false,state:T.state,done:!!T.completed,
    detail:(T.shortDetail||T.detail||'').replace(' - ',' · '),neutral:!!c.neutralSite,tv:tvOf(c.broadcasts),
    venue:c.venue?.fullName||'',city:[c.venue?.address?.city,c.venue?.address?.state].filter(Boolean).join(', '),
    note:c.notes?.[0]?.headline||c.notes?.[0]?.text||'',home:side(h),away:side(a)};
}
const schedule=()=>load('sched',45e3,async()=>{
  const u=SITE+'site/v2/'+CBB+'teams/150/schedule?seasontype=';
  const [reg,post]=await Promise.all([json(u+2),json(u+3).catch(()=>({events:[]}))]);
  const seen={}; for(const e of [...reg.events,...(post.events||[])]) seen[e.id]=gameOf(e,e.competitions[0]);
  return {year:(reg.requestedSeason||reg.season).year,record:reg.team.recordSummary||'',standing:reg.team.standingSummary||'',
    games:Object.values(seen).sort((a,b)=>a.date<b.date?-1:1)};
});
const summary=(id,ttl)=>load('g'+id,ttl,async()=>{
  const j=await json(SITE+'site/v2/'+CBB+'summary?event='+id), c=j.header.competitions[0], g=gameOf(j.header,c);
  const v=j.gameInfo?.venue;
  if(v){ g.venue=v.fullName||g.venue; g.city=[v.address?.city,v.address?.state].filter(Boolean).join(', '); }
  g.att=j.gameInfo?.attendance||0;
  g.box={}; for(const p of j.boxscore?.players||[]){ const s=p.statistics?.[0]; if(!s) continue;
    g.box[p.team.id]={labels:s.labels||s.names,totals:s.totals||[],rows:(s.athletes||[]).filter(a=>a.stats?.length&&!a.didNotPlay)
      .map(a=>({n:a.athlete.shortName,p:a.athlete.position?.abbreviation||'',s:a.starter,v:a.stats}))}; }
  g.team={}; if(g.state!=='pre') for(const t of j.boxscore?.teams||[]) g.team[t.team.id]=Object.fromEntries((t.statistics||[]).map(s=>[s.name,s.displayValue]));
  g.plays=(j.plays||[]).map(p=>({t:p.clock?.displayValue||'',q:p.period?.displayValue||'',x:p.text,s:!!p.scoringPlay,a:p.awayScore,h:p.homeScore,m:String(p.team?.id||'')}));
  const wp=j.winprobability?.at(-1); g.wp=wp?wp.homeWinPercentage:null;
  return g;
});
const players=year=>load('players',6e5,async()=>{
  const j=await json('https://site.web.api.espn.com/apis/site/v2/'+CBB+'teams/150/athletes/statistics?season='+year);
  const flat=cs=>Object.fromEntries(cs.flatMap(c=>c.stats.map(s=>[s.name,s.displayValue])));
  return {team:flat(j.teamTotals),rows:(j.results.find(r=>r.name==='game')||j.results[0]).leaders
    .map(l=>({id:String(l.athlete.id),n:l.athlete.shortName,full:l.athlete.displayName,p:l.athlete.position?.abbreviation||'',...flat(l.statistics)}))};
});
const standings=()=>load('acc',6e5,async()=>{
  const j=await json(SITE+'v2/'+CBB+'standings?group=2');
  return j.standings.entries.map(e=>{ const s=Object.fromEntries(e.stats.map(x=>[x.type,x])), d=k=>s[k]?.displayValue||'';
    return {id:String(e.team.id),n:e.team.shortDisplayName||e.team.location,conf:d('vsconf'),all:d('total'),strk:d('streak'),
      opp:d('avgpointsagainst'),pf:d('avgpointsfor'),home:d('home'),road:d('road'),ap:d('vsaprankedteams')}; })
    .sort((a,b)=>pct(b.conf)-pct(a.conf)||wins(b.conf)-wins(a.conf)||pct(b.all)-pct(a.all)||wins(b.all)-wins(a.all));
});
const wins=r=>+r.split('-')[0]||0;
const pct=r=>{ const [w,l]=r.split('-').map(Number); return w+l?w/(w+l):.5; };
// Every Division I team's current record. A big file, so only the Top 25 view asks for it.
const records=()=>load('recs',6e5,async()=>{
  const out={}, walk=n=>{ (n.standings?.entries||[]).forEach(e=>{ const d=k=>e.stats.find(x=>x.type===k)?.displayValue||''; out[e.team.id]=withConf(d('total'),d('vsconf')); }); (n.children||[]).forEach(walk); };
  walk(await json(SITE+'v2/'+CBB+'standings')); return out;
});
const top25=()=>load('ap',6e5,async()=>{
  const j=await json(SITE+'site/v2/'+CBB+'rankings'), p=j.rankings.find(r=>r.type==='ap')||j.rankings[0];
  return {name:p.name,week:p.occurrence?.displayValue||'',rows:p.ranks.map(r=>({id:String(r.team.id),n:r.team.nickname||r.team.location,
    now:r.current,was:r.previous,rec:r.recordSummary||''}))};
});
// Former Duke players: rosters and averages come from data/nba.json, games and game logs straight from ESPN.
const NBA='sports/basketball/nba/';
const alumni=()=>load('nba',3e5,()=>json('data/nba.json'));
const nbaDay=(d,ttl)=>load('nd'+d,ttl,async()=>(await json(SITE+'site/v2/'+NBA+'scoreboard?dates='+d)).events.map(e=>{
  const c=e.competitions[0], T=c.status.type, t=h=>{ const x=c.competitors.find(x=>x.homeAway===h); return {ab:x.team.abbreviation,n:x.team.shortDisplayName||x.team.name,s:x.score??''}; };
  return {id:String(e.id),date:e.date,tbd:c.timeValid===false,state:T.state,done:!!T.completed,detail:(T.shortDetail||'').replace(' - ',' · '),
    tv:c.broadcasts?.find(b=>b.market==='national')?.names?.[0]||'',home:t('home'),away:t('away')};
}));
const nbaLines=(id,ttl)=>load('nb'+id,ttl,async()=>{
  const out={}; for(const p of (await json(SITE+'site/v2/'+NBA+'summary?event='+id)).boxscore?.players||[]){ const s=p.statistics?.[0]; if(!s) continue;
    const L=s.names||s.labels, i=['PTS','REB','AST','MIN'].map(k=>L.indexOf(k));
    for(const a of s.athletes||[]) out[a.athlete.id]=a.stats?.length&&!a.didNotPlay?i.map(k=>a.stats[k]):null; }
  return out;
});
const nbaLog=id=>load('nl'+id,6e5,async()=>{
  const n=now(), season=(n.getMonth()<8?n.getFullYear()-1:n.getFullYear())+'-09';   // a player who is out all year still lists last season's games
  const j=await json('https://site.web.api.espn.com/apis/common/v3/'+NBA+'athletes/'+id+'/gamelog'), ix=['points','totalRebounds','assists','minutes'].map(k=>j.names.indexOf(k));
  return (j.seasonTypes||[]).filter(t=>!/preseason/i.test(t.displayName)).flatMap(t=>t.categories.flatMap(c=>c.events||[])).filter(e=>j.events[e.eventId])
    .map(e=>{ const g=j.events[e.eventId]; return {date:g.gameDate,at:g.atVs==='@'?'at':'vs',ab:g.opponent.abbreviation,n:g.opponent.displayName.split(' ').slice(/Trail Blazers/.test(g.opponent.displayName)?-2:-1).join(' '),r:g.gameResult,score:g.score,v:ix.map(i=>e.stats[i])}; })
    .filter(g=>g.date>season).sort((a,b)=>a.date<b.date?1:-1).slice(0,8);
});
// NBA days run on Eastern time, and late games belong to the night before.
const nbaDate=n=>new Date(+now()-5*36e5+n*864e5).toLocaleDateString('en-CA',{timeZone:'America/New_York'}).replace(/-/g,'');
const pressers=()=>load('press',3e5,()=>json('data/pressers.json'));

/* ---------- helpers ---------- */
const pic=u=>PREVIEW?(PREVIEW.img[u]||''):u;
const logo=(id,cls='lg')=>`<img class="${cls}" alt="" loading="lazy" src="${id===DUKE?'icons/duke.png':esc(pic(`https://a.espncdn.com/combiner/i?img=/i/teamlogos/ncaa/500/${id}.png&w=160&h=160`))}">`;
const face=id=>`<img alt="" loading="lazy" src="${esc(pic(`https://a.espncdn.com/combiner/i?img=/i/headshots/mens-college-basketball/players/full/${id}.png&w=160&h=116`))}">`;
document.addEventListener('error',e=>{ const i=e.target; if(i.tagName!=='IMG') return;
  if(i.dataset.alt&&i.src!==i.dataset.alt){ i.src=i.dataset.alt; delete i.dataset.alt; } else i.style.visibility='hidden'; },true);

const isDuke=t=>t.id===DUKE;
const us=g=>isDuke(g.home)?g.home:g.away, them=g=>isDuke(g.home)?g.away:g.home;
const prep=g=>g.neutral||isDuke(g.home)?'vs':'at';
const atHome=g=>!g.neutral&&isDuke(g.home);        // at Cameron: the date gets a solid blue tile
const won=g=>+us(g).score>+them(g).score;
const tz=g=>g.tbd?{timeZone:'America/New_York'}:{};      // unscheduled tips are stored as midnight Eastern
const fmt=(g,o)=>new Date(g.date).toLocaleString('en-US',{...o,...tz(g)});
const dayKey=(d,o={})=>new Date(d).toLocaleDateString('en-US',o);
const time=g=>g.tbd?'TBD':fmt(g,{hour:'numeric',minute:'2-digit'});
function dayName(g){
  const k=dayKey(g.date,tz(g)), t=now(), tm=new Date(+t+864e5);
  return k===dayKey(t)?'Today':k===dayKey(tm)?'Tomorrow':fmt(g,{weekday:'short',month:'short',day:'numeric'});
}
// Darkens a team colour until white text reads clearly on it.
function safe(hex){
  let c=(/^[0-9a-f]{6}$/i.test(hex)?hex:'3a3f47').match(/../g).map(x=>parseInt(x,16));
  const lum=()=>c.map(v=>(v/=255)<=.03928?v/12.92:((v+.055)/1.055)**2.4).reduce((s,v,i)=>s+v*[.2126,.7152,.0722][i],0);
  while(1.05/(lum()+.05)<5.2) c=c.map(v=>v*.93);
  return `rgb(${c.map(Math.round).join(' ')})`;
}
const tint=t=>safe(isDuke(t)?'00539b':t.color);
const grad=g=>`--l:${tint(g.away)};--r:${tint(g.home)}`;
const live=g=>g.state==='in';
const statusLine=g=>live(g)?`<span class="pulse"></span>${esc(g.detail)}`:g.state==='pre'?esc(dayName(g)):`${esc(g.detail)} · ${esc(fmt(g,{month:'short',day:'numeric'}))}`;

function scoreFace(g,lg=logo){
  const s=t=>`<div class="side">${lg(t.id,'')}<b>${t.rank?`<small style="display:inline;margin:0">${t.rank}</small> `:''}${esc(t.name)}<small>${esc(t.rec)}</small></b></div>`;
  const lo=(a,b)=>g.done&&+a.score<+b.score?'lo':'';
  const mid=g.state==='pre'?`<div class="when">${esc(time(g))}<small>${esc(g.tv||'TV to be set')}</small></div>`
    :g.away.score===''?`<div class="when">${esc(g.detail)}</div>`
    :`<div class="score${(g.away.score+''+g.home.score).length>4?' tri':''}"><span class="${lo(g.away,g.home)}">${esc(g.away.score)}</span><i></i><span class="${lo(g.home,g.away)}">${esc(g.home.score)}</span></div>`;
  return `<div class="face">${s(g.away)}${mid}${s(g.home)}</div>`;
}
// Home game days: the card turns Duke blue, with center court behind it and a countdown to tipoff.
const COURT='<svg class="court" viewBox="0 632 390 200" preserveAspectRatio="xMidYMax slice" aria-hidden="true"><path d="M-243.6 900L29.8 632L360.2 632L633.6 900M51.8 632L36.5 652.3L39.2 658.3L45.3 664.2L55 670L68.5 675.5L85.5 680.5L105.9 684.8L129.1 688.3L154.5 690.6L181.4 691.9L208.6 691.9L235.5 690.6L260.9 688.3L284.1 684.8L304.5 680.5L321.5 675.5L335 670L344.7 664.2L350.8 658.3L353.5 652.3L353.6 649.4L338.2 632M73 762A122 50 0 1 0 317 762A122 50 0 1 0 73 762M-200 762H73M317 762H590"/></svg>';
function gameday(g){
  const lg=(id,cls)=>id===DUKE?`<img class="${cls}" alt="" src="icons/duke-white.png">`:logo(id,cls).replace('/ncaa/500/','/ncaa/500-dark/').replace('<img ',`<img data-alt="${esc(pic(`https://a.espncdn.com/combiner/i?img=/i/teamlogos/ncaa/500/${id}.png&w=160&h=160`))}" `);
  const [clock,half]=g.detail.split(' · ');
  const top=live(g)?`<div class="st num"><span class="pulse"></span><b>${esc(clock)}</b>${half?` <span>${esc(half)}</span>`:''}</div>`:'';
  const count=live(g)||g.tbd?'':`<div class="count num" data-tip="${esc(g.date)}">${['hr','min','sec'].map(u=>`<div><b>00</b><span>${u}</span></div>`).join('')}</div>`;
  return `<a class="hero gd" href="#game-${g.id}">${COURT}${top}${scoreFace(g,lg)}${count}</a>`;
}
function tick(){
  for(const e of view.querySelectorAll('[data-tip]')){
    const s=Math.max(0,Math.ceil((new Date(e.dataset.tip)-now())/1e3)), v=[s/3600|0,(s/60|0)%60,s%60];
    if(s) e.querySelectorAll('b').forEach((b,i)=>{ const t=i?String(v[i]).padStart(2,'0'):String(v[i]); if(b.textContent!==t) b.textContent=t; });
    else e.textContent='Tipoff';
  }
}
setInterval(tick,1e3);
function row(g){
  const o=them(g), d=fmt(g,{weekday:'short'}), n=fmt(g,{day:'numeric'});
  const res=live(g)?`<div class="on num">${esc(us(g).score)}–${esc(o.score)}</div><small class="on">${esc(g.detail)}</small>`
    :g.state==='post'&&g.done?`<div class="num"><em class="${won(g)?'':'l'}">${won(g)?'W':'L'}</em>${esc(us(g).score)}–${esc(o.score)}</div><small>${/OT/.test(g.detail)?esc(g.detail):''}</small>`
    :g.state==='post'?`<small>${esc(g.detail)}</small>`:`<div>${esc(time(g))}</div><small>${esc(g.tv)}</small>`;
  const where=g.neutral?(g.city||'Neutral site'):(g.venue||g.city);
  return `<a href="#game-${g.id}"><div class="day${atHome(g)?' hm':''}">${d}<b class="num">${n}</b></div>${logo(o.id)}<div><div class="opp"><span>${prep(g)}</span> ${o.rank?`<sup>${o.rank}</sup>`:''}${esc(o.name)}</div><div class="sub">${esc(where)}</div></div><div class="res">${res}</div></a>`;
}
const backTo=l=>'<button class="back in" data-back><svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg>'+l+'</button>';
const head=(t,s,mark=logo(DUKE,''))=>`<header class="top"><div><h1>${t}</h1>${s?`<p>${esc(s)}</p>`:''}</div>${mark}</header>`;
const seg=(key,opts,extra='')=>`<div class="seg" role="group">${opts.map(([v,l])=>`<button data-ui="${key}" data-v="${v}" aria-pressed="${ui[key]===v}">${esc(l)}</button>`).join('')}${extra}</div>`;
const still=(p,w)=>p.source==='GoDuke'?`https://cdn.jwplayer.com/v2/media/${p.video}/poster.jpg?width=${w}`:`https://i.ytimg.com/vi/${p.video}/${w>320?'hq720':'mqdefault'}.jpg`;
const thumb=(p,big)=>`<span class="th"><img alt="" loading="lazy" src="${esc(pic(still(p,big?720:320)))}" data-alt="${esc(pic(still(p,320)))}">${p.length?`<i>${esc(p.length)}</i>`:''}</span>`;
const pressTitle=g=>them(g).name;
const pressSub=(p,g)=>`${won(g)?'W':'L'} ${us(g).score}–${them(g).score} · ${fmt(g,{month:'short',day:'numeric'})}`;
const feature=(p,g,title)=>`<button class="feat" data-video="${esc(g.id)}">${thumb(p,true)}<h3>${esc(title||pressTitle(g))}</h3><p>${esc(pressSub(p,g))} · ${esc(p.source)}</p></button>`;
// A game that should be under way, even if the schedule feed is slow to say so.
const maybeLive=g=>live(g)||(!g.done&&g.state!=='post'&&!g.tbd&&+now()>+new Date(g.date)-6e5&&+now()<+new Date(g.date)+144e5);
async function freshGames(){
  const s=await schedule(), i=s.games.findIndex(maybeLive);
  if(i>=0) try{ s.games[i]={...s.games[i],...pickCard(await summary(s.games[i].id,1e4))}; }catch{}
  return s;
}
const pickCard=g=>({state:g.state,done:g.done,detail:g.detail,home:g.home,away:g.away});
const pressMap=async()=>Object.fromEntries((await pressers().catch(()=>[])).map(p=>[p.game,p]));

/* ---------- screens ---------- */
const screens={
  async home(){
    const s=await freshGames(), G=s.games, on=G.find(live), next=G.find(g=>g.state==='pre'), last=G.filter(g=>g.done).at(-1);
    const main=on||next||last;                     // the next game takes over as soon as one ends
    const [acc,full,pm,pl]=await Promise.all([standings().catch(()=>[]),main?summary(main.id,on?1e4:6e5).catch(()=>main):null,pressMap(),players(s.year).catch(()=>null)]);
    const rank=us(next||last||main||{home:{id:DUKE},away:{}}).rank;
    let h=head('Duke MBB',withConf(s.record,acc.find(t=>t.id===DUKE)?.conf),(rank?`<b class="rk num">No. ${rank}</b>`:'')+logo(DUKE,''));
    if(main){
      const g={...main,...full,tv:main.tv||full.tv};
      const gd=atHome(g)&&(live(g)||(g.state==='pre'&&dayKey(g.date,tz(g))===dayKey(now())));
      if(gd) h+=gameday(g); else
      h+=`<a class="hero" href="#game-${g.id}" style="${grad(g)}"><div class="st">${g.state==='pre'&&atHome(g)?`<span class="hm">${statusLine(g)}</span>`:statusLine(g)}</div>${scoreFace(g)}</a>`;
    } else h+='<p class="note">The new schedule isn’t out yet.</p>';
    const up=G.filter(g=>g.state==='pre'&&g!==main).slice(0,3);
    if(last&&last!==main) h+=`<section><div class="sh"><h2>Last game</h2></div><div class="rows">${row(last)}</div></section>`;
    if(up.length) h+=`<section><div class="sh"><h2>Up next</h2><a href="#schedule">Full schedule</a></div><div class="rows">${up.map(row).join('')}</div></section>`;
    const pg=G.filter(g=>g.done&&pm[g.id]).at(-1);
    if(pg) h+=`<section><div class="sh"><h2>Post-Game</h2><a href="#press">All</a></div>${feature(pm[pg.id],pg)}</section>`;
    if(pl?.rows.length) h+=`<section><div class="sh"><h2>Leaders</h2><a href="#stats">All stats</a></div><div class="lead">${[['avgPoints','points'],['avgRebounds','rebounds'],['avgAssists','assists']].map(([k,l])=>{
      const p=[...pl.rows].sort((a,b)=>b[k]-a[k])[0]; return `<div>${face(p.id)}<b class="num">${esc(p[k])}</b><span>${l}</span><strong>${esc(p.n)}</strong></div>`; }).join('')}</div></section>`;
    if(PREVIEW) h+=`<p class="foot">Preview with real data saved ${esc(now().toLocaleString('en-US',{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'}))}. The finished app updates itself.</p>`;
    return {html:h,poll:on?12e3:main&&maybeLive(main)?3e4:12e4};
  },

  async schedule(){
    const [s,acc]=await Promise.all([freshGames(),standings().catch(()=>[])]), by={};
    // Conference tournament games are at neutral sites and don't count toward the conference record.
    const inAcc=g=>!g.neutral&&acc.some(t=>t.id===them(g).id), tally=gs=>{ const d=gs.filter(g=>g.done), w=d.filter(won).length; return w+'-'+(d.length-w); };
    for(const g of s.games)(by[fmt(g,{month:'long',year:'numeric'})]??=[]).push(g);
    const next=s.games.find(g=>g.state!=='post');
    const conf=acc.find(t=>t.id===DUKE)?.conf;
    let h=head('Schedule',s.year-1+'–'+String(s.year).slice(2)+' season')+`<div class="pin num"><b>${esc(dash(s.record))} <span>Overall</span></b>${conf?`<b>${esc(dash(conf))} <span>ACC</span></b>`:''}</div>`;
    for(const [m,gs] of Object.entries(by)){
      const d=gs.some(g=>g.done);
      h+=`<div class="group" ${gs.includes(next)?'data-next':''}><div class="month">${esc(m.split(' ')[0])}<span class="num">${d?withConf(tally(gs),acc.length?tally(gs.filter(inAcc)):''):''}</span></div><div class="rows">${gs.map(row).join('')}</div></div>`;
    }
    return {html:h,poll:s.games.some(maybeLive)?15e3:12e4,first(){ const n=view.querySelector('[data-next]'); if(n&&n!==view.querySelector('.group')) {const p=view.querySelector('.pin');scrollTo(0,n.offsetTop-p.offsetHeight-parseFloat(getComputedStyle(p).top))}; }};
  },

  async standings(){
    let h=head('Standings',ui.standings==='acc'?'Atlantic Coast Conference':'AP Top 25')+seg('standings',[['acc','ACC'],['top','Top 25']],'<a href="https://kenpom.com/" target="_blank" rel="noopener" aria-label="KenPom, opens kenpom.com">KenPom<svg viewBox="0 0 10 10" aria-hidden="true"><path d="M2 8 8 2M3.5 2H8v4.5"/></svg></a>');
    if(ui.standings==='acc'){
      const T=await standings();
      h+=`<table class="std"><thead><tr><th class="name">Team</th><th>ACC</th><th>Overall</th><th>Streak</th></tr></thead><tbody>${T.map((t,i)=>
        `<tr class="${t.id===DUKE?'me':''}"><td class="name"><div><span class="pos">${i+1}</span>${logo(t.id,'')}${esc(t.n)}</div></td><td>${esc(dash(t.conf))}</td><td>${esc(dash(t.all))}</td><td>${esc(t.strk)}</td></tr>`).join('')}</tbody></table><p class="foot">Ordered by conference record, then overall record. Official tiebreakers aren’t applied.</p>`;
    } else {
      const [P,R]=await Promise.all([top25(),records().catch(()=>({}))]);
      const move=t=>!t.was||t.was>25?'<span class="up">New</span>':t.was===t.now?'<span class="dim">–</span>':t.was>t.now?`<span class="up" aria-label="Up ${t.was-t.now}">▲ ${t.was-t.now}</span>`:`<span class="dim" aria-label="Down ${t.now-t.was}">▼ ${t.now-t.was}</span>`;
      h+=`<table class="std"><thead><tr><th class="name">Team</th><th>Record</th><th>Change</th></tr></thead><tbody>${P.rows.map(t=>
        `<tr class="${t.id===DUKE?'me':''}"><td class="name"><div><span class="pos">${t.now}</span>${logo(t.id,'')}${esc(t.n)}</div></td><td>${esc(R[t.id]||dash(t.rec))}</td><td>${move(t)}</td></tr>`).join('')}</tbody></table><p class="foot">${esc(P.name)}, ${esc(P.week)}. Change is from the week before.</p>`;
    }
    return {html:h,poll:6e5};
  },

  async stats(){
    const s=await schedule();
    let h=backTo('Duke')+head('Stats',s.year-1+'–'+String(s.year).slice(2)+' season')+seg('stats',[['players','Players'],['team','Team']]);
    const P=await players(s.year);
    if(ui.stats==='players'){
      const cols=[['avgPoints','PTS'],['avgRebounds','REB'],['avgAssists','AST'],['avgSteals','STL'],['avgBlocks','BLK'],['avgTurnovers','TO'],['fieldGoalPct','FG%'],['threePointFieldGoalPct','3P%'],['freeThrowPct','FT%'],['avgMinutes','MIN'],['gamesPlayed','GP']];
      const R=[...P.rows].sort((a,b)=>b[ui.sort]-a[ui.sort]);
      h+=`<div class="scroll" data-keep="players"><table><thead><tr><th class="name">Per game</th>${cols.map(([k,l])=>`<th ${ui.sort===k?'aria-sort="descending"':''}><button data-ui="sort" data-v="${k}">${l}</button></th>`).join('')}</tr></thead><tbody>${R.map(p=>
        `<tr><td class="name">${esc(p.n)}<small>${esc(p.p)}</small></td>${cols.map(([k])=>`<td class="${ui.sort===k?'hot':''}">${esc(p[k]??'–')}</td>`).join('')}</tr>`).join('')}</tbody></table></div><p class="foot">Tap a column to sort. Swipe for more.</p>`;
    } else {
      const t=P.team, T=(await standings().catch(()=>[])).find(x=>x.id===DUKE)||{};
      const margin=T.pf&&T.opp?(T.pf-T.opp).toFixed(1):'';
      h+=`<div class="big num"><div><b>${esc(t.avgPoints)}</b><span>Points</span></div><div><b>${esc(T.opp||'–')}</b><span>Allowed</span></div><div><b>${margin>0?'+':''}${esc(margin||'–')}</b><span>Margin</span></div></div>`;
      const list=(name,xs)=>`<section><div class="sh"><h2>${name}</h2></div><dl class="kv">${xs.filter(x=>x[1]).map(([k,v])=>`<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl></section>`;
      h+=list('Shooting',[['Field goal',t.fieldGoalPct+'%'],['Two-point',t.twoPointFieldGoalPct+'%'],['Three-point',t.threePointFieldGoalPct+'%'],['Free throw',t.freeThrowPct+'%'],['Threes made per game',t.avgThreePointFieldGoalsMade]])
        +list('Per game',[['Rebounds',t.avgRebounds],['Offensive rebounds',t.avgOffensiveRebounds],['Assists',t.avgAssists],['Turnovers',t.avgTurnovers],['Steals',t.avgSteals],['Blocks',t.avgBlocks]])
        +list('Record',[['Overall',withConf(T.all,T.conf)],['Home',dash(T.home)],['Away',dash(T.road)],['Against ranked teams',dash(T.ap)],['Streak',T.strk]]);
    }
    return {html:h,poll:6e5};
  },

  async press(){
    const [s,pm]=await Promise.all([schedule(),pressMap()]);
    const L=s.games.filter(g=>g.done&&pm[g.id]).reverse();
    let h=head('Post-Game',s.year-1+'–'+String(s.year).slice(2)+' season');
    if(!L.length) return {html:h+'<p class="note">Post-game videos will show up here after games.</p>',poll:3e5};
    h+=feature(pm[L[0].id],L[0])+`<div class="press" style="margin-top:22px">${L.slice(1).map(g=>{ const p=pm[g.id];
      return `<button data-video="${esc(g.id)}">${thumb(p)}<div><h3>${esc(pressTitle(g))}</h3><p>${esc(pressSub(p,g))}</p></div></button>`; }).join('')}</div>`;
    return {html:h,poll:3e5};
  },

  async nba(){
    const P=await alumni();
    let h=head('The League','','<img class="lg-nba" alt="NBA" src="icons/nba.png">')+seg('nba',[['games','Games'],['results','Results'],['stats','Stats']]);
    if(ui.nba==='stats'){
      const cols=[['avgPoints','PTS'],['avgRebounds','REB'],['avgAssists','AST'],['avgSteals','STL'],['avgBlocks','BLK'],['fieldGoalPct','FG%'],['threePointFieldGoalPct','3P%'],['freeThrowPct','FT%'],['avgMinutes','MIN'],['gamesPlayed','GP']];
      const R=[...P].sort((a,b)=>(+b.s[ui.nsort]||-1)-(+a.s[ui.nsort]||-1));
      return {html:h+`<div class="scroll" data-keep="nba"><table><thead><tr><th class="name">Per game</th>${cols.map(([k,l])=>`<th ${ui.nsort===k?'aria-sort="descending"':''}><button data-ui="nsort" data-v="${k}">${l}</button></th>`).join('')}</tr></thead><tbody>${R.map(p=>
        `<tr><td class="name"><a href="#nba-${p.id}">${esc(p.n)}<small>${esc(p.team)}</small></a></td>${cols.map(([k])=>`<td class="${ui.nsort===k?'hot':''}">${esc(p.s[k]??'–')}</td>`).join('')}</tr>`).join('')}</tbody></table></div><p class="foot">Tap a player for recent games. Tap a column to sort.</p>`,poll:6e5};
    }
    const past=ui.nba==='results', days=past?[-1,-2]:[0,1,2,3,4,5,6];
    const D=await Promise.all(days.map(n=>nbaDay(nbaDate(n),n===0?2e4:past?36e5:18e5).catch(()=>null)));
    if(D.every(x=>!x)) throw Error('no games');
    let on=false;
    for(const [i,G] of D.entries()){
      const L=(G||[]).filter(g=>has(P,g)); if(!L.length) continue;
      on=on||L.some(g=>g.state==='in');
      const B=await Promise.all(L.map(g=>g.state==='pre'?null:nbaLines(g.id,g.done?6048e5:2e4).catch(()=>null)));
      const d=L[0].date, name=days[i]===0?'Today':days[i]===1?'Tomorrow':days[i]===-1?'Yesterday':new Date(d).toLocaleDateString('en-US',{weekday:'long',month:'short',day:'numeric',timeZone:'America/New_York'});
      h+=`<div class="group"><div class="month">${esc(name)}</div>${L.map((g,k)=>nbaGame(g,P,B[k],days[i]<=0)).join('')}</div>`;
    }
    if(!h.includes('class="group"')) h+=`<p class="note">${past?'No games in the last two days.':'No games in the next week.'}</p>`;
    return {html:h,poll:on?2e4:past?6e5:6e4};
  },

  async player(id){
    const p=(await alumni()).find(x=>x.id===id); if(!p) return {html:backTo('NBA')+'<p class="note">This player isn’t on an NBA roster right now.</p>',poll:6e5};
    const [log,...D]=await Promise.all([nbaLog(id).catch(()=>[]),...[0,1,2,3,4,5,6].map(n=>nbaDay(nbaDate(n),n?18e5:2e4).catch(()=>[]))]);
    const s=p.s, up=D.flat().filter(g=>!g.done&&(g.home.ab===p.team||g.away.ab===p.team));
    let h=backTo('NBA')+`<header class="top who"><div><h1>${esc(p.full)}</h1><p>${esc([p.tn,p.no&&'No. '+p.no,p.p].filter(Boolean).join(' · '))}</p>${p.out?`<p class="inj">${esc(inj(p))}</p>`:''}</div>${nface(p.id)}</header>`;
    h+=s.gamesPlayed?`<div class="big num"><div><b>${esc(s.avgPoints)}</b><span>Points</span></div><div><b>${esc(s.avgRebounds)}</b><span>Rebounds</span></div><div><b>${esc(s.avgAssists)}</b><span>Assists</span></div></div>`:'<p class="note">Hasn’t played this season.</p>';
    if(up.length) h+=`<section><div class="sh"><h2>Up next</h2></div><div class="rows">${up.map(g=>{ const home=g.home.ab===p.team, o=home?g.away:g.home;
      return `<div><div class="day">${fmt(g,{weekday:'short'})}<b class="num">${fmt(g,{day:'numeric'})}</b></div>${nlogo(o.ab,'lg')}<div class="opp"><span>${home?'vs':'at'}</span> ${esc(o.n)}</div><div class="res">${g.state==='in'?`<div class="on num">${esc(g.home.ab===p.team?g.home.s:g.away.s)}–${esc(o.s)}</div><small class="on">${esc(g.detail)}</small>`:`<div>${esc(time(g))}</div><small>${esc(g.tv)}</small>`}</div></div>`; }).join('')}</div></section>`;
    if(log.length) h+=`<section><div class="sh"><h2>Recent games</h2></div><div class="rows">${log.map(g=>`<div><div class="day">${fmt(g,{month:'short'})}<b class="num">${fmt(g,{day:'numeric'})}</b></div>${nlogo(g.ab,'lg')}<div><div class="opp"><span>${g.at}</span> ${esc(g.n)}</div><div class="sub">${esc(g.r)} ${esc(dash(g.score))} · ${esc(g.v[3])} min</div></div><div class="res"><div class="num">${esc(g.v[0])} pts</div><small class="num">${esc(g.v[1])} reb, ${esc(g.v[2])} ast</small></div></div>`).join('')}</div></section>`;
    if(s.gamesPlayed) h+=`<section><div class="sh"><h2>Season</h2></div><dl class="kv">${[['Games',s.gamesPlayed],['Minutes',s.avgMinutes],['Field goal',s.fieldGoalPct+'%'],['Three-point',s.threePointFieldGoalPct+'%'],['Free throw',s.freeThrowPct+'%'],['Steals',s.avgSteals],['Blocks',s.avgBlocks],['Turnovers',s.avgTurnovers]].map(([k,v])=>`<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl></section>`;
    return {html:h,poll:up.some(g=>g.state==='in')?2e4:3e5};
  },

  async game(id){
    const s=await schedule().catch(()=>({games:[]})), base=s.games.find(g=>g.id===id)||{};
    const cached=mem['g'+id]?.v, ttl=base.done&&cached?.done?864e5:9e3;
    const f=await summary(id,ttl), g={...base,...f,tv:base.tv||f.tv,note:base.note||f.note};
    const A=g.away,H=g.home;
    let h=`<div class="gtop" style="${grad(g)}"><button class="back" data-back><svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg>Back</button><div class="st">${statusLine(g)}</div>${scoreFace(g)}</div>`;
    const info=()=>`<section><div class="sh"><h2>Game info</h2></div><dl class="kv">${[['Date',fmt(g,{weekday:'long',month:'long',day:'numeric'})],['Tipoff',time(g)],['TV',g.tv],['Arena',g.venue],['Location',g.city],['Event',g.note],['Attendance',g.att?g.att.toLocaleString('en-US'):'']].filter(x=>x[1]).map(([k,v])=>`<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl></section>`;
    if(g.state==='pre'||(!g.done&&g.state==='post')) return {html:h+info(),poll:maybeLive(g)?2e4:3e5};
    h+=seg('game',[['summary','Summary'],['box','Box score'],['plays','Plays']]);
    if(ui.game==='summary') h+=gameSummary(g,(await pressMap())[id])+info();
    if(ui.game==='box') h+=gameBox(g);
    if(ui.game==='plays') h+=gamePlays(g);
    return {html:h,poll:g.done?6e5:12e3};
  }
};

/* ---------- The League: Duke in the NBA ---------- */
const nlogo=(ab,cls='')=>`<img class="${cls}" alt="" loading="lazy" src="${esc(pic(`https://a.espncdn.com/combiner/i?img=/i/teamlogos/nba/500/${ab.toLowerCase()}.png&w=160&h=160`))}">`;
const nface=id=>`<img class="nface" alt="" src="${esc(pic(`https://a.espncdn.com/combiner/i?img=/i/headshots/nba/players/full/${id}.png&w=240&h=174`))}">`;
const inj=p=>/day/i.test(p.out)?'Day to day':p.out;
const has=(P,g)=>P.some(p=>p.team===g.home.ab||p.team===g.away.ab);
function nbaGame(g,P,box,full){
  const mine=[g.away,g.home].flatMap(t=>P.filter(p=>p.team===t.ab).sort((a,b)=>(+b.s.avgPoints||0)-(+a.s.avgPoints||0)));
  const pre=g.state==='pre', on=g.state==='in';
  const end=pre?`<div>${esc(time(g))}</div><small>${esc(g.tv)}</small>`:`<div class="num ${on?'on':''}">${esc(g.away.s)}–${esc(g.home.s)}</div><small class="${on?'on':''}">${esc(g.detail)}</small>`;
  const top=`<div class="ng"><span class="pair">${nlogo(g.away.ab)}${nlogo(g.home.ab)}</span><div><div class="opp">${esc(g.away.n)} <span>at</span> ${esc(g.home.n)}</div>${full?'':`<div class="sub">${mine.map(p=>esc(p.last)).join(', ')}</div>`}</div><div class="res">${end}</div></div>`;
  if(!full) return `<div class="nbox">${top}</div>`;
  // Played: the line. Still to come: whether the player is hurt, and the season average if not.
  const line=p=>{ const v=box?.[p.id]; return v?`<b class="num">${esc(v[0])} pts</b>, ${esc(v[1])} reb, ${esc(v[2])} ast`:!pre&&box?'Did not play':/^out/i.test(p.out)||(pre&&p.out)?esc(inj(p)):pre&&p.s.avgPoints?`${esc(p.s.avgPoints)} ppg`:''; };
  return `<div class="nbox">${top}${mine.map(p=>`<a class="np" href="#nba-${p.id}"><span>${esc(p.full)}</span><span class="num">${line(p)}</span></a>`).join('')}</div>`;
}

function gameSummary(g,p){
  const A=g.away,H=g.home,n=Math.max(2,A.line.length,H.line.length);
  let h=`<table class="line"><thead><tr><th></th>${Array.from({length:n},(_,i)=>`<th>${i<2?i+1:'OT'+(n>3?i-1:'')}</th>`).join('')}<th>T</th></tr></thead><tbody>${[A,H].map(t=>`<tr><td>${esc(t.name)}</td>${Array.from({length:n},(_,i)=>`<td>${esc(t.line[i]??'')}</td>`).join('')}<td>${esc(t.score)}</td></tr>`).join('')}</tbody></table>`;
  if(live(g)){
    if(g.wp!=null){ const a=Math.min(99,Math.max(1,Math.round((1-g.wp)*100))); h+=`<section><div class="sh"><h2>Win probability</h2></div><div class="tm"><span>${esc(A.name)}</span><span>${esc(H.name)}</span></div>${duel([['',a+'%',100-a+'%',a,100-a]],g)}</section>`; }
    const r=g.plays.slice(-4).reverse(); if(r.length) h+=`<section><div class="sh"><h2>Latest</h2></div>${r.map(x=>play(x,g)).join('')}</section>`;
  }
  if(p&&g.done) h+=`<section><div class="sh"><h2>Post-Game</h2></div>${feature(p,g)}</section>`;
  const top=(t,l)=>{ const b=g.box[t.id]; if(!b) return null; const i=b.labels.indexOf(l); return b.rows.map(r=>[+r.v[i]||0,r.n]).sort((x,y)=>y[0]-x[0])[0]; };
  const L=[['PTS','Points'],['REB','Rebounds'],['AST','Assists']].map(([k,l])=>[l,top(A,k),top(H,k)]).filter(x=>x[1]&&x[2]);
  if(L.length) h+=`<section><div class="sh"><h2>Leaders</h2></div><div class="duo">${L.map(([l,a,b])=>`<div><div><b class="num">${a[0]}</b><span>${esc(a[1])}</span></div><em>${l}</em><div><b class="num">${b[0]}</b><span>${esc(b[1])}</span></div></div>`).join('')}</div></section>`;
  const a=g.team[A.id],b=g.team[H.id];
  if(a&&b){
    const S=[['Field goal %','fieldGoalPct'],['Three-point %','threePointFieldGoalPct'],['Free throw %','freeThrowPct'],['Rebounds','totalRebounds'],['Offensive rebounds','offensiveRebounds'],['Assists','assists'],['Turnovers','turnovers',1],['Steals','steals'],['Blocks','blocks'],['Points in the paint','pointsInPaint'],['Fast break points','fastBreakPoints'],['Largest lead','largestLead']]
      .filter(([,k])=>a[k]!=null&&b[k]!=null).map(([l,k,low])=>[l,a[k],b[k],+a[k],+b[k],low]);
    h+=`<section><div class="sh"><h2>Team stats</h2></div><div class="tm"><span>${logo(A.id,'')}${esc(A.name)}</span><span>${esc(H.name)}${logo(H.id,'')}</span></div>${duel(S,g)}</section>`;
  }
  return h;
}
// Away on the left, home on the right, matching the score above.
const barTint=t=>isDuke(t)?'var(--accent)':'#8b9099';
const duel=(S,g)=>`<div class="cmp">${S.map(([l,x,y,a,b,low])=>{ const m=/%/.test(l)||l===''?100:Math.max(a,b,1), w=low?a<b:a>b, v=low?b<a:b>a;
  return `<div><p><b class="${w?'w':''}">${esc(x)}</b><span>${l}</span><b class="${v?'w':''}">${esc(y)}</b></p><div class="b"><i><u style="width:${a/m*100}%;--c:${barTint(g.away)}"></u></i><i><u style="width:${b/m*100}%;--c:${barTint(g.home)}"></u></i></div></div>`; }).join('')}</div>`;
function gameBox(g){
  const O=them(g), t=ui.box==='duke'?us(g):O, b=g.box[t.id];
  let h=seg('box',[['duke','Duke'],['opp',O.name]]);
  if(!b) return h+'<p class="note">The box score isn’t available yet.</p>';
  const want=['PTS','REB','AST','MIN','FG','3PT','FT','STL','BLK','TO','PF'].filter(l=>b.labels.includes(l)), ix=want.map(l=>b.labels.indexOf(l));
  const tr=r=>`<tr><td class="name">${esc(r.n)}<small>${esc(r.p)}</small></td>${ix.map((i,k)=>`<td class="${k?'':'hot'}">${esc(r.v[i])}</td>`).join('')}</tr>`;
  const sec=n=>`<tr class="sec"><td class="name">${n}</td><td colspan="${want.length}"></td></tr>`;
  return h+`<div class="scroll" data-keep="box"><table><thead><tr><th class="name"></th>${want.map(l=>`<th>${l}</th>`).join('')}</tr></thead><tbody>${sec('Starters')}${b.rows.filter(r=>r.s).map(tr).join('')}${sec('Bench')}${b.rows.filter(r=>!r.s).map(tr).join('')}${b.totals.length?`<tr><td class="name">Total</td>${ix.map(i=>`<td class="hot">${esc(b.totals[i])}</td>`).join('')}</tr>`:''}</tbody></table></div>`;
}
const play=(p,g)=>`<div class="play ${p.s?'s':''}"><time>${esc(p.t)}</time>${p.m?logo(p.m,''):'<span></span>'}<span>${esc(p.x)}</span><b>${p.s?`${esc(p.a)}–${esc(p.h)}`:''}</b></div>`;
function gamePlays(g){
  const P=g.plays.filter(p=>ui.plays==='all'||p.s).reverse(); let q='',h=seg('plays',[['scoring','Scoring'],['all','All plays']]);
  if(!P.length) return h+'<p class="note">No plays yet.</p>';
  for(const p of P){ if(p.q!==q) h+=`<div class="ph3">${esc(q=p.q)}</div>`; h+=play(p,g); }
  return h+`<p class="foot">Scores read ${esc(g.away.name)}–${esc(g.home.name)}.</p>`;
}

/* ---------- running it ---------- */
try{ for(const k of Object.keys(localStorage)) if(k.startsWith('dh:')||k==='dh-theme') localStorage.removeItem(k); }catch{}   // saved by an older version
// NBA days, box scores and game logs pile up, so drop the ones a week old.
try{ for(const k of Object.keys(localStorage)) if(/^dh2:n[dbl]\d/.test(k)&&!(JSON.parse(localStorage.getItem(k)).t>Date.now()-6048e5)) localStorage.removeItem(k); }catch{}
if(SOCIAL) $('#tabs').insertAdjacentHTML('beforeend',`<a href="${esc(SOCIAL)}" target="_blank" rel="noopener" aria-label="Social"><svg aria-hidden="true" viewBox="0 0 24 24"><path d="M12 20.5a8.5 8.5 0 1 0-7.6-4.7L3.5 20.5l4.7-.9a8.5 8.5 0 0 0 3.8.9zM8.3 12h.01M12 12h.01M15.7 12h.01"/></svg></a>`);
const parse=()=>{ const h=location.hash.slice(1), m=h.match(/^(game|nba)-(\d+)$/); return m?[m[1]==='nba'?'player':'game',m[2]]:[screens[h]&&!/^(game|player)$/.test(h)?h:'home']; };
async function draw(fresh){
  const [name,arg]=parse(), my=++seq; clearTimeout(timer);
  if(fresh) view.innerHTML='<div style="height:88px"></div><div class="skel"></div><div class="skel"></div><div class="skel"></div>';
  let out;
  try{ out=await screens[name](arg); }
  catch(e){ console.error(e); out={html:(/game|player/.test(name)?'<button class="back" style="color:var(--accent)" data-back>Back</button>':'')+'<p class="note">Couldn’t load the latest. Check your connection.<button data-retry>Try again</button></p>',poll:3e4}; }
  if(my!==seq) return;
  const keep=Object.fromEntries([...view.querySelectorAll('[data-keep]')].map(e=>[e.dataset.keep,e.scrollLeft]));
  if(view.dataset.html!==name||view.last!==out.html){ view.innerHTML=out.html; view.last=out.html; view.dataset.html=name; tick(); }
  view.querySelectorAll('[data-keep]').forEach(e=>e.scrollLeft=keep[e.dataset.keep]||0);
  if(fresh){ if(scrollPos[location.hash]!=null) scrollTo(0,scrollPos[location.hash]); else if(out.first) out.first(); else scrollTo(0,0); }
  if(!document.hidden&&!PREVIEW) timer=setTimeout(draw,out.poll);
}
function go(){
  const [name]=parse(); route=location.hash;
  if(name==='game'){ ui.game='summary'; ui.box='duke'; }
  document.querySelectorAll('#tabs a').forEach(a=>a.hash==='#'+(({stats:'home',player:'nba'})[name]||name)?a.setAttribute('aria-current','page'):a.removeAttribute('aria-current'));
  draw(true);
}
// Pull down to refresh: Cameron's five banners unfurl as you pull, and let go once they're all down.
// Only in the home screen app. A browser has its own version.
if(navigator.standalone||matchMedia('(display-mode:standalone)').matches){
  const FULL=112, box=document.createElement('div'), still=matchMedia('(prefers-reduced-motion:reduce)');
  box.id='pull'; box.setAttribute('aria-hidden','true'); box.innerHTML='<div>'+'<i></i>'.repeat(5)+'</div>'; view.before(box);
  const bans=[...box.querySelectorAll('i')];
  let y0=null, x0=0, d=0, on=false, busy=false;
  // d is how far the page has moved. The first bit of the pull opens the rafters, then the banners drop one by one.
  const show=v=>{ d=v; box.style.height=v+'px'; view.style.transform=v?`translateY(${v}px)`:''; const p=Math.max(0,v-24)/(FULL-24)*5; bans.forEach((b,i)=>b.style.setProperty('--p',Math.min(1,Math.max(0,p-i)))); };
  const ease=(to,ms=260)=>{ const c=still.matches?'none':`${ms}ms cubic-bezier(.2,.8,.2,1)`; box.style.transition='height '+c; view.style.transition='transform '+c;
    show(to); return new Promise(r=>setTimeout(()=>{ box.style.transition=view.style.transition=''; r(); },still.matches?0:ms)); };
  view.addEventListener('touchstart',e=>{ on=false; y0=null; if(busy||scrollY>0||e.touches.length>1) return; y0=e.touches[0].clientY; x0=e.touches[0].clientX; },{passive:true});
  view.addEventListener('touchmove',e=>{
    if(y0===null) return;
    const dy=e.touches[0].clientY-y0, dx=e.touches[0].clientX-x0;
    if(!on){ if(!dy&&!dx) return; if(e.touches.length>1||dy<=0||Math.abs(dx)>dy||scrollY>0||!e.cancelable){ y0=null; return; } on=true; }
    e.preventDefault(); show(dy<=0?0:Math.min(FULL+36,dy<220?dy*.56:123+(dy-220)*.12));
  },{passive:false});
  const end=async()=>{
    if(!on) return; on=false; y0=null;
    if(d<FULL) return void ease(0);
    busy=true; await ease(FULL,160); box.classList.add('go');
    asked=Date.now(); await Promise.all([draw().catch(()=>{}),new Promise(r=>setTimeout(r,1100))]);
    box.classList.remove('go'); await ease(0,320); busy=false;
  };
  view.addEventListener('touchend',end); view.addEventListener('touchcancel',()=>{ if(on){ on=false; y0=null; ease(0); } });
}
let inApp=0;
addEventListener('scroll',()=>{ if(location.hash===route&&!/game|stats|nba-/.test(route)&&!view.querySelector('.skel')) scrollPos[route]=scrollY; },{passive:true});
addEventListener('hashchange',()=>{ inApp++; go(); });
document.addEventListener('visibilitychange',()=>{ if(!document.hidden) draw(); else clearTimeout(timer); });
document.addEventListener('click',e=>{
  const b=e.target.closest('[data-ui],[data-back],[data-retry],[data-video],[data-close],#tabs a'); if(!b) return;
  if(b.dataset.ui){ ui[b.dataset.ui]=b.dataset.v; draw(); }
  else if('back' in b.dataset){ if(inApp) history.back(); else location.hash='home'; }
  else if('retry' in b.dataset) draw(true);
  else if('close' in b.dataset) $('#player').close();
  else if(b.dataset.video) watch(b.dataset.video);
  else if(b.hash){ delete scrollPos[b.hash]; if(b.hash===location.hash||(!location.hash&&b.hash==='#home')){ e.preventDefault(); scrollTo({top:0,behavior:'smooth'}); } }
});
async function watch(game){
  const p=(await pressMap())[game], g=(await schedule()).games.find(x=>x.id===game); if(!p||!g) return;
  const d=$('#player'), v=encodeURIComponent(p.video), title=pressTitle(g), own=p.source==='GoDuke';
  const url=own?'https://goduke.com/watch/?Archive='+encodeURIComponent(p.page)+'&type=Archive':'https://www.youtube.com/watch?v='+v;
  d.innerHTML=`<header><h3>${esc(title)}</h3><button data-close>Done</button></header>${own
    ?`<video controls autoplay playsinline poster="${esc(still(p,720))}"><source src="https://cdn.jwplayer.com/manifests/${v}.m3u8" type="application/vnd.apple.mpegurl">${p.mp4?`<source src="${esc(p.mp4)}" type="video/mp4">`:''}</video>`
    :`<iframe src="https://www.youtube-nocookie.com/embed/${v}?autoplay=1&playsinline=1&rel=0" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen referrerpolicy="strict-origin-when-cross-origin" title="${esc(title)}"></iframe>`}<p><a href="${esc(url)}" target="_blank" rel="noopener">${own?'Open on GoDuke.com':'Open in YouTube'}</a></p>`;
  d.showModal();
}
$('#player').addEventListener('close',e=>e.target.innerHTML='');
if(!PREVIEW&&'serviceWorker' in navigator&&location.protocol==='https:') navigator.serviceWorker.register('sw.js');
go();
}
