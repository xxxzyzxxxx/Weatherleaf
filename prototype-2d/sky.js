// Celestial layers for the 384 × 216 panorama. All motion follows the render clock.
const {sin,cos,round,PI,sqrt}=Math;
const clamp=x=>Math.min(1,Math.max(0,x));
const wave=x=>.5+.5*sin(x);
const wrap=(x,n)=>((x%n)+n)%n;
function tint(a,b,u) {
  const channel=s=>round(((a>>s)&255)*(1-u)+((b>>s)&255)*u);
  return channel(16)*65536+channel(8)*256+channel(0);
}
const stars=Array.from({length:102},(_,i)=>[
  (i*163+31)%389, 3+((i*i*39+i*21+13)%89), i*4.23,
]);
const clearAir=w=>1-.78*clamp((w.cover-.32)/.68)**1.6-.18*Math.max(w.rain,w.snow);

function constellations(fx,t,strength,galaxy) {
  if(strength<.04) return;
  fx.style({z:.984,blend:'add',air:true,lit:false});
  for(let i=0;galaxy<1 && i<stars.length;i++) {
    const [x,y,phase]=stars[i];
    const pulse=wave(t*(1+i%5*.4)+phase);
    const light=strength*(1-galaxy)*(.16+.68*pulse**3)*(1-y*.005);
    fx.pixel(x,y,i%3?0xe3f5ff:0xffe7ae,light);
    if(i%9===0) {
      const reach=1+round(pulse**3*1.6);
      fx.rect(x-1,y,3,1,0xc1f2ff,light*.58);
      fx.rect(x,y-reach,1,2*reach+1,0xffefd3,light*.67);
    }
  }
  // Keep the tail moving after the head has passed, with a shorter second trail.
  for(let i=0;i<2;i++) {
    const clock=t+2.7-i*.48, pass=Math.floor(clock/12);
    if(pass%2===0 && galaxy===1) continue;
    const u=wrap(clock,12)/(i?1.04:1.46);
    if(u>=1) continue;
    const x0=332-(pass*89)%148-i*39, y0=6+(pass*29)%18+i*9;
    const span=i?86:151, fade=pass%2===0?1-galaxy:1-galaxy*.46;
    const alpha=strength*fade*Math.min(1,u*6,(1-u)*5)*(i?.7:1);
    const x=round(x0-u*span), y=round(y0+u*span*.38);
    for(let j=0;j<10;j++) {
      const d=j*(i?3:5), next=d+(i?3:5);
      fx.line(x+d,y-round(d*.38),x+next,y-round(next*.38),1,j<3?0xffefcb:0x88dfff,alpha*(1-j/10)**2);
    }
    fx.glow(x,y,5,0xc5faff,alpha*.65,2);
    fx.rect(x-1,y,3,1,0xfff6dc,alpha);
    fx.rect(x,y-1,1,3,0xfff6dc,alpha);
  }
}

function curtain(x,t,wind) {
  const a=x*.023-t*.32-wind*.016;
  return 45+18*sin(a)+7*sin(a*2.3+t*.67)+4*sin(x*.067+t*.48);
}

function ribbons(fx,t,w,night,dusk,clear) {
  const drift=w.travel;
  fx.style({z:.98,blend:'add',lit:false,air:true});
  const light=(.25+.68*night+.2*dusk)*clear;
  if(light<.017) return;
  const mint=tint(tint(0x9ff4ff,0xffbb78,dusk),0x29ffb9,night);
  const rose=tint(0xffadd6,0xab68ff,night);
  for(let x=0;x<384;x+=2) {
    const y=round(curtain(x,t,drift));
    const fold=wave(x*.091-t*.93-drift*.018);
    const filaments=wave(x*.48-t*1.8+fold*3)**3;
    const brightness=light*(.27+.73*wave(x*.035+t*.44))*(.62+.38*fold);
    const height=round(5+night*(15+10*filaments)+fold*10);
    const feather=round(height*.62);
    fx.rect(x,y-height,2,height,rose,brightness*(.1+.14*filaments));
    fx.rect(x,y-feather,2,feather,mint,brightness*(.23+.21*filaments));
    fx.rect(x,y-round(feather*.55),2,round(feather*.55),mint,brightness*.33);
    fx.rect(x,y-3,2,3,mint,brightness*.46);
    fx.rect(x,y,2,1,0xffefda,brightness*.42);
    const second=round(45+16*sin(x*.022+t*.23-drift*.015)+6*sin(x*.046+t*.52));
    fx.rect(x,second-11,2,12,rose,brightness*.13);
    fx.rect(x,second-5,2,6,rose,brightness*.26);
    fx.rect(x,second,2,2,rose,brightness*.43);
  }
}

function planet(fx,t,x,y,alpha,night,dusk) {
  if(alpha<.035) return;
  const ice=tint(0xedfafc,0x94caff,night);
  const gold=tint(0xffeac7,0xffcc8d,dusk);
  const shadeLight=tint(0xada8cb,0x7965ab,night), shadeDark=tint(0x8a91b9,0x504274,night);
  const slope=-.30+.045*sin(t*.21);
  const ring=side=>{
    for(let dx=-48;dx<=48;dx++) {
      const arc=sqrt(1-(dx/48)**2);
      const py=y+round(slope*dx+side*arc*8);
      const glint=.66+.32*wave(t*1.2+dx*.082);
      fx.rect(x+dx,py,1,dx%47===0?3:2,gold,alpha*glint);
      if(Math.abs(dx)<43) {
        const inner=y+round(slope*dx+side*sqrt(1-(dx/43)**2)*6);
        fx.pixel(x+dx,inner,ice,alpha*.61);
      }
    }
  };
  fx.style({z:.97,blend:'alpha',air:true,lit:false});
  fx.glow(x,y,45,ice,alpha*.18,1.5);
  ring(-1);
  const radius=23;
  for(let dy=-radius;dy<=radius;dy++) {
    const half=round(sqrt(radius**2-dy**2)), row=y+dy;
    const band=sin(dy*.7+t*.11)+.5*cos(dy*1.7);
    const shade=band>.28?shadeLight:shadeDark;
    const width=2*half+1;
    fx.rect(x-half,row,width,1,shade,alpha);
    if(dy<15) fx.pixel(x+half,row,ice,alpha*.52);
    const lit=round(width*(.4-dy*.014+.035*band));
    fx.rect(x-half,row,lit,1,band>.72?gold:ice,alpha*.78);
    fx.rect(x-half,row,Math.min(width,1+round(3*wave(dy*.12-2))),1,0xfff2db,alpha);
    if(dy%4===0 && half>=9) {
      const left=round((half-6)*sin(t*.23+dy*9));
      fx.rect(x+left-4,row,9,1,ice,alpha*.37);
    }
  }
  ring(1);
  const angle=t*.34+.29;
  const offset=round(57*cos(angle));
  const oy=round(offset*slope+14*sin(angle));
  if(sin(angle)>0 || Math.abs(offset)>25) {
    fx.circle(x+offset,y+oy,2,gold,alpha);
    fx.pixel(x+offset-1,y+oy-1,0xffffff,alpha);
  }
}

// In season order, each band has its own sweep, width, dust lane and reflected tint.
// Coordinates are fixed to the sky. Moving the whole field by one pixel causes a visible flash.
const moonX=t=>round(303+13*sin(t*.022));
const skies=[
  {start:-12,end:300,spine:x=>80-.31*x+9*sin(x*.027),width:1.02,
    mist:0x8663a6,core:0xf2a2c0,dust:.16,stars:128,shore:183},
  {start:91,end:260,spine:x=>174-.82*x+5*sin(x*.043),width:1.32,
    mist:0x375fa5,core:0x70dacd,dust:.53,stars:202,shore:212},
  {start:-12,end:306,spine:x=>18+.00235*(x-131)**2,width:.92,
    mist:0x785884,core:0xe5ac81,dust:.26,stars:116,shore:225},
  {start:30,end:308,spine:x=>-28+.416*x+4*sin(x*.033),width:.71,
    mist:0x466aaf,core:0xbcdeff,dust:.30,stars:159,shore:241},
];

function makeStarMap(s,index) {
  let seed=31805+index*4319;
  const unit=()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296;
  const occupied=new Set(), points=[];
  for(let i=0;i<171+s.stars*2;i++) {
    const field=i<171;
    const fringe=i>=171+s.stars;
    const x=round(field?unit()*383:s.start+unit()*(s.end-s.start));
    const y=round(field?unit()*95:s.spine(x)+(unit()+unit()-1)*(fringe?54:29)*s.width);
    if(x<0||x>383||y<2||y>96||occupied.has(y*384+x)) continue;
    occupied.add(y*384+x);
    const bright=field && i%15===0;
    const color=bright?0xe5e7f5:i%3===0?s.core:0xbcd6ff;
    const power=bright?.52:(fringe?.105:field?.08:.066)+unit()**3*.24;
    points.push({x,y,color,power,bright,phase:unit()*PI*2,
      frequency:bright||i%6===0 ? .34+unit()*.27 : 0});
  }
  return points;
}
const starMaps=skies.map(makeStarMap);

// Keep stars anchored. Only the diffuse medium moves around them.
function stream(s,x,phase) {
  return s.spine(x)+7*sin(x*.023-phase)+3.2*sin(x*.047+phase*1.52);
}

// Stagger the outflows so that no two knots shed the same puff at the same time.
// At the end of a cycle the wisp is transparent before it re-enters the core.
function disperse(fx,s,index,t,phase,opacity) {
  fx.veilStyle({levels:7,cell:[12,8],core:0,edge:.82,grain:.87,dither:.04,seed:108+index});
  for(let i=0;i<72;i++) {
    const u=wrap(i*.61803399+.13*index,1);
    const x=s.start+u*(s.end-s.start);
    const age=wrap(t/(17+7*wave(i*31))+i*.73205+index*.23,1);
    const side=i%2?1:-1;
    const strength=sin(PI*age)**2*(1-age)*clamp(7*u*(1-u));
    const drift=age*(43+43*wave(i*11.4));
    const cx=x+drift*cos(i*17.37)+8*sin(phase*.63+i);
    const cy=stream(s,x,phase)+side*(9+drift*.82)+7*sin(i*4+phase*.9);
    const size=10+age*32;
    const color=i%4?s.mist:s.core;
    fx.glow(cx,cy,size*1.78,color,opacity*.046*strength,2.6);
    fx.veil(cx,cy,size,size*(.48+.54*wave(i*1.46)),color,
      opacity*.083*strength,0,i*19);
  }
}

function milkyWay(fx,t,opacity,index) {
  if(opacity<.012) return;
  const s=skies[index];
  const phase=t*.32+index*1.4;
  const spread=1.1+s.width;
  fx.style({z:.988,air:true,lit:false,blend:'add'});
  disperse(fx,s,index,t,phase,opacity);
  fx.veilStyle({levels:7,cell:[16,10],edge:.8,core:0,grain:.83,dither:.035,seed:43+index});
  for(let x=s.start-12,i=0;x<s.end+12;x+=12,i++) {
    const y=stream(s,x,phase), k=wave(i*1.27+index);
    const tail=clamp(Math.min(x-s.start+24,s.end+24-x)/68);
    const swell=wave(x*.036-phase*1.2);
    const half=spread*(19+4*k+5*swell);
    const knot=wave(i*.97+index*2+sin(i*.43)-phase*.36);
    const density=opacity*tail*(.29+.71*knot);
    // Gentle falloff extends past the last structured clouds.
    fx.glow(x,y+12*sin(i*2.41),half*1.91,s.mist,density*.092,2.4);
    fx.veil(x,y,40,half,s.mist,density*(.043+.07*k),0,i*23);
    const offset=sin(i*8.73+phase*.65)*half*.56;
    fx.glow(x,y+offset,half*1.13,s.core,density*.043,2.35);
    fx.veil(x+8*cos(i*4),y+offset,28,half*.69,s.core,density*.053,0,i*5);
  }
  fx.veilStyle({levels:6,cell:[7,4],grain:.88,edge:.68,core:0,seed:72+index});
  for(let x=s.start,i=0;x<s.end;x+=6,i++) {
    const k=wave(i*.77+index)*wave(i*2.32-phase*.77);
    const y=stream(s,x,phase)+spread*(sin(i*1.3)*6+sin(i*2.45+phase*.9)*5);
    const tail=clamp(Math.min(x-s.start,s.end-x)/40);
    const cluster=tail*opacity*(.24+.76*wave(i*.54+sin(i*1.87)+phase*.27));
    fx.veil(x,y,16,spread*(5+i%4),s.core,cluster*(.03+.115*k),0,i*9);
    fx.veil(x,stream(s,x,phase)-9*sin(i*.61+phase),11,6+i%5,
      0xb3c1ff,cluster*(.024+.105*wave(i*2.73)),0,i*17);
  }
  fx.style({blend:'alpha'});
  for(let x=s.start+13,i=0;x<s.end-12;x+=6,i++) {
    const y=stream(s,x,phase)+4*sin(i*.49-phase*1.65)+2*sin(i*1.78+phase);
    fx.veil(x,y,16,spread*(3+i%3),0x131c3f,opacity*s.dust*(.14+.62*wave(i*.77)),0,i*12);
    if(i%3===1) {
      const dir=sin(i*4.62+phase*.32);
      fx.veil(x+11*dir,y+17*dir,21,12,0x141d3e,opacity*.23*wave(i*3.23),0,i*7);
    }
  }
  fx.style({blend:'add'});
  for(const {x,y,color,power,bright,phase,frequency} of starMaps[index]) {
    const a=opacity*power*(frequency ? .91+.09*sin(t*frequency+phase) : 1);
    if(bright) {
      fx.glow(x,y,4,color,a*.14,2);
      fx.star(x,y,1,color,a*.37);
    }
    fx.pixel(x,y,color,a);
  }
}

function moon(fx,t,opacity) {
  if(opacity<.02) return;
  // Offset the occulting disc upward to leave two tapered horns.
  const cx=moonX(t), cy=round(33+4*cos(t*.027));
  fx.style({z:.968,blend:'add'});
  fx.glow(cx,cy,25,0xaacaff,opacity*.13,1.8);
  fx.style({blend:'alpha'});
  for(let dy=-13;dy<=13;dy++) {
    const half=round(sqrt(169-dy*dy));
    const edge=5-round(sqrt(Math.max(0,196-(dy+4)**2)));
    const width=dy>10?half*2+1:Math.min(half*2+1,edge+half);
    fx.rect(cx-half,cy+dy,half*2+1,1,0x202b53,opacity*.94);
    if(width>0) {
      fx.rect(cx-half,cy+dy,width,1,0xffefd0,opacity);
      if(width>2) fx.pixel(cx-half+width-1,cy+dy,0xffd49b,opacity*.86);
    }
  }
}

export function heavens(fx,t,w,night,dusk,galaxy=0,skyIndex=0,event=null) {
  const clear=clearAir(w);
  const x=round(279+13*sin(t*.081)), y=round(41+5*cos(t*.14));
  fx.style({z:.99,blend:'alpha',lit:false,air:true});
  // Haze above the horizon and the moving high cirrus remain visible in heavy weather.
  const haze=tint(0xffdab6,0x8d74c4,night);
  for(let y=58;y<112;y+=3) fx.rect(0,y,384,3,haze,(.32+.28*dusk)*clear*((y-58)/54)**2);
  fx.veilStyle({levels:4,cell:[47,9],grain:.66,edge:.58,dither:.07,core:.17,seed:75});
  fx.plume(-16,9,400,53,14,32,tint(0xffdbca,0x655baf,night),.12+.12*clear,
    -34+8*sin(t*.31),.22,w.travel*.69,t*.82);
  const visible=clear*(1-.83*w.fog);
  milkyWay(fx,t,visible*galaxy,skyIndex);
  const focus=event?.alpha??0;
  const planetFade=1-focus*(['rainbow','moon','whale'].includes(event?.id)?1:.54);
  constellations(fx,t,visible*(night+dusk*.77+.08)*(1-focus),galaxy);
  ribbons(fx,t,w,night,dusk,clear*(1-galaxy)*(1-focus*.87));
  planet(fx,t,x,y,clear*(1-galaxy)*(.48+.5*night+.33*dusk)*planetFade,night,dusk);
  moon(fx,t,visible*galaxy*(event?.id==='moon'?1-focus:1));
  fx.style({air:false,blend:'alpha'});
}

export function lakeLights(fx,t,w,night,dusk,galaxy=0,skyIndex=0) {
  const power=clearAir(w)*(.13+.61*night+.22*dusk);
  if(power<.04) return;
  fx.style({blend:'add'});
  const s=skies[skyIndex], phaseSky=t*.32+skyIndex*1.4;
  const shore=s.shore+(stream(s,s.shore,phaseSky)-s.spine(s.shore))*.7;
  if(galaxy>.03) for(let i=0;i<38;i++) {
    const d=i*17%39, gold=i%2===0;
    const shift=sin(i*4.3+t*1.8)*(1+w.speed*3)+sin(i*1.37)*(5+d*.37);
    const x=round((gold?moonX(t)-3:shore)+shift*(gold?1:1.9));
    fx.rect(x,108+d,2+i%6,1,gold?0xffdda1:skies[skyIndex].core,
      power*galaxy*(1-d/48)*(.26+.38*wave(i+t*1.3)));
  }
  const green=tint(0x75f8de,0xffca88,dusk), violet=tint(0x968bff,0xffca88,dusk);
  for(let i=0;i<54;i++) {
    const x=162+(i*61)%218, d=(i*17)%36;
    const phase=t*(1.6+w.speed)+i*4.73;
    const offset=round(sin(phase)*(2+w.speed*4));
    const strength=wave(x*.035+t*.44)*wave(phase)*(1-d/49);
    const color=curtain(x,t,w.travel)>39?green:violet;
    fx.rect(x+offset,109+d,3+i%8,1,color,power*strength*(1-galaxy*.8));
  }
  fx.style({blend:'alpha'});
}
