// Life on the three planes of the wide courtyard. No wall-clock timers or per-frame randomness.
import {createLabrador,drawLabrador} from './labrador.js';

const {round,sin,cos,PI,abs}=Math;
const clamp=x=>Math.max(0,Math.min(1,x));
const smooth=x=>clamp(x)**2*(3-2*clamp(x));
const wave=x=>(1+sin(x))*.5;
const lake=[.78,.79];
const cottages=[[121,124,19],[143,136,15],[157,133,22],[182,142,12],[196,145,9]];

export function rainAhead(weather) {
  if(!weather?.observedAtLocal) return false;
  const now=weather.observedAtLocal.slice(0,13);
  const next=weather.hourly?.find(h=>h.observedAtLocal?.slice(0,13)>now);
  return Boolean(next && (next.liquidRain>.02 || next.snowfall>0 || next.precipitation>.1));
}

export function dailyState(t,w,season,light,city,mode,soon) {
  const clock=mode==='live'?city?.observedAtLocal?.slice(11,16):null;
  const hour=clock ? Number(clock.slice(0,2))+Number(clock.slice(3))/60 :
    mode==='dusk'?18.5:mode==='night'||mode==='galaxy'?21:12;
  const dark=light>.45, late=hour>=23||hour<5;
  const wet=w.rain>.025 || w.snow>.035;
  const winter=season.skyIndex===3;
  const morning=hour>4&&hour<10?smooth((hour-4)/2)*smooth((10-hour)/3):0;
  const wind=w.speed*w.direction;
  const gust=wind*(.74+.46*sin(t*3)+.25*sin(t*6.7))+.08*sin(t*2.2);
  const butterflies=season.skyIndex<2 && !wet && !dark && w.speed<.79;
  const shelter=w.rain>.095||w.snow>.24;
  const drying=!wet && !soon && !dark && hour>=7 && hour<18 && w.speed<.88;
  const quiet=late?.12:1;
  const rooms=[light*smooth((light-.05)/.44)*quiet,
    light*smooth((light-.34)/.49)*(hour>=22||hour<6?0:.94)];
  return {t,wind,gust,light,wet,dark,late,hour,season:season.skyIndex,winter,morning,
    butterflies,shelter,drying,rooms,walkBy:!late&&light>.44 && t%43>=8 && t%43<16,
    lampX:105+round(2.5*gust),lampY:133-round(abs(gust))};
}

function smoke(fx,a,w) {
  const {t,winter,wind,dark,hour}=a;
  const cooking=hour>=6&&hour<9 || hour>=11&&hour<14 || hour>=17&&hour<21;
  const amount=(winter?.85:cooking?.62:.22)*(1-w.rain*.5);
  fx.style({z:.47,lit:false,blend:'alpha',air:true});
  fx.veilStyle({cell:[6,5],levels:4,edge:.65,grain:.7,dither:.02,core:.16,seed:72});
  for(let i=0;i<10;i++) {
    const u=(t*.23+i*.1)%1;
    const x=63+wind*(u*14+u*u*38)+u*(4*sin(t*1.8-u*7)+2*cos(t*.7-u*12));
    const y=55-(winter?48:39)*u*(1-w.speed*.32);
    fx.veil(x,y,3+u*12,4+u*8,dark?0x94a1bf:0xfff1e2,
      amount*(1-u)**1.3*smooth(u*14+.34),t*1.2,-t*3);
  }
  fx.style({air:false});
}

function clothes(b,a,amount) {
  b.style({z:.496,shade:'flat',occ:0,emis:0});
  b.line(201,127,201,155,2,0x806047);
  b.line(201,126,201,153,1,0xcdab76);
  const lineY=x=>126+round(3*sin((x-144)*PI/57));
  for(let x=144;x<201;x++) b.rect(x,lineY(x),1,1,0x625144);
  if(amount<.04) return;
  for(const [j,start,w,h,c,hem] of [[0,149,15,14,0xfff6e3,0xc7d3c4],
    [1,168,11,10,0x96bad4,0x537898],[2,184,10,9,0xe89477,0xa15142]]) {
    const x=round(145+(start-145)*amount), y=lineY(x);
    const width=round(w*amount);
    if(width<2) continue;
    for(let row=0;row<h;row++) {
      const u=row/h;
      const dx=round(u*(a.wind*5+sin(a.t*3.2-u*3+j)*(1+abs(a.wind)*3)));
      const side=j && row>3?2:0;
      const span=Math.max(1,width-side*2);
      b.rect(x+dx+side,y+row,span,1,row===h-2||row===4&&j?hem:c);
      if(span>=6) b.rect(x+dx+side+round(span*.32),y+row,1,1,hem);
    }
    for(const k of [1,width-2]) b.rect(x+k,y-1,1,3,0xb68d51);
  }
}

function breezes(b,a,porch) {
  const {t,gust,lampX:x,lampY:y}=a;
  b.style({z:.405,shade:'flat',occ:0,emis:0});
  b.line(105,125,x,y-3,1,0x533c2b);
  b.rect(x-2,y-2,5,7,0x614836);
  b.rect(x-3,y-2,7,1,0x986541);
  b.rect(x-1,y-3,3,1,0xc89660);
  b.style({z:.397,emis:round(porch*108)});
  b.rect(x-1,y-1,3,4,porch>.15?0xffc173:0x93856d);
  b.style({z:.399,emis:0});
  const swing=gust+(a.chimeSwing||0);
  const cx=34+round(swing*2),cy=119;
  b.line(34,112,cx,cy,1,0x665048);
  b.rect(cx-2,cy-2,5,3,0x76ada9);
  b.rect(cx-1,cy-3,3,1,0xb0d4cc);
  b.rect(cx-3,cy,7,1,0xcd9c53);
  const sway=round(4*swing+sin(t*4.3)),tip=cx+sway;
  b.line(cx,cy,tip,cy+6,1,0x714931);
  b.line(tip,cy+6,tip+round(sway*.6),cy+11,2,0xcb664e);
  b.rect(cx-1+round(sin(t*3)),cy-2,1,1,0xffefbc);
}

// Clip all fabrics and passing silhouettes to the four panes, preserving the wooden mullions.
function windows(b,a,front,offsets) {
  for(const [i,{x,y}] of front.windows.entries()) {
    const amount=a.rooms[i];
    const phase=(a.t%43)-8-i*4;
    const silhouette=round(25*(phase/4))-3;
    for(const [dx,dy] of offsets) {
      if(amount>.004) {
        b.style({z:.419,occ:0,shade:'flat',emis:round(amount*92)});
        b.rect(x+dx,y+dy,7,6,dy===2?0xd59867:0xbe824f);
        b.rect(x+dx+(dx===2?0:5),y+dy,2,4,0xb57d54);
      }
      for(let r=dy;r<dy+6;r++) {
        if(a.walkBy&&phase>=0&&phase<4&&amount>.2) {
          const head=r>=5&&r<=9, radius=head?2:r>9?4:0;
          const l=Math.max(dx,silhouette-radius),right=Math.min(dx+7,silhouette+radius+1);
          b.style({z:.417,shade:'flat',occ:0,emis:8});
          if(radius&&right>l) b.rect(x+l,y+r,right-l,1,0x513842);
        }
        const side=dx===2?1:-1;
        const billow=(.6+abs(a.wind)*2)*sin(a.t*2.3+i+side-r*.32);
        const width=round(Math.min(7,1.7+abs(r-10)*.22+billow*r/16+(a.wet?1:0)+(a.late?3:0)));
        if(width<=0) continue;
        b.style({z:.415,shade:'flat',occ:0,emis:round(amount*41)});
        b.rect(x+dx+(side===1?0:7-width),y+r,width,1,0xe7d2ad);
        b.rect(x+(side===1?dx+width-1:dx+7-width),y+r,1,1,r===10?0xba6549:0xb59c85);
      }
    }
  }
}

export function cottageLife(renderer,a,w,porch,front,offsets) {
  smoke(renderer.fx,a,w);
  clothes(renderer.batch,a,a.laundry);
  windows(renderer.batch,a,front,offsets);
  breezes(renderer.batch,a,porch);
}

function tabby(b,a) {
  if(!a.cat) return;
  const t=a.t, stretch=t%29>23?sin((t%29-23)*PI/6):0;
  const x=122,y=143, lift=round(3*stretch);
  const orange=0xde873e, stripe=0x91452d, white=0xffe5b7;
  b.style({z:.389,shade:'flat',occ:0,emis:0});
  const tail=round(2*sin(t*2));
  b.line(x+6,y-4,x+10,y-1,2,orange);
  b.line(x+10,y-1,x+11+tail,y+5,2,orange);
  b.rect(x+10+tail,y+4,2,2,stripe);
  b.ellipse(x+2,y-3-lift,6,3,0,orange);
  b.rect(x-3,y-3,9,3,orange);
  for(const k of [0,3,6]) b.rect(x+k,y-5-lift,1,3,stripe);
  b.rect(x-5-round(stretch*3),y-1,6,1,white);
  const hx=x-4,hy=y-6+lift;
  b.rect(hx-3,hy-2,7,5,orange);
  for(const side of [-1,1]) {
    b.line(hx+3*side,hy-4,hx+2*side,hy-1,2,orange);
    b.rect(hx+2*side,hy,1,t%5<.26?1:2,0x473129);
  }
  b.rect(hx-1,hy+1,3,2,white);
  b.rect(hx,hy+1,1,1,0x693b30);
}

function butterfly(b,x,y,t,c) {
  const w=1+round(abs(sin(t*13))*2);
  b.style({z:.303,shade:'flat',occ:0,emis:12});
  for(const d of [-1,1]) {
    b.line(x,y,x+d*w,y-2,2,c);
    b.rect(x+d,y+1,1,1,0xe3934e);
  }
  b.rect(x,y-1,1,3,0x493b35);
}

function gardenBird(b,a,dog) {
  // Approach the ridge, pause on a fence post, then fly to the outer branch.
  const u=a.t%38;
  if(a.wet||a.dark||u>27) return;
  let x,y,flying=false;
  if(u<3) {
    x=40*u; y=34+39*u/3; flying=true;
  } else if(u<6) {x=120;y=73;}
  else if(u<9) {
    const v=(u-6)/3; x=120+89*v;y=73+73*v-19*sin(PI*v);flying=true;
  } else if(u<16) {
    x=209;y=146;
  } else if(u<19) {
    const v=(u-16)/3;x=209+62*v;y=146-34*v-13*sin(PI*v);flying=true;
  } else if(u<24) {x=271;y=112;}
  else {x=271+(u-24)*42;y=112-(u-24)*30;flying=true;}
  if(dog && !flying && abs(dog.x-x)<30 && u>=9 && u<16) {
    const flush=smooth(1-abs(dog.x-x)/30)*smooth((u-9)*3)*smooth((16-u)*3);
    y-=round(flush*32); x+=round(flush*14); flying=true;
  }
  x=round(x);y=round(y);
  const ink=0x393641;
  b.style({z:.386,shade:'flat',occ:0,emis:0});
  b.rect(x-1,y-2,1,2,ink);
  b.rect(x+1,y-2,1,2,ink);
  b.line(x-1,y-4,x-6,y-6,2,ink);
  b.ellipse(x,y-4,4,2,0,0xc47949);
  b.rect(x+1,y-7,4,4,ink);
  b.rect(x+3,y-6,1,1,0xffead4);
  b.rect(x+5,y-5,2,1,0xf2b253);
  b.line(x,y-4,x-3,y-5+(flying?round(5*sin(u*18)):0),2,0x526774);
}

function squirrel(b,a) {
  if(!a.squirrel) return;
  const u=a.t%35,autumn=a.season===2;
  const gather=autumn?clamp((u-8)/3)*clamp((17-u)/3):0;
  const climb=clamp((u-5)/3)*clamp((22-u)/4);
  const x=round(295-21*gather), y=round(133+37*climb+2*sin(u*13)*gather);
  const brown=0x944b2b, ginger=0xc46731;
  b.style({z:.392,shade:'flat',occ:0,emis:0});
  const curl=round(1.5*cos(u*4));
  b.line(x+1,y-3,x+6,y-7,3,brown);
  b.ellipse(x+6+curl,y-10,3,5,0,ginger);
  b.line(x+6+curl,y-14,x+3+curl,y-12,2,0xffb862);
  b.ellipse(x,y-4,3,5,0,brown);
  b.rect(x-3,y-6,2,5,0xf2c07e);
  b.rect(x-5,y-10,6,5,ginger);
  b.rect(x-2,y-12,2,3,brown);
  b.rect(x-4,y-9,1,1,0x271d21);
  b.rect(x-6,y-7,2,1,0x271d21);
  if(autumn&&u>12) {
    b.rect(x-6,y-4,3,3,0xf6b458);
    b.rect(x-6,y-5,3,1,0x643f2a);
  }
}

function animals(renderer,a,dog) {
  const b=renderer.batch,t=a.t;
  tabby(b,a);
  gardenBird(b,a,dog);
  squirrel(b,a);
  if(!a.butterflies) return;
  for(const [i,x,y,c] of [[0,42,175,0xffda78],[1,187,184,0xffb4b4],[2,257,176,0xe4eafa]]) {
    const phase=t*.74+i*3.2;
    const flight=smooth((wave(phase*.74)-.11)*1.85);
    let bx=x+sin(phase)*18*flight,by=y-flight*(17+10*cos(phase*2.3));
    const u=t%48;
    const chase=i===1&&dog? smooth((u-15)*1.5)*smooth((24-u)/3):0;
    if(chase) {
      bx+=(dog.x+21+5*sin(t*5)-bx)*chase;
      by+=(dog.y-25+5*cos(t*4)-by)*chase;
    }
    butterfly(b,round(bx),round(by),flight+chase<.02?1.1:t+i,c);
  }
}

function boat(fx,a,w) {
  const {t,dark}=a;
  if(w.rain>.65 || w.snow>.35) return;
  const phase=t%63;
  // The crossing includes an interval behind the headland and tree.
  const x=round(152+phase*5.9), y=121+round(sin(t*2)*(.6+w.speed));
  if(x>400) return;
  const shade=dark?0x292c46:0x70554c;
  fx.style({z:.769,air:true,blend:'alpha',lit:false,on:lake});
  for(let i=0;i<14;i++) {
    const d=(i*3+Math.floor(t*11))%41;
    fx.rect(x-d-4,y+2+i%3+round(d*.08),2+i%4,1,dark?0x86a6c9:0xeaf1e5,(1-d/41)*.68);
  }
  for(let j=0;j<13;j++) {
    const dx=round(sin(t*3+j*2.5)*(1+w.speed*3));
    fx.rect(x-6+dx,y+3+j,12-j,1,j<2?shade:dark?0xe8a850:0xffefc8,.42*(1-j/13));
  }
  // Only the far shore and lake are behind the hull.
  fx.style({z:.759,on:null});
  fx.rect(x-11,y-1,23,2,shade,.98);
  fx.rect(x-8,y+1,16,2,shade,.98);
  fx.rect(x-9,y-1,18,1,0xbc7658,.89);
  if(!dark) {
    fx.rect(x-1,y-18,1,17,shade,1);
    for(let j=0;j<14;j++) {
      const wide=1+round(j*.63+sin(j*.21)*1.5);
      fx.rect(x-1-wide,y-17+j,wide,1,j===10?0xc65c42:0xfff2d3,.97);
      if(j>3) fx.rect(x+1,y-17+j,round((j-2)*.66),1,0xf1cf9e,.94);
    }
    fx.line(x,y-18,x+(a.wind<0?4:-4),y-18+round(sin(t*6)),1,0xe57553,1);
  } else {
    fx.rect(x-6,y-6,9,5,shade,1);
    fx.rect(x-8,y-7,13,1,0x48383b,1);
    fx.rect(x-4,y-5,3,3,0xffcf76,1);
    fx.rect(x,y-5,2,3,0xffe19e,1);
    fx.line(x+6,y-2,x+6,y-10,1,shade,1);
    fx.rect(x+5,y-9,3,3,0xffdf88,1);
    fx.style({blend:'add'});
    fx.glow(x+6,y-8,9,0xffaa52,.66,2);
    fx.style({on:lake});
    for(let i=0;i<11;i++)
      fx.rect(x+3+round(2*sin(t*3+i*2)),y+4+i,5-i%3,1,0xffb05c,(.9-i*.066)*wave(t*4+i));
  }
  fx.style({blend:'alpha',on:null});
}

function lakeEvents(fx,a,w) {
  const t=a.t;
  if(a.dark||w.rain>.42||w.snow>.05) return;
  const fish=(t+5.6)%15;
  if(fish<2.3) {
    const x=235+round(Math.min(1,fish/.82)*13);
    if(fish<.82) {
      const y=131-round(10*sin(PI*fish/.82));
      fx.style({z:.755,lit:false,air:true});
      fx.ellipse(x,y,3,1,0x405266,.96);
      fx.line(x-2,y,x-5,y+round(2*cos(fish*PI/.82)),1,0x635659,.9);
      fx.rect(x,y-1,2,1,0xffdca4,1);
    }
    fx.style({z:.758,on:lake});
    for(const [at,location] of [[0,235],[.82,248],[1.04,248]]) {
      const u=(fish-at)/1.25;
      if(u<0||u>=1) continue;
      fx.ring(location,132,1+round(10*u),1,0xfff1ce,.9*(1-u),.36);
      if(u<.4) for(const d of [-1,1])
        fx.pixel(location+d*round(2+u*9),131-round(4*sin(u*8)),0xeafaff,1);
    }
    fx.style({on:null});
  }
  const u=t%32;
  if(u>20) return;
  const x=round(393-u*13.5);
  const land=smooth((u-9)/2)*smooth((16-u)/2);
  const y=round(114+13*land+sin(t*1.9)*(1-land)*3);
  fx.style({z:.752,lit:false,air:true});
  fx.ellipse(x,y,4,1,0xefece2,.95);
  fx.rect(x-4,y-2,2,2,0xfff7e3,1);
  fx.rect(x-6,y-1,2,1,0xd88a45,1);
  const wing=round((2+sin(t*9)*3)*(1-land));
  fx.line(x,y,x+4,y-wing,1,0x516270,.9);
  if(land>.01) {
    fx.style({on:lake});
    fx.line(x,y+2,x+12,y+4,1,0xffffff,land*.71);
    fx.line(x,y+2,x+9,y,1,0xffffff,land*.55);
    fx.style({on:null});
  }
}

export function shoreline(fx,a,w) {
  const {t,light,morning,late}=a;
  // Slow cloud shadows on the two ridgelines. Keep the lake and sky clear.
  if(!a.dark && w.cover<.9) {
    fx.style({z:.829,on:[.849,.92],lit:false,air:true,blend:'alpha'});
    fx.veilStyle({cell:[37,9],levels:4,grain:.6,edge:.56,core:.29,seed:91});
    fx.veilRect(-24,66,432,52,0x394b71,(.19+.15*w.cover)*(1-a.light),w.travel*.37+t*.35,0);
    fx.style({on:null});
  }
  if(morning>.01) {
    fx.style({z:.82,lit:false,air:true,blend:'alpha'});
    fx.veilStyle({cell:[51,8],grain:.82,levels:4,core:.12,seed:39});
    for(let i=0;i<3;i++)
      fx.veil(84+i*110+22*sin(t*.13+i),94+8*i,122,11+i*4,0xffe6cd,
        morning*(.51-i*.07),w.travel*.71+t*.6,0);
    fx.style({z:.719});
    fx.veil(181+17*sin(t*.22),112,122,6,0xe7ede8,morning*.24,w.travel*.9,0);
  }
  for(const [i,[x,y,width]] of cottages.entries()) {
    const dim=late?(i===3?.51:0):a.hour>=22&&i%2?0:1;
    const strength=dim*smooth((light-.12-i*.12)/.34);
    if(strength<.01) continue;
    fx.style({z:.679,lit:false,air:true,blend:'add'});
    for(const px of [x+3,x+width-5]) {
      fx.rect(px,y+4,2,3,0xffbc61,strength*.92);
      fx.glow(px,y+5,4,0xff9e42,strength*.4,1.8);
    }
  }
  fx.style({z:.77,on:null,blend:'alpha',lit:false,air:true});
  boat(fx,a,w);
  lakeEvents(fx,a,w);
  fx.style({air:false,on:null,blend:'alpha'});
}

export function createYardLife() {
  const dog=createLabrador();
  let previous, laundry, soon=false;
  return {
    reset(){previous=undefined;dog.reset();},
    forecast(weather){soon=rainAhead(weather);},
    feedTicks:dog.feedTicks,
    update(t,w,season,light,city,mode,hidden,feeding,pet) {
      const a=dailyState(t,w,season,light,city,mode,mode==='live'&&soon);
      a.rain=w.rain;
      a.snowpack=w.snowCover||0;
      a.damp=w.wetness||0;
      a.approaching=mode==='live'&&soon&&!a.wet;
      a.heat=mode==='live'&&!a.wet&&!a.dark?clamp(((city?.temperatureC||0)-30)/7):0;
      a.storm=mode==='live'&&city?.lightning?clamp(city.stormVisual||.65):0;
      if(a.approaching) {
        a.butterflies=false;
        if(t%48>24&&t%48<37) a.shelter=true;
      }
      const dt=t-previous;
      const target=a.drying?1:0;
      const rate=target?1.4:2.6;
      laundry=previous==null||dt<0?target:laundry+Math.sign(target-laundry)*Math.min(abs(target-laundry),rate*dt);
      previous=t;
      a.laundry=laundry;
      a.dog=hidden?null:dog.pose(t,a,feeding,pet);
      a.cat=!a.wet&&!a.dark&&t%53<39;
      a.squirrel=!a.dark&&!a.wet&&!a.winter&&t%35>5&&t%35<22;
      return a;
    },
    draw(renderer,a) {
      animals(renderer,a,a.dog);
      return a.dog?drawLabrador(renderer,a.dog,a.t):{x:0,y:0,w:0,h:0};
    },
  };
}
