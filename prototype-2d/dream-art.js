// PixelCore effects for the wide courtyard. Sky, foothills, water and tree have separate depth masks.
import {drawCloudDream} from './day-dreams.js';
const {sin,cos,round,sqrt,PI,abs,floor}=Math;
const clamp=x=>Math.min(1,Math.max(0,x));
const wave=x=>.5+.5*sin(x);
const pulse=u=>clamp(6*u)*clamp(5*(1-u));
const water=[.78,.79];
function reflect(f,x,color,power,t,width=1) {
  f.style({z:.765,blend:'add',lit:false,air:true,on:water});
  for(let i=0;i<19;i++) {
    const d=i*2%31,dx=round(width*(2+d*.23)*sin(i*17+t*1.7));
    f.rect(x+dx,109+d,round(width*(2+i%5)),1,color,power*(1-d/36)*(.22+.55*wave(t*2.5+i*9)));
  }
  f.style({on:null});
}

function whale(f,e) {
  const {age:t,u,seed,alpha:a}=e;
  const x=round(-44+463*u), y=round(43+10*sin(u*PI*2+.4)+3*sin(t*.74+seed));
  // A rounded forehead, deep chest, tapering peduncle and two independently flexing flukes.
  const axis=i=>y+round(i*.065+sin(.9*t+i*.061)*(.7+Math.max(0,-i-12)*.23));
  const profile=[[-44,2],[-34,3],[-27,5],[-21,8],[-10,11],[1,13],[15,14],[26,13],[34,11],[39,8],[42,4],[43,2]];
  const ice=0xacf7f4, foam=0xf3f8e4;
  f.style({z:.962,air:true,lit:false,blend:'add'});
  f.glow(x+8,y,49,0x6bc8fc,a*.31,2.4);
  for(let i=0;i<30;i++) {
    const z=(t*.21+i*.723)%1;
    const px=x-40-round(z*62),py=y+round(sin(t*1.15+i*47)*(4+z*13)-12*z);
    f.pixel(px,py,ice,a*(1-z)*.78);
    if(i%7===0) f.star(px,py,2,0xaabfff,a*(1-z)*.42);
  }
  f.style({blend:'alpha'});
  const tail=axis(-43);
  for(let i=0;i<17;i++) {
    const k=i/16,h=round(1+4*sin(PI*k)),v=round(k*(12+sin(t*.94)*4));
    f.rect(x-43-i,tail-v-h,1,h+1,0x47a9cf,a);
    f.rect(x-43-i,tail-v-h,1,1,ice,a);
    f.rect(x-43-i,tail+v-2,1,h+1,0x6888d6,a);
    f.pixel(x-43-i,tail+v+h-2,ice,a);
  }
  for(let i=0;i<13;i++) f.rect(x-23+i,y-12-round((12-i)*.55),1,10,0x518ccc,a);
  for(let j=1;j<profile.length;j++) {
    const [lo,r]=profile[j-1],[hi,s]=profile[j];
    for(let i=lo;i<hi;i++) {
      const h=round(r+(s-r)*(i-lo)/(hi-lo)),mid=axis(i),top=mid-h;
      const split=mid+round(h*(.36+.17*sin(i*.1))),px=x+i;
      f.rect(px,top,1,2*h+1,0x3665ae,a);
      f.rect(px,top,1,Math.max(1,round(h*.5)),0x52a7d1,a*.8);
      f.rect(px,top,1,1,0x9af0ff,a*.91);
      f.rect(px,split,1,mid+h-split+1,0x83ccdf,a);
      f.rect(px,mid+h-1,1,2,ice,a*.93);
      if(i>6 && i%4===0) f.line(px,split,px-3,mid+h-1,1,0x557abe,a*.6);
      if(i>=19) f.pixel(px,split,0x203d80,a);
      if(i%6===0) f.pixel(px,mid-round(h*.4*wave(i*7)),ice,a*.78);
    }
  }
  const flap=sin(t*1.18);
  for(let j=0;j<21;j++) {
    const py=axis(7)+4+round(j*(.61+.37*flap)),h=round(2+4*sin(j*PI/20)-j*.095);
    f.rect(x+10-j,py,1,h,0x4078bc,a);
    f.pixel(x+10-j,py+h,ice,a);
  }
  f.circle(x+22,axis(22)+1,2,0x18294a,a);
  f.pixel(x+23,axis(22),foam,a);
  f.style({blend:'add'});
  for(let j=0;j<7;j++) {
    const px=x-18+j*7,py=axis(px-x)-4-round(3*sin(j*1.1));
    f.star(px,py,j%3?1:2,foam,a*(.35+.35*wave(j+t*1.8)));
  }
  for(let i=0;i<12;i++) {
    const k=(t+i*.067)%8/1.6;
    if(k>1) continue;
    const px=x+19+round((i%2?1:-1)*k*(5+i)),py=y-12-round(54*k*(1-k));
    f.pixel(px,py,foam,pulse(k)*a);
    f.glow(px,py,3,ice,pulse(k)*a*.46,2);
  }
}

function lanterns(f,e,wind) {
  const {age:t,alpha:a,seed}=e;
  for(let i=0;i<7;i++) {
    const u=(t-i*1.32)/(20+i%3*2);
    if(u<=0||u>=1) continue;
    const x=round(157+(i*47)%106+sin(t*.53+i+seed)*4+wind*u*86);
    const y=round(125-132*u+sin(t*1.7+i)),size=i%3===1?2:3;
    const k=a*pulse(u)*(.91+.09*sin(6*t+i));
    f.style({z:.839,air:true,lit:false,blend:'alpha'});
    f.rect(x-size,y-4,2*size+1,6,0xe56d48,k);
    f.rect(x-size+1,y-5,2*size-1,9,0xffaa50,k);
    f.rect(x-size+1,y+3,2*size-1,1,0x993c38,k);
    f.rect(x-1,y,3,3,0xffed9b,k);
    f.pixel(x,y-1,0xfff7c3,k);
    f.style({blend:'add'});
    f.glow(x,y,12,0xff8b42,k*.68,2.1);
    if(y>64) reflect(f,x,0xffaf54,k*.52,t+i);
  }
}

function sprites(renderer,e) {
  const f=renderer.fx,{alpha:a,age:t,seed}=e;
  const gathering=clamp((.48-abs(e.u-.5))*4);
  f.style({z:.346,blend:'add',lit:false,air:true});
  for(let i=0;i<8;i++) {
    const angle=t*.55+i*2.4+seed+.25*sin(t*.7+i);
    const spread=1+(1-gathering)*1.65,r=15+i%4*8;
    const x=round(293+cos(angle)*r*spread),y=round(151+sin(angle*1.6)*10*spread+4*sin(t*2+i));
    const c=[0x80ffe4,0xffc184,0xe19aff][i%3],k=a*(.61+.39*wave(t*2.1+i));
    f.glow(x,y,10,c,k*.69,2);
    for(const side of [-1,1]) {
      const reach=1+round(2*wave(t*12+i));
      f.line(x,y,x+side*reach,y-3,1,c,k*.92);
      f.line(x,y+1,x+2*side,y+2,1,c,k*.74);
    }
    f.rect(x,y-1,1,3,0xfff9d6,a);
    for(let j=1;j<=4;j++) f.pixel(x+round(sin(angle)*j*2),y+j, c,k*(1-j/5));
  }
  if(a>.02) renderer.addLight({x:278+round(4*sin(t*.52)),y:163,color:[.23,.91,.72],
    intensity:a*(.43+.12*sin(t*2)),radius:30,kind:'point',soft:true,aspect:.68,gi:.32,name:'spring sprites'});
}

function island(f,e,wind) {
  const {age:t,u,alpha:a,seed}=e;
  const x=round(72+162*u+sin(t*.45+seed)*3),y=round(43+6*sin(t*.62)+4*sin(u*PI));
  f.style({z:.957,blend:'alpha',air:true,lit:false});
  for(let i=-34;i<=34;i++) {
    const q=1-abs(i/35),h=round(3+q*(17+6*sin(i*.43)+3*sin(i*.91)));
    const py=y-round(q*3), c=sin(i*.72)+i*.021;
    f.rect(x+i,py,1,h,c>.42?0x686079:c>-.6?0x85778a:0xb18f8b,a);
    f.rect(x+i,py-1,1,round(2+q*4*wave(i*1.83)),0x4a7962,a);
    f.rect(x+i,py-2,1,2,0x97b766,a);
    if(i%6===1) f.rect(x+i,py+h-1,1,4,0x8a787c,a*.7);
  }
  // The water disintegrates into mist before it reaches the mountains.
  for(let j=0;j<37;j++) {
    const k=j/37,px=x+7+round(k*k*wind*19+sin(t*2-j*.4)*k*2);
    f.rect(px,y-4+j,5-round(3*k),1,0x83ceeb,a*(1-k*k));
    if((j-floor(t*16))%7) f.pixel(px+1,y-4+j,0xe2ffff,a*(1-k));
    if(j>14) f.pixel(px+round(6*sin(j*67+t*2)),y+j,0xb7f5fc,a*(1-k));
  }
  for(const [dx,h] of [[-20,11],[-12,18],[-5,10],[21,9]]) {
    f.rect(x+dx,y-h-3,2,h,0x634957,a);
    const tip=x+dx+round(wind*2+sin(t*2)*.7);
    for(const [sx,sy,r,c] of [[-3,1,5,0x406966],[2,-1,6,0x537f65],[-1,-4,5,0x82a462],[-3,-6,3,0xb8c976]])
      f.circle(tip+sx,y-h-2+sy,r,c,a);
  }
  f.rect(x+7,y-13,11,9,0xefcea2,a);
  for(let j=0;j<6;j++) f.rect(x+11-j,y-19+j,3+j*2,1,0xa95845,a);
  f.rect(x+9,y-9,3,5,0x604553,a);
  f.rect(x+14,y-10,2,3,0xfff2b5,a);
  f.rect(x+15,y-21,2,6,0x8b6152,a);
  for(let j=0;j<6;j++) f.circle(x+16+round(j*wind*2),y-22-j*2,2,0xffecd7,a*(.58-j*.09));
  f.veilStyle({cell:[15,4],levels:4,seed:54,grain:.75,edge:.66});
  f.veil(x-17,y+10,38,8,0xf8e7dc,a*.68,t*4,0);
}

function rainbow(f,e) {
  const colors=[0xff6a75,0xffae54,0xffe47a,0x70e396,0x5ac7ff,0xa08aea];
  const x=222,y=152;
  f.style({z:.939,blend:'alpha',air:true,lit:false});
  for(let j=0;j<2;j++) {
    const r=j?136:116;
    for(let i=-r+3;i<r-2;i++) {
      const py=y-round(sqrt(r*r-i*i));
      if(py>110) continue;
      const k=e.alpha*(j?.37:.66)*clamp((109-py)/20)*(.92+.08*sin(e.age*.6+i*.021));
      for(let n=0;n<6;n++) {
        const lo=round(n*1.65),hi=round((n+1)*1.65);
        f.rect(x+i,py+lo,1,hi-lo,colors[j?5-n:n],k);
      }
    }
  }
  for(let i=0;i<6;i++) reflect(f,185+i*11,colors[i],e.alpha*.38,e.age+i);
}

function fireworks(f,e) {
  const {age:t,alpha:a,seed}=e;
  for(let i=0;i<9;i++) {
    const age=t-i*1.74-.45;
    if(age<0||age>3.8) continue;
    const x=128+(i*71+seed)%129,y=31+(i*43+seed)%29;
    const c=[0xffad61,0xf491bf,0x73e4ff,0xffcf82][i%4],r=17+i%3*4;
    f.style({z:.836,air:true,lit:false,blend:'add'});
    if(age<.88) {
      const v=age/.88,h=round(122-(122-y)*v*(1.6-.6*v));
      f.line(x,h,x,h+9,1,0xffb56a,a*.7);
      f.glow(x,h,5,c,a*.67,2);
      continue;
    }
    const u=(age-.88)/2.92,scale=1-(1-u)**4;
    const k=a*(1-u)**1.3;
    f.glow(x,y,37,c,k*.47,2);
    for(let j=0;j<38;j++) {
      const angle=j*2.399+i,span=r*(j%3?1:.57)*(.83+.2*sin(11*j));
      const dx=cos(angle)*span,dy=sin(angle)*span;
      const px=x+round(dx*scale),py=y+round(dy*scale+u*u*24);
      const trail=Math.max(0,u-.038),s=1-(1-trail)**4;
      const color=j%6?c:0xfff0cb;
      f.line(x+round(dx*s),y+round(dy*s+trail*trail*24),px,py,1,color,k*.72);
      f.pixel(px,py,color,k);
      if(j%3===0) f.glow(px,py,4,c,k*.65,2);
    }
    reflect(f,x,c,k*.89,t,1.7);
  }
}

function supermoon(f,e) {
  const {age:t,alpha:a,u}=e,x=round(256-37*u),y=round(66-20*sin(PI*u)),r=29;
  f.style({z:.967,lit:false,air:true,blend:'add'});
  f.glow(x,y,75,0xffc787,a*.39,2.2);
  f.style({blend:'alpha'});
  f.circle(x,y,r,0xffd69e,a);
  f.circle(x-2,y-2,r-3,0xffedbd,a);
  for(const [dx,dy,size] of [[-10,-12,6],[-3,-9,5],[8,-18,4],[13,5,7],[8,9,4],[-15,11,3],[-6,16,2],[18,-9,2]]) {
    f.circle(x+dx,y+dy,size,0xe6b385,a*.54);
    f.circle(x+dx+1,y+dy+1,size-1,0xf3ce99,a*.7);
  }
  f.style({blend:'add'});
  f.glow(x-9,y-11,34,0xffeacf,a*.22,2);
  reflect(f,x,0xffdf92,a*1.06,t,2.5);
}

function meteors(f,e) {
  const {age:t,alpha:a,seed}=e;
  f.style({z:.967,lit:false,air:true,blend:'add'});
  for(let j=0;j<68;j++) {
    const u=(t-j*.39-.18*sin(j*21))/(1.2+.72*wave(7*j));
    if(u<0||u>1) continue;
    const k=a*pulse(u),x0=80+(j*149+seed)%297,y0=-5+(j*71)%34;
    const dx=60+round(78*wave(j*34)),dy=round(dx*(.39+.19*wave(j*19)));
    const x=x0-round(dx*u),y=y0+round(dy*u),c=j%3?0x94dfff:0xffc89a;
    for(let i=0;i<10;i++) {
      const point=n=>[x+round(dx*n*.041),y-round(dy*n*.041)];
      f.line(...point(i),...point(i+1),1,c,k*(1-i/10)**1.7);
    }
    f.glow(x,y,6,c,k*.55,2);
    f.star(x,y,j%4?1:2,0xfff1ce,k*.79);
    if(x>157 && x<260) reflect(f,x,c,k*.28,t);
    f.style({z:.967,blend:'add'});
  }
}

export function drawDream(renderer,e,wind,plane) {
  if(!e || e.alpha<.001) return;
  const f=renderer.fx;
  if(plane==='sky') {
    if(e.id==='whale') whale(f,e);
    if(e.id==='island') island(f,e,wind);
    if(e.id==='moon') supermoon(f,e);
    if(e.id==='meteors') meteors(f,e);
  } else {
    drawCloudDream(f,e,wind);
    if(e.id==='lanterns') lanterns(f,e,wind);
    if(e.id==='sprites') sprites(renderer,e);
    if(e.id==='fireworks') fireworks(f,e);
    if(e.id==='rainbow') rainbow(f,e);
  }
  f.style({on:null,blend:'alpha',air:false,lit:false});
}
