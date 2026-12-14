
import { createRenderer, keyLight, hexToLinear, setFrame } from './engine/pixelcore.js';
import * as square from './courtyard.js';

const squareModes = {
  sunny: { light:[125,50,1.33,.21,.25,.27,0,0,0,0,0], color:0xffefcd, note:'树影清楚，屋瓦和石板的受光面最亮。' },
  cloud: { light:[125,50,1.28,.21,.26,.29,.86,0,0,0,0], color:0xffebce, note:'缓慢移动的云影掠过屋顶、白墙和石板。' },
  overcast: { light:[125,50,.24,.38,.47,.55,0,0,0,0,.13], color:0xe4eaf6, note:'直射减弱，厚云下呈现冷灰漫射光。' },
  dusk: { light:[153,11,.27,.095,.142,.223,0,1,1,1,.07], color:0xffb27e, note:'蓝调天光落下，窗格、门灯和路灯亮起。' },
};
const query=new URLSearchParams(location.search);
const wide=query.has('wide');
const scene=wide ? await import('./panorama.js') : square;
const fantasy=wide ? await import('./dreams.js') : null;
const fixtures=wide ? await import('./fixtures.js') : null;
const controls=fixtures?.createFixtures();
const W=wide ? scene.WIDTH : square.SIZE, H=wide ? scene.HEIGHT : square.SIZE;
const {palette,paletteCount,subjects}=scene;
const modes=wide ? scene.modes : squareModes;
setFrame(W,H);
const embedded=wide && query.has('embedded');
const widget=embedded && query.has('widget');
const desktop=query.has('desktop') && !embedded;
const profileFromWeather=embedded ? (await import('./live-profile.js')).profileFromWeather : null;
const bench=query.has('bench');
const stress=query.has('stress');
const canvas=document.querySelector('#scene');
const viewport=document.querySelector('#viewport');
const island=document.querySelector('#island');
const rimElement=document.querySelector('#rim');
const hint=document.querySelector('#hint');
const buttons=[...document.querySelectorAll('button[data-mode]')];
const camera={x:0,y:0};
const ink=[34,30,34];
const amber=hexToLinear(0xffbe76);
const windowWarm=hexToLinear(0xffd09b);
const subjectNotes=Object.keys(modes);
const airDefaults=[0,0,0,1,0,0,0,0,0,0,0,0];
const expandedAir=(values)=>airDefaults.map((value,i)=>values[i]??value);
const choose=(name)=>Object.hasOwn(modes,name) ? name : 'sunny';
let mode=choose(query.get('mode'));
let light=modes[mode].light.slice(), rgb=hexToLinear(modes[mode].color);
let sky=wide ? scene.skyFor(mode) : null;
let air=wide ? expandedAir(modes[mode].air) : null;
let cityWeather=null;
let skyPreview=null;
let dogHidden=query.get('dog')==='0';
let foodUntil=-1;
let transition=null;
let tick=Math.round((Number(query.get('t'))||0)*60);
let paused=query.has('paused');
let layout;
let dogBounds={x:0,y:0,w:0,h:0};
let presses={ground:0,dog:0};
let petUntil=-1;
let frame=0;
let frameSamples=[];
let intervalSamples=[];
let prevFrame;
let dragging=null;

if(desktop || embedded) document.body.classList.add('desktop');
if(wide) document.body.classList.add('wide');

function makeMask(bytes) {
  const out=document.createElement('canvas');
  out.width=W; out.height=H;
  const context=out.getContext('2d');
  const img=context.createImageData(W,H);
  for(let p=0;p<bytes.length;p++) img.data[p*4+3]=bytes[p]*255;
  context.putImageData(img,0,0);
  return out;
}

function scaledMaskURL(mask,deviceW,deviceH) {
  const out=document.createElement('canvas');
  out.width=deviceW; out.height=deviceH;
  const ctx=out.getContext('2d');
  ctx.imageSmoothingEnabled=false;
  ctx.drawImage(mask,0,0,deviceW,deviceH);
  return 'url("'+out.toDataURL('image/png')+'")';
}

function notifyMode() {
  document.body.dataset.mode=mode;
  hint.textContent=modes[mode]?.note ?? '';
  for(const button of buttons) button.setAttribute('aria-pressed',String(button.dataset.mode===mode));
}

function applyProfile(name,target,instant) {
  mode=name;
  const targetSky=wide ? (target.sky ?? scene.skyFor(name)) : null;
  const targetAir=wide ? expandedAir(target.air) : null;
  if(instant) {
    light=target.light.slice();
    rgb=hexToLinear(target.color);
    sky=targetSky;
    air=targetAir;
    if(wide) {
      liveWeather.reset(tick/60,air);
      yardLife.reset();
    }
    transition=null;
  } else {
    transition={tick,from:light.slice(),to:target.light,rgb:rgb.slice(),target:hexToLinear(target.color),
      sky,targetSky,air:air?.slice(),targetAir};
  }
  notifyMode();
  if(paused) draw(tick);
}

function setMode(name,immediate=paused) {
  if(!Object.hasOwn(modes,name) || (!immediate && mode===name)) return;
  applyProfile(name,modes[name],immediate);
}

function setCityWeather(params,{instant=false}={}) {
  if(!profileFromWeather) return;
  cityWeather=params;
  yardLife.forecast(params);
  encounters.weather(params,tick/60);
  if(skyPreview) {
    skyPreview=null;
    window.dispatchEvent(new Event('skypreview'));
  }
  updateSeason();
  applyProfile('live',profileFromWeather(params),instant);
}

// A temporary preset never changes the stored city, season override or rain history.
function previewDream(id) {
  if(!cityWeather||!Object.hasOwn(fantasy.dreams,id)) return false;
  const preset=fantasy.dreams[id];
  skyPreview={start:tick,dream:id,duration:Math.min(preset.seconds,24)};
  updateSeason();
  if(preset.rain) {
    const air=expandedAir(modes.rain.air);
    air[0]=.17+.48*preset.rain;
    air[2]=preset.rain;
    air[7]=1;
    air[9]=preset.rain;
    applyProfile('rain',{...modes.rain,air},false);
  } else setMode(preset.mode,false);
  window.dispatchEvent(new Event('skypreview'));
  return true;
}

function currentDream(t) {
  if(skyPreview?.dream) {
    const {dream,start,duration}=skyPreview;
    return fantasy.eventFrame(dream,(t-start/60-1.7)/duration,22);
  }
  if(skyPreview || (!cityWeather&&paused)) return null;
  return encounters.update(t,life,liveWeather,air[10]);
}

// Temporarily play the sky presets without changing the selected city or forecast.
function previewSky() {
  if(!cityWeather) return;
  if(skyPreview) {
    setCityWeather(cityWeather);
    return;
  }
  skyPreview={start:tick,phase:0};
  setMode('sunny',false);
  window.dispatchEvent(new Event('skypreview'));
}

const start=performance.now();
let manualSeason=null;
let season=wide ? scene.seasons[scene.seasonIndex()] : null;
let art=scene.buildCourtyard(season);
const liveWeather=wide ? scene.createWeatherMotion(art.layers) : null;
const yardLife=wide ? scene.createYardLife() : null;
const encounters=wide ? fantasy.createDreams(paused?1227:crypto.getRandomValues(new Uint32Array(1))[0]) : null;
let life=null;
liveWeather?.reset(tick/60,air);
const bodyMask=makeMask(art.body), rimMask=makeMask(art.rim);
const puddle=wide ? null : square.makePuddle();
let renderer;
try {
  canvas.width=W; canvas.height=H;
  renderer=createRenderer(canvas,{width:W,height:H,scale:1,autoResize:false,subpixel:false,quality:'med',
    nopasses:'shafts',profile:true,gpuTiming:query.has('bench')});
  renderer.setLayers(art.layers);
  renderer.preloadPalette(palette);
} catch(error) {
  const banner=document.querySelector('#error');
  banner.textContent='PixelCore 需要支持 WebGL2 的硬件加速。';
  banner.hidden=false;
  throw error;
}
const initMs=performance.now()-start;

function updateSeason() {
  if(!wide) return;
  const next=scene.seasons[fantasy.dreams[skyPreview?.dream]?.stage ?? manualSeason ?? scene.seasonIndex(cityWeather)];
  if(next===season) return;
  const replacement=scene.buildCourtyard(next);
  renderer.setLayers(replacement.layers);
  liveWeather.setTree(replacement.layers);
  art=replacement;
  season=next;
  window.dispatchEvent(new Event('seasonchange'));
}


function nativeRectangles() {
  const {dpr,w,h,x,y,scale}=layout;
  const columns=Math.ceil(w/dpr), rows=Math.ceil(h/dpr);
  const rectangles=[];
  let previous=new Map();
  for(let cy=0;cy<rows;cy++) {
    const next=new Map();
    const artY=((cy+.5)*dpr-y)/scale;
    let cx=0;
    while(cx<columns) {
      if(!hitArt(((cx+.5)*dpr-x)/scale,artY)) {cx++;continue;}
      const left=cx++;
      while(cx<columns && hitArt(((cx+.5)*dpr-x)/scale,artY)) cx++;
      const width=cx-left;
      const key=left+':'+width;
      const rect=previous.get(key);
      if(rect) {rect.height++;next.set(key,rect);}
      else {
        const newRect={x:left,y:cy,width,height:1};
        rectangles.push(newRect);next.set(key,newRect);
      }
    }
    previous=next;
  }
  return rectangles;
}
function resize() {
  const dpr=devicePixelRatio;
  const box=viewport.getBoundingClientRect();
  const w=Math.round(box.width*dpr),h=Math.round(box.height*dpr);
  const pad=widget ? 2*Math.round(8*dpr) : 0;
  const fit=Math.min(Math.max(1,w-pad)/W,Math.max(1,h-pad)/H);
  const scale=widget ? fit : Math.max(1,Math.floor(fit));
  const physicalW=Math.max(1,Math.round(W*scale)),physicalH=Math.max(1,Math.round(H*scale));
  const x=Math.floor((w-physicalW)/2),y=Math.floor((h-physicalH)/2);
  if(layout && layout.dpr===dpr && layout.w===w && layout.h===h) return;
  layout={dpr,w,h,scale,physical:physicalW,physicalW,physicalH,artW:W,artH:H,x,y};
  island.style.left=x/dpr+'px';
  island.style.top=y/dpr+'px';
  island.style.width=physicalW/dpr+'px';
  island.style.height=physicalH/dpr+'px';
  canvas.style.maskImage=scaledMaskURL(bodyMask,physicalW,physicalH);
  rimElement.style.maskImage=scaledMaskURL(rimMask,physicalW,physicalH);
  window.courtyardDesktop?.shape(nativeRectangles());
}
new ResizeObserver(resize).observe(viewport);
addEventListener('resize',resize);
resize();

function hitArt(x,y) {
  x=Math.floor(x); y=Math.floor(y);
  return x>=0 && y>=0 && x<W && y<H && !!art.rim[y*W+x];
}
function artPoint(clientX,clientY) {
  const bounds=island.getBoundingClientRect();
  return {x:(clientX-bounds.left)*W/bounds.width,y:(clientY-bounds.top)*H/bounds.height};
}
function hitClient(x,y) {
  const p=artPoint(x,y);
  return hitArt(p.x,p.y);
}

function updateLight() {
  if(skyPreview?.dream) {
    if((tick-skyPreview.start)/60>=skyPreview.duration+1.7) setCityWeather(cityWeather);
  } else if(skyPreview) {
    const elapsed=(tick-skyPreview.start)/60;
    const phase=elapsed<5?0:elapsed<11?1:elapsed<16?2:elapsed<23?3:4;
    if(phase===4) setCityWeather(cityWeather);
    else if(phase!==skyPreview.phase) {
      skyPreview.phase=phase;
      setMode(['sunny','dusk','night','galaxy'][phase],false);
    }
  }
  if(!transition) return;
  const progress=Math.min(1,(tick-transition.tick)/100);
  const u=progress*progress*(3-2*progress);
  transition.to.forEach((v,i)=>{
    const delay=i===8?.16:i===9?.29:0;
    const staggered=Math.max(0,Math.min(1,(progress-delay)/(1-delay)));
    const q=i>=7&&i<=9 ? staggered*staggered*(3-2*staggered) : u;
    const delta=v-transition.from[i];
    const value=transition.from[i]+(i===0 ? ((delta+540)%360)-180 : delta)*q;
    light[i]=i===0 ? ((value%360)+360)%360 : value;
  });
  transition.target.forEach((v,i)=>{rgb[i]=transition.rgb[i]+(v-transition.rgb[i])*u;});
  if(wide) {
    sky=scene.mixSky(transition.sky,transition.targetSky,u);
    for(let i=0;i<air.length;i++) {
      const delay=i===2 ? .23 : 0;
      const v=Math.max(0,(progress-delay)/(1-delay));
      air[i]=transition.air[i]+(transition.targetAir[i]-transition.air[i])*v*v*(3-2*v);
    }
  }
  if(progress===1) transition=null;
}

const kennel={x:175,y:170,approach:168};
const route=[[103,166],[128,166],[151,172],[172,173],[175,172],[175,172],[158,169],[135,165],[103,166]];
const coat=0x82533d, softCoat=0x97634a, darkCoat=0x52372f;
function dogAt(t) {
  const phase=(t%12)/12*(route.length-1), seg=Math.floor(phase), u=phase-seg;
  const [ax,ay]=route[seg], [bx,by]=route[seg+1];
  return {x:Math.round(ax+(bx-ax)*u),y:Math.round(ay+(by-ay)*u),
    dir:seg<=4 ? 1 : -1, inKennel:seg===4, paused:ax===bx && ay===by};
}

function drawSquareDog(t) {
  if(dogHidden) {dogBounds={x:0,y:0,w:0,h:0};return;}
  const dog=dogAt(t);
  const {x,y,dir}=dog;
  const z=x>=kennel.approach ? .35 : .396;
  const b=renderer.batch;
  if(dog.inKennel) {
    const {x:kx,y:ky}=kennel;
    dogBounds={x:kx-5,y:ky-6,w:10,h:12};
    b.style({z:.375,shade:'round',occ:0,emis:0});
    b.ellipse(kx,ky,3,4,0,softCoat);
    b.ellipse(kx-4,ky+1,1.7,3,0,darkCoat);
    b.ellipse(kx+3,ky+1,1.7,3,0,darkCoat);
    b.style({z:.371,shade:'flat',occ:0,emis:0});
    b.rect(kx-2,ky+1,4,2,coat);
    b.rect(kx-1,ky+1,2,1,0x291e20);
    b.rect(kx-3,ky+5,2,1,coat);
    b.rect(kx+2,ky+6,2,1,coat);
    return;
  }
  const hx=(v)=>x+v*dir;
  const rect=(offset,dy,w,h,c)=>b.rect(dir>0?hx(offset):hx(offset)-w,y+dy,w,h,c);
  const line=(x0,y0,x1,y1,w,c)=>b.line(hx(x0),y+y0,hx(x1),y+y1,w,c);
  const leg=dog.paused?0:[0,1,2,1,0,-1,-2,-1][Math.floor(t*15)%8];
  const bob=leg===2 || leg===-2 ? -1 : 0;
  const tail=Math.floor(t*7)%2;
  dogBounds={x:x-(dir===1?16:18),y:y-18,w:34,h:19};
  renderer.fx.style({z:z+.005,blend:'alpha',lit:false});
  renderer.fx.ellipse(x,y,12,2,0x1d2119,.31);
  b.style({z:z+.004,shade:'flat',occ:0,emis:0});
  rect(-7-leg,-8,3,7,darkCoat); rect(6+leg,-7,3,6,darkCoat);
  b.style({z,shade:'round',occ:0,emis:0});
  line(-7,-10,-14,-14+tail,2,coat);
  b.ellipse(x-2*dir,y-9+bob,10,4,0,coat);
  b.ellipse(hx(6),y-10+bob,5,4,0,softCoat);
  b.ellipse(hx(10),y-14+bob,5,4,0,softCoat);
  b.ellipse(hx(14),y-12+bob,4,2,0,coat);
  b.style({z:z-.008,shade:'flat',occ:0,emis:0});
  rect(-8+leg,-7,3,6,coat);rect(4-leg,-7,3,7,softCoat);
  rect(-8+leg,-2,4,2,darkCoat);rect(4-leg,-2,4,2,darkCoat);
  rect(7,-16+bob,3,6,darkCoat);rect(8,-14+bob,3,5,darkCoat);
  rect(7,-9+bob,3,2,0xa44c43); rect(8,-8+bob,1,1,0xd5a66a);
  rect(11,-15+bob,1,1,0x271e22);rect(16,-13+bob,2,2,0x291e20);
  if(tick<petUntil) {
    renderer.fx.style({z:.27,blend:'alpha',lit:false});
    const up=Math.round((petUntil-tick)/8);
    renderer.fx.rect(x-3,y-28+up,2,2,0xbc6970,1);
    renderer.fx.rect(x+1,y-28+up,2,2,0xbc6970,1);
    renderer.fx.rect(x-3,y-26+up,6,2,0xbc6970,1);
    renderer.fx.rect(x-1,y-24+up,2,1,0xbc6970,1);
  }
}

function queueLighting(t) {
  const [az,el,intensity,r,g,b,cloud,win,porch,post,mist]=light;
  const key=keyLight({azimuth:az,elevation:el,color:rgb,intensity,face:.51,length:70});
  const flash=(stress&&mode==='dusk'&&t%11>10.87 ? .16 : 0)+(life?.flash||0)*.48;
  const diffuse=.49+Math.min(.26, Math.max(0,g-.26)*1.30);
  const patch={
    ...key,palette,litClamp:1.08,emissiveGain:.56,
    sun:{...key.sun, intensity:intensity*(life?.approaching ? .84 : 1)+flash, shadowStrength:1,wrap:.78,
      ...(key.sun?{cast:{...key.sun.cast,spread:.055+Math.max(0,1-intensity)*.13,floor:.18}}:{}),
      cookie:{kind:'cloud',contrast:cloud,scale:97,coverage:.58,softness:.5,aspect:1.35,
        speed:3.4,wind:[1,.28],fps:12,far:.6}},
    ambient:{near:[r,g,b],far:[r*1.24,g*1.2,b*1.17],form:diffuse},
    gi:{sky:[r*.12,g*.12,b*.12],skyBelow:.3,emissiveGain:1.05,lightGain:.48},
    lights:{budget:6,k:1.6,arrive:0,breath:0,dither:.013,shadow:7,shadowMin:.38},
    bloom:{intensity:.49,threshold:.83,knee:.42,land:.78},
    occlusion:{fill:.61,key:.31},grade:{dither:.019,saturation:1.08-Math.max(0,g-.26)*1.26},
  };
  if(wide) {
    const overcast=Math.min(1,Math.max(0,(g-.32)*6));
    patch.sun.cookie.speed=t>0 ? liveWeather.travel/t : 0;
    patch.sun.cookie.coverage=.29+liveWeather.cover*.54;
    const night=air[10];
    const sunset=air[6];
    const muted=Math.max(overcast,liveWeather.fog);
    renderer.setEnvironment(scene.shadeSky(patch,sky,sunset,muted,night,air[11]));
    scene.drawSky(renderer,t,sky,sunset,muted,liveWeather,el,night,air[11],season.skyIndex,life);
    scene.lamps(renderer,win,life.porch,life.post,amber,windowWarm,t,liveWeather,life);
    liveWeather.drawWetGround(renderer,sky[4],life.porch,life.post);
    scene.drawPuddleDream(renderer.fx,life.dream,life.wind,liveWeather.rain);
    if(season.height>=1) liveWeather.drawSeeds(renderer,win);
    scene.seasonMotion(renderer.fx,season,t,liveWeather,win);
    return 0;
  }
  renderer.setEnvironment(patch);
  if(win>.004) {
    renderer.addLight({x:132,y:128,color:windowWarm,intensity:win*.67,radius:22,kind:'point',soft:true,aspect:.61,gi:.5,name:'window landing'});
    renderer.addLight({x:151,y:124,color:amber,intensity:porch*.98,radius:28,kind:'point',soft:true,aspect:.67,gi:.48,name:'porch landing'});
    renderer.addLight({x:81,y:146,color:amber,intensity:post*1.45,radius:31,kind:'point',aspect:.72,gi:.45,name:'garden lamp'});
    const batch=renderer.batch;
    batch.style({z:.424,occ:0,shade:'flat',emis:Math.round(win*116)});
    batch.poly([124,100,129,102,129,105,124,104],0xd69756);
    batch.poly([132,103,136,104,136,107,132,106],0xd69756);
    batch.poly([124,106,129,108,129,111,124,109],0xc98955);
    batch.poly([132,108,136,110,136,113,132,112],0xd89555);
    batch.style({z:.395,occ:0,shade:'flat',emis:Math.round(post*115)});
    batch.rect(80,132,4,4,0xe0a46a);
    batch.style({z:.388,occ:0,shade:'flat',emis:Math.round(porch*96)});
    batch.rect(158,118,2,4,0xd09865);
  }

  if(mist>.02) {
    const x=Math.round(60+Math.sin(t*.27)*8);
    renderer.fx.style({z:.515,blend:'mix',lit:false});
    renderer.fx.glow(x,130,26,0xa4b3bc,mist,.94);
    renderer.fx.glow(x+23,134,22,0x979ca7,mist*.59,1.3);
  }
  return post;
}

function drawRain(t) {
  const fx=renderer.fx;
  fx.style({z:.28,blend:'alpha',lit:false});
  const shift=Math.floor(t*86);
  for(let i=0;i<100;i++) {
    const y=(i*67+shift)%(H-34)+14,x=(i*73+Math.floor(shift*.38))%(W-24)+8;
    if(!hitArt(x,y)) continue;
    if(wide ? scene.cottageCovers(x,y) : x>108 && x<216 && y>45 && y<138) continue;
    fx.line(x,y,x-2,y+5,1,0x9dafb5,.30);
  }
}

function draw(at) {
  const begin=performance.now();
  if(bench && prevFrame!==undefined && !paused) intervalSamples.push(begin-prevFrame);
  prevFrame=begin;
  const t=at/60;
  liveWeather?.update(renderer,t,air);
  if(wide) {
    life=yardLife.update(t,liveWeather,season,light[7],cityWeather,mode,dogHidden,tick<foodUntil,tick<petUntil);
    life.dream=currentDream(t);
    controls.apply(life,light[8],light[9]);
  }
  renderer.begin(camera,t);
  const strength=queueLighting(t);
  liveWeather?.drawGrass(renderer,season);
  if(wide) controls.draw(renderer,life);
  if(wide) dogBounds=yardLife.draw(renderer,life);
  else drawSquareDog(t);
  liveWeather?.drawRain(renderer,scene.cottageCovers,life);
  liveWeather?.drawSnow(renderer,scene.cottageCovers);
  if(puddle && strength>.04) {
    puddle.update(paused ? 0 : 1/30);
    puddle.light(81,136,0xeeb77b,10);
    puddle.drawFx(renderer.fx);
  }
  if(stress && mode==='dusk') drawRain(t);
  renderer.end();
  frame++;
  if(bench) frameSamples.push(performance.now()-begin);
}

function imageFor(view='final',scale=1) {
  draw(tick);
  renderer.settle();
  const decoded=renderer.capture(view);
  const source=document.createElement('canvas');
  source.width=W; source.height=H;
  const ctx=source.getContext('2d');
  const bytes=new Uint8ClampedArray(decoded.data);
  for(let i=0;i<art.rim.length;i++) {
    const p=i*4;
    bytes[p+3]=art.rim[i]*255;
    if(art.rim[i]&&!art.body[i]) bytes.set(ink,p);
  }
  ctx.putImageData(new ImageData(bytes,W,H),0,0);
  if(scale===1) return source.toDataURL('image/png');
  const out=document.createElement('canvas');
  out.width=W*scale; out.height=H*scale;
  const oc=out.getContext('2d');
  oc.imageSmoothingEnabled=false;
  oc.drawImage(source,0,0,out.width,out.height);
  return out.toDataURL('image/png');
}

for(const button of buttons) button.addEventListener('click',()=>setMode(button.dataset.mode));
if(wide && !desktop && !embedded) {
  const picker=document.createElement('select');
  picker.setAttribute('aria-label','小院季节');
  picker.add(new Option('跟随日期','auto'));
  scene.seasons.forEach(({name},i)=>picker.add(new Option(name,i)));
  picker.addEventListener('change',()=>window.__courtyard.setSeason(picker.value==='auto'?null:Number(picker.value)));
  document.querySelector('nav').appendChild(picker);
}
addEventListener('keydown',(event)=>{
  const name=subjectNotes[Number(event.key)-1];
  if(name) setMode(name);
});
window.courtyardDesktop?.onMode((name)=>setMode(name));
window.courtyardDesktop?.onSeason(index=>window.__courtyard.setSeason(index));

viewport.addEventListener('contextmenu',(event)=>{
  if(!desktop || !hitClient(event.clientX,event.clientY)) return;
  event.preventDefault(); window.courtyardDesktop.menu(mode,window.__courtyard.seasonInfo());
});
if(desktop) addEventListener('pointermove',(event)=>{
  if(!dragging) return;
  const dx=event.screenX-dragging.x,dy=event.screenY-dragging.y;
  if(Math.hypot(dx,dy)>=4 || dragging.moved) {
    dragging.moved=true;
    window.courtyardDesktop.drag('move',event.screenX,event.screenY);
  }
});
viewport.addEventListener('pointerdown',(event)=>{
  if(event.button!==0 || !hitClient(event.clientX,event.clientY)) return;
  viewport.setPointerCapture(event.pointerId);
  if(desktop) {
    dragging={x:event.screenX,y:event.screenY,moved:false};
    window.courtyardDesktop.drag('start',event.screenX,event.screenY);
  }
});
viewport.addEventListener('pointerup',(event)=>{
  const moved=dragging?.moved;
  dragging=null;
  if(desktop) window.courtyardDesktop.drag('end',event.screenX,event.screenY);
  if(moved || event.button!==0 || !hitClient(event.clientX,event.clientY)) return;
  const p=artPoint(event.clientX,event.clientY);
  const {x,y,w,h}=dogBounds;
  if(p.x>=x && p.x<x+w && p.y>=y && p.y<y+h) {
    presses.dog++;
    petUntil=tick+42;
  } else {
    presses.ground++;
    if(wide&&!embedded) controls.tap(p,tick/60);
  }
  if(paused) draw(tick);
});
viewport.addEventListener('lostpointercapture',()=>{
  if(!dragging) return;
  dragging=null;
  window.courtyardDesktop?.drag('end',0,0);
});

let stamp=performance.now(), accumulator=0, last=-2;
function animate(now) {
  requestAnimationFrame(animate);
  if(paused) {stamp=now;return;}
  accumulator+=Math.min(100,now-stamp)*.06;
  stamp=now;
  const advance=Math.floor(accumulator);
  if(advance<1) return;
  tick+=advance;
  accumulator-=advance;
  updateLight();
  if(tick-last>=2) { last=tick-(tick%2);draw(tick); }
}
notifyMode();
draw(tick);
requestAnimationFrame(animate);

window.__px={
  ready:true,
  renderer,
  time(t){paused=true;tick=Math.max(0,Math.round(t*60));transition=null;if(cityWeather) setCityWeather(cityWeather,{instant:true});else setMode(mode,true);},
  step(n=1){paused=true;tick+=n;updateLight();draw(tick);},
  pause(on=true){paused=on;prevFrame=undefined;},
  set(args){if(Object.hasOwn(modes,args.mode)) setMode(args.mode,!args.animate);return {cam:camera};},
  capture:imageFor,
  boxes:()=>[...subjects,['dog',dogBounds.x,dogBounds.y,dogBounds.w,dogBounds.h]]
    .map(([name,x,y,w,h])=>({name,x,y,w,h,vx:x,vy:y})),
  state:()=>({scene:'courtyard',tick,time:tick/60,frame,paused,cam:camera,mode,presses:{...presses},
    ...(liveWeather ? {weather:{wind:liveWeather.speed,rain:liveWeather.rain,wetness:liveWeather.wetness,cloudDistance:liveWeather.travel}} : {})}),
  stats:()=>({...renderer.stats,tick,frame,scene:'courtyard',paused,paletteCount,initMs}),
  layers:()=>art.layers.map(({name,z,parallax})=>({name,z,parallax})),
  lights:()=>renderer.frameLights(),
  env:()=>renderer.environment,
};

window.__courtyard={
  fixtureAt:p=>fixtures?.fixtureAt(p),
  tapFixture:p=>controls?.tap(p,tick/60),
  hitClient, hitArt, artPoint, layout:()=>layout,
  setWeather:setCityWeather,
  previewSky,
  previewDream,
  dreamList:()=>Object.entries(fantasy?.dreams??{}).map(([id,d])=>({id,title:d.title,
    group:d.mode==='rain'||id==='rainbow'?'雨中与雨后':d.mode==='galaxy'||d.mode==='dusk'?'黄昏与夜晚':'晴天与阴天'})),
  isPreviewingSky:()=>Boolean(skyPreview),
  seasonInfo:()=>wide && ({name:season.name,override:manualSeason,names:scene.seasons.map(s=>s.name)}),
  setSeason(index){
    if(!wide || (index!==null && (!Number.isInteger(index)||!scene.seasons[index]))) return;
    manualSeason=index;
    if(skyPreview?.dream) setCityWeather(cityWeather);
    updateSeason();
    if(paused) draw(tick);
    return season.name;
  },
  weather:()=>cityWeather && ({
    city:cityWeather.place?.name, forecast:cityWeather.forecast===true,season:season.name,
    cloud:liveWeather.cover, wind:liveWeather.speed, direction:liveWeather.direction,
    rain:liveWeather.rain, snow:liveWeather.snow, fog:liveWeather.fog, wetness:liveWeather.wetness,
  }),
  petDog(){if(!dogHidden) petUntil=tick+42;},
  feedDog(){if(!dogHidden) foodUntil=tick+(yardLife?.feedTicks()??130);},
  life:()=>life,
  resize,
  setMode:(name)=>setMode(name,true),
  snapshot:()=>({mode,layout,dogBounds,presses:{...presses},initMs,paletteCount,
    ...(wide ? scene.points : {exterior:{x:12,y:12},notch:{x:110,y:48},ground:{x:114,y:187}}),
    dog:{x:dogBounds.x+Math.floor(dogBounds.w/2),y:dogBounds.y+Math.floor(dogBounds.h/2)},
  }),
  samples(reset=false){
    const result={submit:frameSamples,interval:intervalSamples,stats:renderer.stats};
    if(reset){ frameSamples=[];intervalSamples=[];prevFrame=undefined; }
    return result;
  },
};
window.courtyardDesktop?.ready();
