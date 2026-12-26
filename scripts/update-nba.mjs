// Finds every former Duke player on an NBA roster and saves their team and season averages to data/nba.json.
// The app reads schedules, live scores and game logs itself, so this file only changes when a roster or an average does.
import {readFile,writeFile} from 'node:fs/promises';
const FILE=new URL('../data/nba.json',import.meta.url), DUKE='150';
const NBA='https://site.api.espn.com/apis/site/v2/sports/basketball/nba/';
const get=async u=>{ for(let i=0;;i++) try{
  const r=await fetch(u,{signal:AbortSignal.timeout(30000)}); if(!r.ok) throw Error(`${r.status} ${u}`); return await r.json();
}catch(e){ if(i===2) throw e; await new Promise(r=>setTimeout(r,2000)); } };

const saved=JSON.parse(await readFile(FILE,'utf8').catch(()=>'[]'));
const teams=(await get(NBA+'teams?limit=40')).sports[0].leagues[0].teams.map(t=>t.team);
let season=0;
const found=(await Promise.all(teams.map(async t=>{
  try{
    const j=await get(NBA+`teams/${t.id}/roster`); season=Math.max(season,j.season?.year||0);
    return j.athletes.filter(a=>String(a.college?.id)===DUKE).map(a=>({id:String(a.id),n:a.shortName,full:a.displayName,last:a.lastName,
      no:a.jersey||'',p:a.position?.abbreviation||'',team:t.abbreviation,tn:t.displayName,out:a.injuries?.[0]?.status||''}));
  }catch(e){ console.warn(e.message); return saved.filter(p=>p.team===t.abbreviation); }   // keep what we had for that team
}))).flat();
const players=[...new Map(found.map(p=>[p.id,p])).values()];
if(!players.length) throw Error('No rosters could be read');

const old=new Map(saved.map(p=>[p.id,p])), KEEP=['gamesPlayed','avgPoints','avgRebounds','avgAssists','avgSteals','avgBlocks','avgTurnovers','avgMinutes','fieldGoalPct','threePointFieldGoalPct','freeThrowPct'];
try{
  const j=await get(`https://site.web.api.espn.com/apis/common/v3/sports/basketball/nba/statistics/byathlete?limit=1000&isqualified=false&season=${season}&seasontype=2`);
  const names=Object.fromEntries(j.categories.map(c=>[c.name,c.names])), by=new Map(j.athletes.map(a=>[String(a.athlete.id),a]));
  for(const p of players){
    const a=by.get(p.id), all=Object.fromEntries((a?.categories||[]).flatMap(c=>names[c.name].map((k,i)=>[k,c.totals[i]])));
    p.s=Object.fromEntries(KEEP.filter(k=>all[k]!=null).map(k=>[k,all[k]]));
  }
}catch(e){ console.warn(e.message); for(const p of players) p.s=old.get(p.id)?.s||{}; }
players.sort((a,b)=>a.last.localeCompare(b.last)||a.full.localeCompare(b.full));
await writeFile(FILE,'[\n'+players.map(p=>JSON.stringify(p)).join(',\n')+'\n]\n');
console.log(`${players.length} former Duke players on ${new Set(players.map(p=>p.team)).size} NBA teams, ${players.filter(p=>p.s.gamesPlayed).length} with stats`);
