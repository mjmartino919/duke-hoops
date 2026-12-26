// Opening screen: Cameron Indoor Stadium, shown once each time the app is opened.
// The first frame (empty arena) matches the stills in icons/launch, which iOS shows
// before any page can run. If the roof or floor changes, run scripts/launch-stills.mjs.
{
const L=(...p)=>'M'+p.map(a=>a.join(' ')).join('L');
// ---- roof: one arched steel girder, the basket hangs from it
const arch=(x,o)=>o+ (x-195)**2/640;
let web=''; for(let x=-495,k=0;x<=885;x+=30,k++) web+=(k?'L':'M')+x+' '+arch(x,k%2?214:234);
const curve=o=>{let d='';for(let x=-495;x<=885;x+=15)d+=(d?'L':'M')+x+' '+arch(x,o);return d};
// ---- banners
const W=60,H=124,G=10,X0=195-(5*W+4*G)/2,Y=80;
const ball=(x,y,r)=>`<g fill="none" stroke="#00539b" stroke-width="1.5"><circle cx="${x}" cy="${y}" r="${r}"/><path d="M${x-r} ${y}h${2*r}M${x} ${y-r}v${2*r}M${x-r*.72} ${y-r*.7}q${r*.75} ${r*.7} 0 ${r*1.4}M${x+r*.72} ${y-r*.7}q${-r*.75} ${r*.7} 0 ${r*1.4}"/></g>`;
const banners=[1991,1992,2001,2010,2015].map((yr,i)=>{const x=X0+i*(W+G),c=x+W/2;
 return `<g class="ban" style="--i:${i}"><rect fill="#fff" x="${x}" y="${Y}" width="${W}" height="${H}"/>
 <path d="${[0,1,2,3].map(k=>`M${x+3+k*14.7} ${Y+H}h10v6h-10z`).join('')}" fill="var(--hem)"/>
 <text x="${c}" y="${Y+20}" font-size="8.6">NATIONAL</text><text x="${c}" y="${Y+30}" font-size="8.6">CHAMPIONS</text>
 ${ball(c,Y+60,16)}<text x="${c}" y="${Y+107}" font-size="19">${yr}</text></g>`}).join('');
// ---- basket and frame, traced from the reference: its x center is 248
const S=.64,T=([x,y])=>[+(195+(x-248)*S).toFixed(1),+(y*S+213).toFixed(1)], P=(...p)=>L(...p.map(T));
const both=(...p)=>P(...p)+P(...p.map(([x,y])=>[496-x,y]));
const net=(()=>{let d='';const n=4,R=4,y0=546,y1=604,half=f=>27-14*Math.pow(f,.7);
 const at=(k,r)=>[248+(k/n-.5)*2*half(r/R),y0+(y1-y0)*r/R];
 for(let r=0;r<R;r++)for(let k=(r%2)/2;k<=n;k++)for(const s of[-.5,.5])if(k+s>=0&&k+s<=n)d+=P(at(k,r),at(k+s,r+1));
 for(let r=1;r<R;r+=2)d+=P(at(0,r-1),at(0,r+1))+P(at(n,r-1),at(n,r+1));
 return d})();
const hoop=`<g class="hoop"><g class="bar">
 <path stroke-width="5" d="${both([106,55],[239,420])}"/>
 <path stroke-width="5" d="${P([248,30],[248,420])}"/>
 <path stroke-width="2.6" d="${both([244,36],[136,127])}${both([109,60],[156,107])}${P([136,127],[360,127])}${both([138,131],[248,238],[302,292])}${both([194,292],[248,352],[268,376])}"/>
 <path stroke-width="7" stroke-linecap="butt" d="${P([238,32],[258,32])}${P([231,423],[265,423])}"/>
 <path stroke-width="9" stroke-linecap="butt" d="${P([248,424],[248,450])}"/>
 <path stroke-width="4" fill="var(--bg)" d="${P([155,449],[341,449],[341,557],[155,557])}Z"/>
 <path stroke-width="6.5" stroke-linecap="butt" d="${both([153,512],[153,560])}"/>
 <path stroke-width="3" d="${P([213,494],[283,494],[283,541],[213,541])}Z"/></g>
 <g class="net"><path class="bar" stroke-width="1.5" d="${net}"/></g>
 <path class="bar" stroke-width="4" d="${P([218,544],[278,544])}"/></g>`;
// ---- floor in one-point perspective
const F=622, px=(k,y)=>195+k*(y-470);
const quad=(k,a,b)=>L([px(-k,a),a],[px(k,a),a],[px(k,b),b],[px(-k,b),b])+'Z';
const floor=`<rect x="-2000" y="${F}" width="4390" height="2000" fill="var(--bg)"/>
 <path d="${quad(1.02,F+10,1400)}" fill="var(--floor)"/>
 <path d="${quad(.32,F+10,674)}" fill="var(--bg)"/>
 <g fill="none" stroke="var(--court)" stroke-width="2"><path d="${quad(1.02,F+10,1400)}${quad(.32,F+10,674)}M-2000 752H2390"/><path d="M${px(-.2,674)} 674a${.2*204} 11 0 0 0 ${.4*204} 0"/></g>`;
const mark=`<g class="mark"><ellipse cx="195" cy="752" rx="122" ry="52" fill="#fff"/>
 <g transform="translate(195 752) scale(1 .47)"><image href="icons/duke.png" x="-76" y="-76" width="152" height="152"/></g></g>`;
const scene=`<svg viewBox="0 0 390 844" preserveAspectRatio="xMidYMax meet"><g class="roof"><path d="${curve(214)}"/><path d="${curve(234)}"/><path d="${web}"/><path d="M-2000 ${Y}H2390"/></g>${floor}${hoop}${banners}${mark}</svg>`;


const sp=document.querySelector('#splash'), theme=document.querySelector('meta[name=theme-color]');
let seen; try{ seen=sessionStorage.splash; sessionStorage.splash=1; }catch{}
if(seen) sp.remove();   // a reload, not a fresh open
else{
  sp.innerHTML=scene; theme.content='#00539b';
  let left=false;
  const leave=()=>{ if(left) return; left=true; sp.classList.add('out'); setTimeout(()=>theme.content='#ffffff',430); setTimeout(()=>sp.remove(),750); };
  setTimeout(leave,2700); sp.addEventListener('click',leave);
}
}
