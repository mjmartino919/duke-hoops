// Opening screen: Cameron Indoor Stadium, shown once each time the app is opened.
// The first frame (empty arena) matches the stills in icons/launch-2, which iOS shows
// before any page can run. If the rail or floor changes, run scripts/launch-stills.mjs.
{
const L=(...p)=>'M'+p.map(a=>a.join(' ')).join('L');
// ---- banners
const W=60,H=124,G=10,X0=195-(5*W+4*G)/2,Y=80;
const ball=(x,y,r)=>`<g fill="none" stroke="#00539b" stroke-width="1.5"><circle cx="${x}" cy="${y}" r="${r}"/><path d="M${x-r} ${y}h${2*r}M${x} ${y-r}v${2*r}M${x-r*.72} ${y-r*.7}q${r*.75} ${r*.7} 0 ${r*1.4}M${x+r*.72} ${y-r*.7}q${-r*.75} ${r*.7} 0 ${r*1.4}"/></g>`;
// Each banner is uncovered from the top down behind a moving window, one after another.
// The cloth itself never moves or stretches, so no banner can lean toward the next.
const banners=`<clipPath id="cloth"><rect x="0" y="${Y}" width="${W}" height="${H}"/></clipPath>`+[0,1,2,3,4].map(i=>
 `<g transform="translate(${X0+i*(W+G)} 0)" style="--i:${i}"><g class="ban"><g clip-path="url(#cloth)"><g class="still"><rect fill="#fff" y="${Y}" width="${W}" height="${H}"/>${ball(W/2,Y+H/2,18)}</g></g>
 <path d="${[0,1,2,3].map(k=>`M${3+k*14.7} ${Y+H}h10v6h-10z`).join('')}" fill="var(--hem)"/></g></g>`).join('');
// ---- basket and frame, traced from the reference: its x center is 248
const S=.64,T=([x,y])=>[+(195+(x-248)*S).toFixed(1),+(y*S+213).toFixed(1)], P=(...p)=>L(...p.map(T));
// Each line draws itself downward, timed by its height, so the frame never crosses the banners.
const line=(w,pts,cap='round')=>{const ys=pts.map(p=>p[1]),top=Math.min(...ys),at=y=>1.35+(y-30)/530*.7;
 return `<path class="bar" pathLength="1" stroke-width="${w}" stroke-linecap="${cap}" style="animation-delay:${at(top).toFixed(2)}s;animation-duration:${Math.max(.2,at(Math.max(...ys))-at(top)).toFixed(2)}s" d="${P(...pts)}"/>`};
const pair=(w,pts,cap)=>line(w,pts,cap)+line(w,pts.map(([x,y])=>[496-x,y]),cap);
// ---- net, measured from the Duke basketball logo: 5 openings at the rim, 2 at the bottom, straight strands
const N=([x,y])=>[248+(x-565)*.0787,540.5+(y-108)*.0787];
const strand=(w,start,time,pts,cap='butt')=>`<path class="bar" pathLength="1" stroke-width="${w}" stroke-linecap="${cap}" style="animation:draw ${time.toFixed(2)}s ${start}s linear both" d="${P(...pts.map(N))}"/>`;
const net=`<path fill="var(--bg)" d="${P(...[[155,145],[975,145],[720,793],[410,793]].map(N))}Z"/>`
 +strand(2.9,1.95,.12,[[107,137],[1023,137]])
 +[0,1,2,3,4].map(k=>{const rows=Math.min(3,5-k), a=[155+k*164,175], b=[a[0]+rows*82,175+rows*205], m=([x,y])=>[1130-x,y];
  return strand(2.4,2.05,rows*.13,[a,b],'round')+strand(2.4,2.05,rows*.13,[m(a),m(b)],'round')}).join('')
 +strand(2.6,2.42,.1,[[390,793],[740,793]]);
const hoop=`<g class="hoop">${[
 line(7,[[238,32],[258,32]],'butt'),
 pair(5,[[106,55],[239,420]]), line(5,[[248,30],[248,420]]),
 pair(2.6,[[244,36],[136,127]]), pair(2.6,[[109,60],[156,107]]), line(2.6,[[136,127],[360,127]]),
 pair(2.6,[[138,131],[248,238],[302,292]]), pair(2.6,[[194,292],[248,352],[268,376]]),
 line(7,[[231,423],[265,423]],'butt'), line(9,[[248,424],[248,450]],'butt'),
 pair(4,[[250,449],[155,449],[155,557],[250,557]],'butt'), pair(6.5,[[153,512],[153,560]],'butt'),
 pair(3,[[250,494],[213,494],[213,541],[250,541]],'butt')].join('')}${net}</g>`;
// ---- floor in one-point perspective
const F=622, px=(k,y)=>195+k*(y-470);
const quad=(k,a,b)=>L([px(-k,a),a],[px(k,a),a],[px(k,b),b],[px(-k,b),b])+'Z';
const floor=`<rect x="-2000" y="${F}" width="4390" height="2000" fill="var(--bg)"/>
 <path d="${quad(1.02,F+10,1400)}" fill="var(--floor)"/>
 <path d="${quad(.32,F+10,674)}" fill="var(--bg)"/>
 <g fill="none" stroke="var(--court)" stroke-width="2"><path d="${quad(1.02,F+10,1400)}${quad(.32,F+10,674)}M-2000 752H2390"/><ellipse cx="195" cy="752" rx="122" ry="52" fill="var(--floor)"/><path d="M${px(-.2,674)} 674a${.2*204} 11 0 0 0 ${.4*204} 0"/></g>`;
const mark=`<ellipse class="mark" cx="195" cy="752" rx="122" ry="52" fill="#fff"/>`;   // grows to white as the screen leaves
const scene=`<svg viewBox="0 0 390 844" preserveAspectRatio="xMidYMax meet"><path class="rail" d="M-2000 ${Y}H2390"/>${floor}${hoop}${banners}${mark}</svg>`;
const sp=document.querySelector('#splash'), theme=document.querySelector('meta[name=theme-color]');
let seen; try{ seen=sessionStorage.splash; sessionStorage.splash=1; }catch{}
if(seen) sp.remove();   // a reload, not a fresh open
else{
  sp.innerHTML=scene; theme.content='#00539b';
  let left=false;
  const leave=()=>{ if(left) return; left=true; sp.classList.add('out'); setTimeout(()=>theme.content='#ffffff',430); setTimeout(()=>sp.remove(),750); };
  setTimeout(leave,3100); sp.addEventListener('click',leave);
}
}
