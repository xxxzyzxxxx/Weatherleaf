
import {CLOOP, CT, createWarp} from './engine/pixelcore.js';

const WIDTH=384;
const HEIGHT=216;
const grass=[
  [16,176,7],[31,191,9],[43,178,8],[52,190,9],[62,197,6],[77,194,10],[92,188,7],
  [117,199,9],[135,186,8],[150,192,7],[164,198,10],[189,191,8],[197,199,10],[221,194,9],
  [242,188,7],[256,200,10],[268,191,8],[306,198,8],[329,196,9],[352,183,11],[368,199,10],
  [159,157,6],[196,159,6],[244,160,6],[373,161,6],
];
// x, y, half-width, depth, minimum saturation. The lower hollows fill first.
const puddles=[
  [49,181,11,2,.47], [77,187,12,2,.27], [96,181,16,4,.05],
  [117,183,16,5,.13], [132,186,9,2,.31], [155,181,10,2,.09],
  [173,177,8,2,.44], [193,188,12,3,.34], [216,186,19,5,.04],
  [231,183,10,2,.32], [260,187,15,4,.13], [278,185,9,2,.37],
  [297,182,6,2,.22], [115,193,9,1,.56], [251,194,10,2,.59],
];
const pathBand=[.52,.554];

const TAU=2*Math.PI;
const clamp=(n)=>Math.max(0,Math.min(n,1));
const wrap=(n,period)=>((n%period)+period)%period;
const smooth=(n)=>{const x=clamp(n);return x*x*(3-2*x);};
function scatter(i,salt) {
  let n=Math.imul(i+salt,0x45d9f3b);
  n=Math.imul(n^(n>>>16),0x45d9f3b);
  return ((n^(n>>>16))>>>0)/4294967296;
}
function drops(count,salt,fall,length) {
  return Array.from({length:count},(_,i)=>({
    x:scatter(i,salt),phase:scatter(i,salt+197),speed:fall+scatter(i,salt+436)*31,
    length:length+Math.floor(scatter(i,salt+817)*4),opacity:.62+scatter(i,salt+1309)*.38,
  }));
}
// Independent terminal velocities (art pixels/s) and landing planes.
function rainField(count,salt,fall,spread,length,ground,range) {
  return drops(count,salt,fall,length).map((d,i)=>({
    ...d,speed:fall+scatter(i,salt+436)*spread,
    ground:ground+Math.floor(scatter(i,salt+923)*range),
    lean:.9+scatter(i,salt+40)*.2,
  }));
}
const distantDrops=rainField(230,29,164,72,3,151,13);
const gardenDrops=rainField(265,71,296,106,6,162,33);
const foregroundDrops=rainField(67,352,450,148,10,186,20);
const flakes=drops(115,227,11,1);

function gustAt(seconds,x) {
  const wave=(1+Math.sin(TAU*(seconds/4.8-x/278)))/2;
  const ripple=(1+Math.sin(TAU*(seconds/1.63-x/137)+.6))/2;
  return .18+.69*wave**2+.13*ripple;
}
function cloudSpeed(wind,direction) { return (1.3+wind*5.9)*direction; }

function drawPuddles(fx,time,wetness,rain,skyTint,porch,post) {
  const step=Math.floor(time*6);
  fx.style({z:.515,on:pathBand,lit:false,blend:'alpha'});
  fx.mirrorStyle({row:1,jitter:1+rain*2,stretch:1.95,src:[.32,.51],gap:.18,fade:.32,smear:2,seed:31});
  for(let i=0;i<puddles.length;i++) {
    const [x,y,rx,ry,threshold]=puddles[i];
    const fill=clamp((wetness-threshold)/(1-threshold));
    if(fill<.03) continue;
    const width=Math.round(rx*(.34+.66*Math.sqrt(fill)));
    const depth=Math.max(1,Math.round(ry*(.45+.55*fill)));
    const sheen=Math.sqrt(fill);
    // Stagger the two lobes to follow the irregular spaces between the stones.
    const side=i%2 ? 1 : -1;
    fx.ellipse(x,y+1,width+1,depth,0x263d42,sheen*.78);
    fx.ellipse(x,y,width,depth,0x658696,sheen*.84);
    fx.ellipse(x+side*Math.round(width*.65),y-1,Math.ceil(width*.63),Math.max(1,depth-1),
      skyTint,sheen*.60);
    if(depth>=2) {
      fx.mirror(x-width+3,y-depth+1,width*2-6,depth*2-1,166,0xb7ccda,sheen*.38,step);
    }
    const glint=Math.round(Math.sin(time*1.68+i*1.8)*2);
    fx.rect(x-Math.floor(width*.65)+glint,y-depth+1,Math.ceil(width*.76),1,skyTint,sheen*.88);
    fx.rect(x+glint,y+depth-1,Math.ceil(width*.58),1,skyTint,sheen*.44);

    if(rain<.025) continue;
    const cycle=time*(1.42+scatter(i,31)*.88)+scatter(i,86);
    const age=wrap(cycle,1);
    const impact=x+Math.round((scatter(i,Math.floor(cycle)+47)-.5)*width);
    const strength=sheen*rain*(1-age);
    if(age<.19) {
      fx.pixel(impact-1,y-2,0xc3d9db,strength);
      fx.pixel(impact+2,y-1,0xc3d9db,strength);
    }
    fx.ring(impact,y,1+Math.floor(age*Math.min(width*.62,7)),1,0xd3e3de,strength*.93,.36);
  }
  fx.style({blend:'add'});
  fx.streakStyle({gap:.39,jitter:2,taper:.42,row:1,dir:'down'});
  fx.streak(95,178,6,4,0xe4a265,porch*wetness*.87,39,step);
  fx.streak(219,182,7,5,0xebb071,post*wetness*.96,83,step);
  fx.style({on:null,blend:'alpha'});
}

function drawRainLayer(fx,particles,amount,time,drift,slope,depth,alpha,color,coversHouse) {
  const count=particles.length*amount;
  fx.style({z:depth,blend:'alpha',lit:false,air:true});
  for(let i=0;i<Math.ceil(count);i++) {
    const d=particles[i],span=d.ground+22;
    const height=d.phase*span+time*d.speed;
    const pass=Math.floor(height/span),y=height-pass*span-22;
    const vx=d.speed*d.lean;
    // Shift the next origin only while this particle is outside the picture.
    const x=wrap(d.x*420+pass*157+drift*vx,420)-18;
    const strength=d.opacity*clamp(count-i);
    const length=d.length+Math.round(amount*2);
    const dx=Math.round(length*slope*d.lean);
    const px=Math.round(x),py=Math.round(y);
    fx.line(px-dx,py-length,px,py,1,color,alpha*strength);
    if(depth>.4 || i%3===0) continue;
    // Trace the preceding impact back to its ground position. The splash stays
    // there while the following drop is already falling on a different path.
    const age=(y+22)/d.speed;
    if(age>=.112) continue;
    const hit=Math.round(wrap(x+18-157-age*slope*vx,420))-18;
    if(coversHouse(hit,d.ground)) continue;
    const u=age/.112,h=Math.round(3*4*u*(1-u)),w=1+Math.floor(4*u);
    for(const side of [-1,1])
      fx.line(hit+side*(w-1),d.ground-h+1,hit+side*w,d.ground-h,1,0xd2e3ee,strength*(1-u)*.72);
  }
}

// Small, backlit drops enter the light cone just below each working lamp.
function litRain(fx,x,y,r,power,rain,time,drift,slope) {
  if(power<.03) return;
  fx.style({z:.348,air:true,lit:false,blend:'add'});
  fx.glow(x,y+8,r,0xffd49a,power*rain*.16,2);
  const n=rain*66;
  for(let i=0;i<Math.ceil(n);i++) {
    const d=gardenDrops[(i+x)%gardenDrops.length],v=d.speed*.8;
    const dy=wrap(d.phase*44+time*v,44)-5;
    const dx=wrap(d.x*64+drift*v,64)-32;
    const k=clamp(1-(dx/(r*.63+dy*.36))**2-((dy-11)/r)**2);
    if(k<=0) continue;
    const len=d.length-1;
    const xx=x+Math.round(dx),yy=y+Math.round(dy);
    fx.line(xx-Math.round(slope*len),yy-len,xx,yy,1,0xffe9c9,
      power*k*d.opacity*.54*clamp(n-i));
  }
  fx.style({blend:'alpha'});
}

export function createWeatherMotion(layers) {
  let time=0, speed=.12, last=0, travel=0;
  let drift=0, slope=0;
  let rain=0, wetness=0, cover=.2, direction=1, snow=0, fog=0, snowCover=0;
  const context={v:new Float64Array(CLOOP+1)};
  let warp;
  const field={
    at(x,y,out) {
      out[0]=direction*speed*(.5+gustAt(time-.16,x*Math.sign(direction))*8.8);
      out[1]=0;
      return out;
    },
  };
  function setTree(nextLayers) {
    warp=createWarp({
      layer:nextLayers.find(layer=>layer.name==='tree'),x:247,y:81,w:103,h:94,axis:'rows',pin:'bottom',field,
      amp:9,bend:1.36,hz:12,heal:false,
    });
  }
  setTree(layers);

  function derive(at,air) {
    time=at;
    [speed,cover]=air;
    direction=air[3];
    slope=direction*speed*(.45+.25*gustAt(at,205)); snow=air[4]; fog=air[5];
    const ramp=(1+Math.sin(TAU*(at/14-.22)))/2;
    rain=air[2]*(air[7] ? 1 : .23+.77*smooth(ramp));
  }

  return {
    setTree,
    reset(at,air) {
      derive(at,air);
      wetness=Math.max(rain,air[9]);
      snowCover=air[8]*.4;
      last=at;
      drift=at*slope;
      travel=at*cloudSpeed(speed,direction);
      warp.reset();
    },
    update(renderer,at,air) {
      derive(at,air);
      const dt=Math.max(0,at-last);
      drift+=dt*slope;
      travel+=dt*cloudSpeed(speed,direction);
      const target=Math.max(rain,air[9]);
      const rate=target>wetness ? 1.28 : .009+speed*.012+(1-cover)*.015;
      const pack=air[8];
      const melt=pack<snowCover;
      const change=(pack-snowCover)*-Math.expm1(-dt*(melt?.008+.05*rain:.035));
      snowCover+=change;
      if(melt) wetness=Math.min(1,wetness-change*.75);
      wetness+=(target-wetness)*-Math.expm1(-dt*rate);
      last=at;
      context.v[CT]=time;
      // The trunk stays planted as the weighted canopy sags.
      warp.stretchTo(1-(2*rain+4*snowCover)/94);
      warp.update(0,context);
      warp.sync(renderer);
    },
    get travel(){return travel;},
    get speed(){return speed;},
    get cover(){return cover;},
    get rain(){return rain;},
    get wetness(){return wetness;},
    get snowCover(){return snowCover;},
    get direction(){return direction;}, get snow(){return snow;}, get fog(){return fog;},
    drawGrass(renderer,stage) {
      const {batch}=renderer;
      const step=Math.floor(time*12)/12;
      batch.style({z:.419,shade:'flat',occ:0,emis:0});
      for(let i=0;i<grass.length;i++) {
        const [x,y,base]=grass[i];
        const h=Math.max(5,Math.round(base*stage.height));
        const localWind=gustAt(step,x*Math.sign(direction));
        const bend=Math.round(direction*(.1+localWind*.9)*speed*(h*.53));
        const drop=Math.round(Math.abs(bend)*.27), top=y-h+drop;
        const left=stage.grass[2], tip=stage.grass[i%3===0?6:5];
        batch.line(x,y,x-2+Math.floor(bend*.45),y-4,1,left);
        batch.line(x-2+Math.floor(bend*.45),y-4,x-4+bend,top+2,1,left);
        batch.line(x,y,x+Math.round(bend*.37),y-4,1,stage.grass[4]);
        batch.line(x+Math.round(bend*.37),y-4,x+bend,top,1,tip);
        batch.line(x+1,y,x+3+Math.round(bend*.76),top+4,1,stage.grass[5]);
        if(i%4===0 && h>=8) batch.rect(x+bend,top,2,1,0xb4ad62);
      }
    },
    drawSeeds(renderer,sunset) {
      const drift=speed*(1-Math.max(wetness,snow))*(1-cover*.54)*(1-sunset);
      if(drift<.17) return;
      const {fx}=renderer;
      fx.style({z:.412,blend:'alpha',lit:true,air:true});
      for(let i=0;i<13;i++) {
        const age=wrap(time*(.18+scatter(i,131)*.18)+i*.382,1);
        const lane=wrap(i*47+travel*1.5+direction*(age*speed*26),282);
        const x=38+Math.round(lane);
        const y=192-Math.round(age*(8+i%7)+Math.sin(time*2.1+i)*2);
        fx.pixel(x,y,0xd4c590,drift*.86*Math.sin(age*Math.PI)**2);
      }
      fx.style({air:false});
    },
    drawWetGround(renderer,skyTint,porch,post) {
      if(wetness<.025) return;
      const {fx}=renderer;
      fx.style({z:.515,on:[.523,.532],blend:'alpha',lit:true});
      fx.rect(74,167,242,24,0x405561,.57*wetness);
      for(let i=0;i<11;i++) {
        const x=82+i*22+(i*9)%5, y=173+i%4*2;
        fx.rect(x,y,9+i%4,1,skyTint,wetness*(.38+.12*Math.sin(time*1.9+i)));
      }
      drawPuddles(fx,time,wetness,rain,skyTint,porch,post);

      const dripLevel=Math.max(rain,wetness**2*.52);
      fx.style({z:.355,air:true});
      for(const x of [22,152]) {
        const phase=wrap(time*2.2+x*.19,1);
        if(phase<.8) {
          const y=114+Math.round(60*phase**2);
          const drift=Math.round(phase*direction*speed*3);
          fx.line(x+drift,y,x+drift+1,y+3,1,0xb6c1be,.94*dripLevel);
        } else {
          fx.ring(x,153,1+Math.floor((phase-.8)*16),1,skyTint,dripLevel*(1-phase)*2,.34);
        }
      }
      fx.style({air:false});
    },
    drawRain(renderer,coversHouse,life) {
      if(rain<.018) return;
      const {fx}=renderer;
      const step=time;
      // A broad moving curtain behind the yard, then two faster planes in front.
      fx.style({z:.615,blend:'alpha',lit:false,air:true});
      fx.veilStyle({levels:3,cell:[16,72],turn:Math.atan(slope),grain:.86,edge:.9,
        dither:.16,core:.05,seed:43});
      fx.veilRect(-40,8,WIDTH+80,169,0x9aafb9,rain*rain*.25,drift*85,step*85);
      drawRainLayer(fx,distantDrops,rain,time,drift,slope,.602,.12+rain*.10,0xb7cbd4,coversHouse);
      drawRainLayer(fx,gardenDrops,rain,time,drift,slope,.386,.20+rain*.19,0xb5cbd4,coversHouse);
      drawRainLayer(fx,foregroundDrops,rain*rain,time,drift,slope,.351,.29+rain*.2,0xc2dae0,coversHouse);
      litRain(fx,220,142,23,life.post,rain,time,drift,slope);
      litRain(fx,life.lampX,life.lampY,17,life.porch,rain,time,drift,slope);
      fx.style({air:false});
    },
    drawSnow(renderer,coversHouse) {
      if(snow<.015&&snowCover<.02) return;
      const {fx}=renderer;
      const step=Math.floor(time*20)/20;
      fx.style({z:.423,blend:'alpha',lit:false});
      for(const [x,y,w] of [[42,74,88],[25,109,124],[41,145,21],[112,145,21],[155,156,16],[320,165,24]]) {
        fx.rect(x,y,w,1,0xe2e5e6,snowCover*.79);
        if(snowCover>.5) fx.rect(x+4,y+1,w*.72,1,0xc7d3d7,snowCover*.57);
      }
      const count=flakes.length*snow;
      for(let i=0;i<Math.ceil(count);i++) {
        const f=flakes[i];
        const y=Math.floor(wrap(f.phase*(HEIGHT+16)+step*f.speed*.52,HEIGHT+16))-8;
        const x=Math.floor(wrap(f.x*(WIDTH+16)+travel*.92+Math.sin(step*1.6+i)*2,WIDTH+16))-8;
        const near=i%3!==0;
        if(near && coversHouse(x,y) && y>108) continue;
        fx.style({z:near?.34:.758,blend:'alpha',lit:false});
        fx.rect(x,y,near && i%5===0?2:1,1,0xdbebef,f.opacity*clamp(count-i)*.84);
      }
    },
  };
}
