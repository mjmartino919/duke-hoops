// Opening screen: Cameron Indoor Stadium, shown once each time the app is opened.
// The first frame (empty arena) matches the stills in icons/launch-3, which iOS shows
// before any page can run. If the rail or floor changes, run scripts/launch-stills.mjs.
{
const L=(...p)=>'M'+p.map(a=>a.join(' ')).join('L');
// ---- banners
const W=60,H=124,G=10,X0=195-(5*W+4*G)/2,Y=80;
const tabs=y=>`<path d="${[0,1,2,3].map(k=>`M${3+k*14.7} ${y}h10v6h-10z`).join('')}" fill="var(--hem)"/>`;   // the hangers, four above and four below
// Each banner is uncovered from the top down behind a moving window, one after another.
// The cloth itself never moves or stretches, so no banner can lean toward the next.
const banners=`<clipPath id="cloth"><rect x="0" y="${Y-6}" width="${W}" height="${H+6}"/></clipPath>`+[0,1,2,3,4].map(i=>
 `<g transform="translate(${X0+i*(W+G)} 0)" style="--i:${i}"><g class="ban"><g clip-path="url(#cloth)"><g class="still">${tabs(Y-6)}<rect fill="#fff" y="${Y}" width="${W}" height="${H}"/></g></g>
 ${tabs(Y+H)}</g></g>`).join('');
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
 +strand(2.1,1.95,.12,[[107,137],[1023,137]])
 +[0,1,2,3,4].map(k=>{const rows=Math.min(3,5-k), a=[155+k*164,175], b=[a[0]+rows*82,175+rows*205], m=([x,y])=>[1130-x,y];
  return strand(1.7,2.05,rows*.13,[a,b],'round')+strand(1.7,2.05,rows*.13,[m(a),m(b)],'round')}).join('')
 +strand(1.8,2.42,.1,[[390,793],[740,793]]);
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
// 3-point line: 22 ft 1.75 in from the rim, 21 ft 8 in at the corners; 1 ft across = .0408
const foot=(x,d)=>{const y=470+1/(1/162-d*.0000609);return [+px(x*.0408,y).toFixed(1),+y.toFixed(1)]};
const three=(()=>{const R=22.15,c=21.67,a0=Math.acos(c/R),p=[foot(-c,0)];
 for(let i=0;i<=40;i++){const a=Math.PI-a0-(Math.PI-2*a0)*i/40;p.push(foot(R*Math.cos(a),5.25+R*Math.sin(a)))}
 return L(...p,foot(c,0))})();
const floor=`<rect x="-2000" y="${F}" width="4390" height="2000" fill="var(--bg)"/>
 <path d="${quad(1.02,F+10,1400)}" fill="var(--floor)"/>
 <path d="${quad(.32,F+10,664)}" fill="var(--bg)"/>
 <g fill="none" stroke="var(--court)" stroke-width="2"><path d="${quad(1.02,F+10,1400)}${quad(.32,F+10,664)}${three}M-2000 762H2390"/><ellipse cx="195" cy="762" rx="122" ry="50" fill="var(--floor)"/><path d="M${px(-.2,664)} 664a${.2*194} 12 0 0 0 ${.4*194} 0"/></g>`;
const mark=`<ellipse class="mark" cx="195" cy="762" rx="122" ry="50" fill="#fff"/>`;   // grows to white as the screen leaves
const scene=`<svg viewBox="0 0 390 844" preserveAspectRatio="xMidYMax meet"><path class="rail" d="M-2000 ${Y-6}H2390"/>${floor}${hoop}${banners}${mark}</svg>`;
const sp=document.querySelector('#splash'), theme=document.querySelector('meta[name=theme-color]');
let seen; try{ seen=sessionStorage.splash; sessionStorage.splash=1; }catch{}
if(seen) sp.remove();   // a reload, not a fresh open
else{
  sp.innerHTML=scene; theme.content='#00539b';
  // From the home screen, iOS starts the page below the status bar but draws the launch still
  // over the whole screen. Size the scene to the screen, from the bottom up, so the two line up.
  if(navigator.standalone&&innerWidth===screen.width) sp.firstChild.style.cssText=`top:auto;height:${screen.height}px`;
  // iOS tints the area behind the clock from whatever is fixed to the top edge, and after the blue
  // splash it keeps a pale tint until the first touch. Once the screen is white, hand that edge to
  // a white sliver, inside the empty space above the headers, and drop it when a touch or scroll starts.
  const settle=()=>{
    theme.content='#ffffff';
    const edge=document.createElement('div'); edge.id='edge'; document.body.append(edge);
    const on=['touchstart','pointerdown','wheel','keydown','scroll'], drop=()=>{ edge.remove(); on.forEach(t=>removeEventListener(t,drop,true)); };
    on.forEach(t=>addEventListener(t,drop,{capture:true,passive:true}));
  };
  let left=false;
  const leave=()=>{ if(left) return; left=true; sp.classList.add('out'); setTimeout(settle,460); setTimeout(()=>sp.remove(),750); };
  setTimeout(leave,3100); sp.addEventListener('click',leave);
}
}
