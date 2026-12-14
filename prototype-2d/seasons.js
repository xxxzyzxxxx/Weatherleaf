import {OCC_CAST, shapeEllipse, formRound, rampFrom} from './engine/pixelcore.js';
import {detail, surface, treeTrunk, crownMasses} from './courtyard.js';

const bud=[0x425230,0x95ab4a,0xd9da78], blush=[0x803e4e,0xe08991,0xffdfce];
const fresh=[0x305430,0x81ab43,0xc4d763], jade=[0x22412c,0x498338,0x9ebd50];
const pine=[0x18382c,0x326539,0x739342], olive=[0x363c22,0x687c30,0xb6ac48];
const honey=[0x7a4325,0xdf8b2e,0xffd558], rust=[0x5c2c27,0xbd4722,0xf58a34];
const dry=[0x55332d,0x965336,0xcc874a];
function stage(name,leaf,accent,size,ground,height,extras={}) {
  return {name,leaf:rampFrom(leaf,7),accent:rampFrom(accent,7),size,
    grass:rampFrom(ground,7),height,...extras};
}
// March through February in the northern hemisphere. Shares the same branch skeleton all year.
export const seasons=[
  stage('初春',bud,fresh,.43,[0x545735,0x8c9954,0xc5bc6e],.68,{buds:0xffd6b3,flowers:9}),
  stage('仲春',blush,blush,.88,[0x44582f,0x849e49,0xc3c966],.88,{flowers:22,petals:true,fall:13}),
  stage('暮春',fresh,blush,.94,[0x3e6034,0x76a140,0xb5cb59],1,{flowers:32,petals:true,fall:6}),
  stage('初夏',jade,fresh,1,[0x32532e,0x648d3e,0xa6b959],1.15,{flowers:20,flies:6}),
  stage('盛夏',pine,jade,1.12,[0x254932,0x487546,0x8eac55],1.42,{flowers:13,flies:15}),
  stage('夏末',olive,jade,1.04,[0x37462a,0x627a3b,0xa8a151],1.23,{fruit:21,flies:8,flowers:7}),
  stage('初秋',olive,honey,.99,[0x50512c,0x8f8c40,0xc1ad58],1.12,{fruit:10,fall:4,litter:23}),
  stage('仲秋',honey,rust,.93,[0x6f522c,0xb49244,0xd9b969],1,{fall:11,litter:63}),
  stage('深秋',rust,dry,.61,[0x5c432d,0x997143,0xc89c64],.81,{fall:17,litter:115}),
  stage('初冬',dry,dry,.23,[0x564838,0x947e60,0xbca87a],.68,{fall:3,litter:52}),
  stage('隆冬',dry,dry,0,[0x465058,0x879298,0xbcc4bc],.51,{frost:true}),
  stage('冬末',bud,bud,0,[0x4c5140,0x808263,0xb3ad7e],.6,{buds:0xd98d79,sprouts:true}),
].map((s,i)=>({...s,skyIndex:Math.floor(i/3)}));

export function seasonIndex(weather) {
  // Demo presets have a fixed equinox date for the lighting. Don't use it for foliage.
  let month=Number(weather?.observedAtLocal?.slice(5,7));
  if(weather?.demo || weather?.stale && !weather?.forecast) {
    const offset=Number(weather.place?.utcOffsetSeconds);
    month=Number.isFinite(offset) ? new Date(Date.now()+offset*1000).getUTCMonth()+1 : 0;
  }
  const local=month>=1 && month<=12 ? month : new Date().getMonth()+1;
  return (local+9+(weather?.place?.latitude<0 ? 6 : 0))%12;
}

const forks=[
  [[65,94],[55,86],[44,83],[36,75],[30,74]],
  [[63,83],[53,70],[53,63],[47,54]],
  [[64,79],[64,70],[67,59],[74,49]],
  [[76,96],[85,84],[91,78],[99,67]],
  [[75,105],[88,94],[98,91],[104,84]],
  [[67,106],[57,98],[46,96],[39,90]],
  [[43,83],[34,84],[26,80]],[[53,70],[44,68],[38,61]],
  [[53,63],[59,59],[60,50]],[[68,60],[77,58],[83,51]],
  [[64,74],[79,65],[83,58],[89,57]],[[83,83],[84,74],[83,68],[90,61]],
  [[91,78],[100,77],[106,72]],[[88,94],[92,86],[98,83]],
  [[55,86],[54,77],[48,74]],[[57,98],[54,92],[49,90]],
  [[36,75],[36,69]],[[46,96],[36,97]],[[67,59],[64,53]],[[98,91],[105,92]],
  [[84,74],[88,71],[90,67]],[[64,70],[60,65],[61,62]],[[74,49],[75,45]],
  [[92,77],[93,69],[96,65]],[[47,54],[47,48]],[[79,65],[76,61]],
];
const random=i=>{const a=Math.sin(i*71.37+3.17)*18293;return a-Math.floor(a);};
const round=Math.round;
function mark(buf,x,y,color,w=2) {
  detail(buf,.412,color,[[x,y],[x+w-1,y]],1,[-.14,-.55]);
}

export function seasonTree(buf,s) {
  treeTrunk(buf);
  forks.forEach((path,i)=>{
    for(let j=1;j<path.length;j++) {
      const width=Math.max(1,(i<6?5:3)-j);
      const [x,y]=path[j-1], [u,v]=path[j];
      detail(buf,.464,0x51362d,[[x,y],[u,v]],width);
      if(width>1) detail(buf,.462,s.frost?0xbac5bf:0x986746,[[x,y-1],[u,v-1]],1,[-.4,-.4]);
    }
    if(s.buds) {
      const [x,y]=path.at(-1);
      mark(buf,x-1,y-1,s.buds,3);
      mark(buf,x,y-2,s.buds);
    }
  });
  if(!s.size) return;
  crownMasses.forEach(([x,y,rx,ry,body,z],i)=>{
    if(s.size<.3 && ![1,3,6,7,9,10].includes(i)) return;
    const scale=s.size*(.88+.18*random(i));
    const w=round(rx*scale), h=round(ry*scale);
    const ramp=[1,5,6,10].includes(i)?s.accent:s.leaf;
    const shape=shapeEllipse(x,y,w,h);
    surface(buf,shape,'leaf',z,{
      ramp,form:formRound({of:'dome',box:[shape.x,shape.y,shape.w,shape.h],bands:4,tilt:[.64,-.32]}),
      body,grain:{kind:'clumps',cell:[8,6]},occ:OCC_CAST,light:{transl:.3},seed:88+i,
    });
    // Small broken edges keep the foliage readable as individual sprays in silhouette.
    for(let j=0;j<Math.ceil(w*.85);j++) {
      const angle=j*2.4+i, r=.48+.54*random(i*63+j);
      const a=x+round(Math.cos(angle)*w*r), b=y+round(Math.sin(angle)*h*r);
      mark(buf,a-1,b,ramp[b<y?5:2],3);
      mark(buf,a,b-1,ramp[b<y?6:4],2);
    }
  });
  for(let i=0;i<(s.fruit??0);i++) {
    const [x,y]=crownMasses[(i*7)%crownMasses.length];
    const a=x+round(random(i)*14-7), b=y+round(random(i+12)*10);
    mark(buf,a,b,0xa44032,3);
    mark(buf,a,b+1,0xe89032);
    mark(buf,a,b-1,0xffcf69);
  }
}

export function plantGarden(buf,s) {
  const beds=[[24,189],[58,194],[132,198],[184,202],[259,200],[339,198],[367,180],[191,163],[249,163]];
  for(let i=0;i<(s.flowers||0)+(s.sprouts?14:0);i++) {
    const bed=beds[i%beds.length], x=bed[0]+round(random(i)*19-9), y=bed[1]+round(random(i+98)*4);
    const h=s.sprouts?3:4+round(random(i+43)*6*s.height);
    detail(buf,.437,s.sprouts?0x97ae51:s.grass[1],[[x-2,y-2],[x,y],[x+1,y-h]]);
    mark(buf,x+1,y-3,s.sprouts?0xb6c462:s.grass[6]);
    if(s.sprouts) continue;
    const col=i%3===0?0xffcf58:s.petals?0xffc6c4:0xfff1ce;
    mark(buf,x,y-h,col,3);
    mark(buf,x+1,y-h-1,col,1);
    mark(buf,x+1,y-h,0xe89032,1);
  }
  for(let i=0;i<(s.litter||(s.petals?34:0));i++) {
    const x=round(295+(random(i)-.5)*(i%3?117:254)), y=round(165+random(i+108)*37);
    if(x>380 || (x>296 && x<355 && y<192)) continue;
    const c=s.petals?blush[2]:(i%3?s.leaf:s.accent)[2+i%5];
    mark(buf,x,y,c,i%3+1);
    if(i%2) mark(buf,x+1,y-1,c,1);
  }
  if(s.frost) for(let i=0;i<72;i++) {
    const x=round(random(i)*380), y=round(191+random(i+3)*10);
    mark(buf,x,y,0xcad3c9,2+i%5);
  }
}

export function seasonMotion(fx,s,t,weather,night) {
  const calm=1-Math.max(weather.rain,weather.snow);
  if(s.fall && calm>.02) {
    fx.style({z:.409,blend:'alpha',lit:true,air:true});
    for(let i=0;i<s.fall;i++) {
      const age=(i*.618+t*(.14+.09*random(i)))%1;
      const phase=t*3+i*4;
      const x=round(264+random(i)*64+Math.sin(phase)*5+weather.direction*weather.speed*age*93);
      const y=round(110+random(i+45)*20+age*64+Math.cos(phase*2)*1.4);
      const c=s.petals?0xffd0cc:(i%2?s.accent:s.leaf)[5];
      const alpha=calm*Math.min(1,age*12,(1-age)*9);
      fx.rect(x,y,Math.sin(phase)>0?3:1,1,c,alpha);
      fx.pixel(x+1,y+1,c,alpha*.85);
    }
    fx.style({air:false});
  }
  if(s.flies && night>.2 && calm>.4) {
    fx.style({z:.4,blend:'add',lit:false});
    for(let i=0;i<s.flies;i++) {
      const x=round(16+random(i)*350+Math.sin(t*1.4+i)*8);
      const y=round(156+random(i+34)*36+Math.cos(t*1.7+i)*5);
      const intensity=night*calm*(1-weather.speed*.8)*(.5+.5*Math.sin(t*2.5+i*14))**2;
      fx.rect(x-1,y-1,3,3,0xcfd957,intensity*.22);
      fx.pixel(x,y,0xffed8b,intensity);
    }
    fx.style({blend:'alpha'});
  }
}
