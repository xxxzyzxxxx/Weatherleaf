
import {PixelBuf, OCC_CAST, bakeOcclusion, buildPalette, hexToLinear, rampFrom,
  formPlane, formRidged, patternOf, paintSurface, shapeEllipse, shapePoly, shapeRect} from './engine/pixelcore.js';
import {palette as courtyardPalette, face, detail, surface, stone} from './courtyard.js';
import {seasonTree, plantGarden, seasons, seasonIndex} from './seasons.js';
import {heavens,lakeLights} from './sky.js';
import {cottageLife,shoreline} from './yard-life.js';
import {drawDream} from './dream-art.js';
export {drawPuddleDream} from './day-dreams.js';
export {createYardLife} from './yard-life.js';
export {seasons, seasonIndex, seasonMotion} from './seasons.js';
export {createWeatherMotion} from './weather-motion.js';

export const WIDTH=384, HEIGHT=216;
const W=WIDTH, H=HEIGHT;

const wrap=(n,period)=>((n%period)+period)%period;
const skyFamilies=[
  [[0x7da9c7,0xaccbda,0xe2ddc5],[0xbcb9b5,0xe0d5c0,0xf4ead1]],
  [[0x6887a0,0x9dacb1,0xd1cbb0],[0x7f8b9a,0xaab1b6,0xc9c3b4]],
  [[0x637482,0x9ba7ad,0xc6c6bd],[0x84929e,0xaeb8bc,0xd1d1c8]],
  [[0xab7c89,0xd6947c,0xffc292],[0x9a707d,0xc48a81,0xe6a68a]],
];
const paletteSpec={
  colors:[...courtyardPalette,0xffe19e,0xfbd299,0xffe8ae,0xf9b877,0xe0aa89,0x62515a,0xc78c69,
    0x141b39,0x202b53,0x313962,0x404f83,0x525d98,0x6769aa,0x857ac3,0x967eb8,
    0x307389,0x4e99a4,0x6dc5bc,0xaff5d9,0x98bbdf,0xd6cbe2,
    0xfcc8c0,0xe89999,0xd47e85,0xa44032,0xc4542a,0xe89032,0xefba43,0xa1bc59,0x447543,0x22523c],
  ramps:skyFamilies.flatMap(([sky,cloud])=>[rampFrom(sky,7),rampFrom(cloud,5)]),
};
export const palette=buildPalette(paletteSpec);
// At night, use the daylight sky slots for intermediate shades of scattered light.
const nebulaPalette=buildPalette({
  colors:paletteSpec.colors,
  ramps:[
    rampFrom([0x151c3c,0x25305b,0x3b4778,0x535f97,0x777db5],18),
    rampFrom([0x293458,0x4c4f81,0x806992,0xac829e],11),
    rampFrom([0x253257,0x3d5980,0x588ca2],9),
    rampFrom([0x343a5e,0x645165,0x987272],9),
  ],
});
export const paletteCount=palette.length;
export const modes={
  sunny:{light:[115,51,1.20,.25,.29,.32,.04,0,0,0,0],color:0xffefd7,air:[.15,.22,0],note:'微风里，草尖轻晃，湖面有短小的波纹。'},
  cloud:{light:[115,51,1.24,.21,.26,.31,.86,0,0,0,0],color:0xffecd0,air:[.41,.58,0],note:'云团越过湖面，云影扫过屋瓦和石板。'},
  overcast:{light:[115,51,.19,.42,.49,.57,.05,0,0,0,.08],color:0xe5ebf6,air:[.25,.92,0],note:'低云一层叠一层，远山轮廓被薄雾盖住。'},
  dusk:{light:[26,11,.46,.19,.167,.218,.11,1,1,1,.04],color:0xffaa76,air:[.29,.43,0,1,0,0,1],note:'落日贴着湖面，波纹上的反光在窗灯亮起后还会晃动。'},
  wind:{light:[110,47,1.15,.23,.29,.33,.68,0,0,0,0],color:0xffecd4,air:[.96,.64,0],note:'阵风从左向右掠过草丛，树梢稍后偏转，湖面的浪纹也变长。'},
  rain:{light:[104,46,.18,.37,.44,.51,.12,0,0,0,.12],color:0xdce8f0,air:[.78,.99,1],note:'远处的雨帘掠过湖岸，斜雨落到石板上，浅洼泛起水圈。'},
  night:{light:[58,21,.085,.071,.107,.177,.02,1,1,1,0],color:0xbfdcff,air:[.28,.18,0,1,0,0,0,0,0,0,1],note:'星环浮在云后，极光掠过湖面，流星成对划过夜空。'},
  galaxy:{light:[58,21,.085,.071,.107,.177,.02,1,1,1,0],color:0xbfdcff,air:[.21,.10,0,1,0,0,0,0,0,0,1,1],note:'银河从山后升起，细月映在湖上，偶有两颗流星相继划过。'},
};
const skyMixes={
  sunny:[0x81aecb,0xe8ddc4,0xe8ddcd,0xbab6b1,0xa2b6c1],
  cloud:[0x7892a6,0xd3d1bf,0xb6b8b8,0x8b97a2,0x8a9ca8],
  overcast:[0x7c8b96,0xc8cdc6,0xaeb9bd,0x929fa9,0xa1aeb0],
  dusk:[0xa07481,0xffc591,0xdb9b82,0xbb8480,0xe8b493],
  wind:[0x7d9eb4,0xd7d8c3,0xc8cccc,0x8796a0,0xe0ddd0],
  rain:[0x5d7082,0xabb6ba,0x8595a2,0x637991,0x96adb4],
  night:[0x121737,0x586094,0x4c5884,0x303860,0x718eb3],
  galaxy:[0x090d27,0x425592,0x414d79,0x202b53,0x6586c3],
};
export const skyFor=mode=>skyMixes[mode];
const mix=(a,b,u)=>{
  const c=(shift)=>Math.round(((a>>shift)&255)*(1-u)+((b>>shift)&255)*u);
  return (c(16)<<16)|(c(8)<<8)|c(0);
};
export const mixSky=(a,b,u)=>a.map((value,i)=>mix(value,b[i],u));

const plane=(nx,ny,origin=[0,0],axes)=>formPlane({normal:[nx,ny],origin,axes});
const outline=(points)=>shapePoly(points.flat());
const terraces={
  far:[0x877e8c,0xaaa0a1,0xbcaca8],
  middle:[0x686677,0x8b878d,0xa29794],
  hill:[0x626751,0x868368,0xab9a75],
  lake:[0x365c76,0x558799,0x88b6ba],
};
const distantRamps=Object.fromEntries(Object.entries(terraces).map(([name,colors])=>[name,rampFrom(colors,6)]));

function terrain(buf,points,name,z,normal,seed,ramp=distantRamps[name]) {
  paintSurface(buf,outline(points),plane(...normal),{
    ramp,body:3,occ:0,wear:.24,seed,
    pattern:patternOf('streaks',{cell:[42,13],seed}),
  },{z});
}
function colorRect(buf,x,y,w,h,c,z) {
  buf.brush({z,occ:0,emis:0,nx:0,ny:0,mat:0});
  buf.rect(x,y,w,h,c);
}
function pines(buf, points,z) {
  for(const [x,y,h,tone] of points) {
    const w=Math.max(3,Math.round(h*.23));
    buf.brush({z,occ:0,emis:0,nx:-.39,ny:-.26,mat:0});
    buf.poly([[x,y-h],[x+w*.55,y-h*.63],[x+w,y-1],[x+1,y+1],[x-w,y-1],[x-w*.64,y-h*.5]],tone);
    detail(buf,z-.006,mix(tone,0xa1a17d,.32),[[x-1,y-h+5],[x-2,y-7]],1,[-.3,-.5]);
  }
}
function farPlanes(stage) {
  const back=new PixelBuf(W,H);
  terrain(back,[[0,58],[30,64],[60,67],[95,79],[130,81],[145,77],[161,79],[177,73],[187,74],
    [197,78],[206,78],[219,85],[231,88],[254,99],[278,101],[306,94],[326,97],[357,84],
    [365,85],[384,77],[384,159],[0,158]],'far',.91,[-.2,-.16],4);
  terrain(back,[[0,73],[37,74],[63,80],[90,86],[111,87],[135,96],[158,91],[175,92],[183,96],
    [196,95],[217,103],[245,110],[292,108],[326,101],[339,102],[369,93],[384,94],
    [384,159],[0,158]],'middle',.856,[-.19,-.43],9);
  terrain(back,[[144,108],[219,109],[279,107],[338,105],[384,106],[384,161],[139,161]],'lake',.786,[.1,-.44],16);
  const hill=stage.grass.map((c,i)=>mix(distantRamps.hill[Math.min(i,5)],c,.63));
  terrain(back,[[0,88],[63,91],[87,97],[127,107],[154,119],[175,124],[214,139],[235,150],[235,162],[0,162]],'hill',.732,[-.35,-.45],23,hill);
  terrain(back,[[0,110],[62,104],[88,108],[128,124],[154,135],[170,140],[192,153],[215,162],[0,164]],'hill',.711,[.28,-.63],36,hill);
  for(const [x,y,w,h,wall] of [[121,124,19,15,0xc3aa8d],[143,136,15,12,0xafa48c],
    [157,133,22,16,0xc0a68c],[182,142,12,10,0xc3b5a0],[196,145,9,8,0xb4a590]]) {
    colorRect(back,x,y,w,h,wall,.701);
    face(back,[[x-2,y+1],[x+Math.round(w*.45),y-6],[x+w+3,y+1]],'roof',.694,{body:2,form:plane(.12,-.54)});
    colorRect(back,x+3,y+4,2,4,0x727478,.688);
    colorRect(back,x+w-5,y+4,2,4,0x757c7a,.688);
  }
  pines(back,[[103,125,16,0x586255],[146,133,20,0x5d6656],[154,136,14,0x68745e],
    [177,144,18,0x535d52],[187,147,13,0x647460],[225,156,19,0x576556],
    [234,157,12,0x677d6b],[360,151,15,0x617060],[372,153,19,0x526357]],.678);
  return back;
}

const cottageFront={
  windows:[{x:42,y:125},{x:113,y:125}],
  bounds:{left:20,top:55,right:154,bottom:170},
};
const paneOffsets=[[2,2],[11,2],[2,11],[11,11]];

function cottage(buf) {
  const front=plane(0,.1,[30,107],[1,0,0,1]);
  const roof=plane(0,-.65,[42,75],[1,0,0,1]);
  surface(buf,shapeRect(30,108,114,54),'wall',.493,{
    form:front,occ:OCC_CAST,grain:{kind:'marks',cell:[18,13]},wear:.17,
  });

  face(buf,[[20,111],[154,111],[132,74],[42,74]],'roof',.449,{
    form:formRidged(roof,{along:'v',period:6,profile:'saw',tilt:.22,depth:0}),
    occ:OCC_CAST,grain:{kind:'tiles',cell:[9,6]},light:{gloss:.22},wear:.34,
  });
  for(let row=0;row<6;row++) {
    const y=79+row*5;
    const left=40-row*3,right=134+row*3;
    detail(buf,.44,0x9f4d38,[[left,y],[right,y]],1,[0,-.52]);
    for(let x=left+5+(row%2)*4;x<right-3;x+=9) {
      detail(buf,.436,0xc77653,[[x,y-2],[x+4,y-2]],1,[0,-.66]);
    }
  }
  detail(buf,.433,0x804936,[[42,74],[132,74]],2,[0,-.66]);
  detail(buf,.428,0x654234,[[20,111],[154,111]],4,[0,.42]);
  detail(buf,.425,0xbd7953,[[20,109],[154,109]],1,[0,-.61]);
  detail(buf,.422,0xa26647,[[25,112],[149,112]],1,[0,.28]);
  surface(buf,shapeRect(57,57,13,21),'roof',.397,{
    form:front,occ:OCC_CAST,body:2,grain:{kind:'tiles',cell:[6,4]},
  });
  surface(buf,shapeRect(55,55,17,4),'roof',.387,{form:plane(0,-.6),occ:OCC_CAST,body:3});
  detail(buf,.38,0x9f5c46,[[57,60],[70,60]],1,[0,.13]);

  // Foundation, sill line and a few exposed blocks at each front corner.
  surface(buf,shapeRect(29,153,116,9),'path',.465,{
    form:front,body:2,grain:{kind:'tiles',cell:[11,5]},wear:.26,
  });
  detail(buf,.46,0xa79a7e,[[30,153],[143,153]],1,[0,-.29]);
  for(const x of [30,139]) {
    for(let i=0;i<5;i++) {
      surface(buf,shapeRect(x,116+i*7,i%2===0?5:4,3),'path',.478,{form:front,body:3,wear:.17});
    }
  }
  detail(buf,.451,0x7b5a42,[[26,114],[26,157],[23,159]],2,[0,.12]);

  for(const {x,y} of cottageFront.windows) {
    surface(buf,shapeRect(x-3,y-3,26,25),'path',.443,{form:front,body:3,wear:.08});
    surface(buf,shapeRect(x,y,20,19),'wood',.438,{form:front,body:1});
    for(const [dx,dy] of paneOffsets) {
      surface(buf,shapeRect(x+dx,y+dy,7,6),'pane',.434,{
        form:front,body:dy===2?3:1,wear:0,light:{gloss:.43},
      });
    }
    detail(buf,.414,0x9b8870,[[x+1,y+8],[x+18,y+8]],1,[0,-.36]);
    detail(buf,.413,0xb3a17b,[[x+9,y+1],[x+9,y+17]],1,[0,-.32]);
    detail(buf,.412,0x9b8870,[[x+1,y],[x+18,y]],1,[0,-.31]);
    detail(buf,.41,0xb8af9c,[[x-3,y+19],[x+22,y+19]],2,[0,-.65]);
    detail(buf,.411,0x83705b,[[x-3,y+21],[x+22,y+21]],1,[0,.36]);
  }

  // The dark reveal and both door panels stay legible when the lamps come on.
  const door=shapeRect(76,122,24,40);
  surface(buf,door,'path',.445,{form:front,body:3,wear:.15});
  surface(buf,shapeRect(78,124,20,38),'wood',.439,{form:front,body:0,wear:.07});
  surface(buf,shapeRect(80,125,16,36),'wood',.428,{
    form:front,body:3,grain:{kind:'boards',cell:[5,14]},wear:.14,
  });
  for(const [y,h] of [[129,12],[145,12]]) {
    surface(buf,shapeRect(82,y,12,h),'wood',.42,{form:front,body:2,wear:.05});
    detail(buf,.415,0xa17b52,[[82,y+h-1],[93,y+h-1]],1,[0,-.35]);
    detail(buf,.415,0x695242,[[82,y],[93,y]],1,[0,.18]);
  }
  colorRect(buf,92,143,2,2,0xd6ac64,.406);
  colorRect(buf,92,145,1,1,0x716046,.405);
  surface(buf,shapeRect(73,161,31,3),'path',.416,{form:plane(0,-.54),body:4});
  surface(buf,shapeRect(70,165,37,3),'path',.417,{form:plane(0,-.48),body:3});
  detail(buf,.409,0xb4a389,[[73,164],[103,164]],1,[0,.34]);
  detail(buf,.409,0x9b907f,[[70,168],[106,168]],1,[0,.32]);


  for(const [x,y] of [[39,159],[134,158]]) {
    face(buf,[[x-3,y-2],[x+4,y-2],[x+3,y+3],[x-2,y+3]],'roof',.424,{
      form:plane(.03,.19),body:2,
    });
    detail(buf,.414,0x69814c,[[x-3,y-6],[x,y-2],[x+1,y-7],[x+4,y-5]],1,[0,-.48]);
  }
}

function nearYard(buf,stage) {
  face(buf,[[0,158],[43,151],[107,155],[153,151],[176,151],[214,154],[254,148],[290,151],[323,149],[384,151],[384,216],[0,216]],
    'grass',.549,{ramp:stage.grass,form:plane(.08,-.59,[94,168],[1,.01,-.27,.53]),grain:{kind:'clumps',cell:[20,13]}});
  face(buf,[[0,203],[27,199],[62,203],[89,201],[126,205],[145,209],[182,208],[211,211],[262,206],[281,209],[321,208],[345,204],[384,204],[384,216],[0,216]],
    'earth',.449,{form:plane(.07,.38),grain:{kind:'streaks',cell:[23,8]},body:3});
  for(const [x,y,rx,ry,s] of [[28,182,14,7,3],[50,162,21,7,2],[110,192,22,5,2],
    [161,158,21,7,3],[219,190,23,7,4],[256,168,16,5,3],[355,181,17,7,3]]) {
    surface(buf,shapeEllipse(x,y,rx,ry),'grass',.536,{ramp:stage.grass,form:plane(.08,-.6),body:s,
      grain:{kind:'clumps',cell:[10,6]},seed:x});
  }
  for(const [i,x,y,w] of [[0,75,174,22],[1,95,168,22],[2,117,172,25],[3,141,173,19],
    [4,161,171,25],[5,185,174,23],[6,208,176,24],[7,232,173,19],[8,250,176,24],
    [9,275,174,22],[10,295,178,18]]) {
    stone(buf,[[x,y+5],[x+5,y],[x+w-3,y-1],[x+w,y+3],[x+w-4,y+7],[x+3,y+8]],i);
  }
  for(const [x,y] of [[18,181],[35,195],[45,176],[145,195],[154,186],[236,192],[272,201],[356,193],[365,180]]) {
    detail(buf,.427,0xc8b680,[[x-2,y+1],[x,y],[x+2,y]],1,[.11,-.35]);
  }
  for (let i=0;i<16;i++) {
    const x=i*25-4,y=201+Math.floor((Math.sin(i*.9)+1)*3),w=19+i%5;
    face(buf,[[x,y],[x+w,y-1],[x+w+3,y+5],[x+w,y+10],[x+2,y+11]],
      'path',.429,{form:plane(i%2?.26:-.19,-.25),body:1+i%2,grain:{kind:'marks',cell:[10,8]},seed:800+i});
    detail(buf,.417,0x818071,[[x+2,y+1],[x+w-2,y]],1,[.1,-.53]);
  }
}

function fixtures(buf) {
  for(const [x,y] of [[149,157],[160,155],[174,157],[186,157],[197,154],[209,155],[220,157],
    [233,154],[244,154],[254,152],[266,154],[350,153],[364,153],[377,151]]) {
    detail(buf,.508,0x9d8767,[[x,y-11],[x,y+1]],2,[.08,-.25]);
    if(x!==266&&x!==377) detail(buf,.504,0xa8916f,[[x,y-8],[x+11,y-7]],2,[.08,-.41]);
  }
  detail(buf,.435,0x5f5040,[[153,164],[151,172]],2,[-.23,.11]);
  detail(buf,.435,0x6e5841,[[173,164],[174,171]],2,[-.23,.11]);
  face(buf,[[151,158],[172,158],[175,163],[153,163]],'wood',.428,{form:plane(.22,-.7),body:4});
  detail(buf,.424,0xa57b52,[[153,153],[174,154]],3,[-.18,-.21]);
  detail(buf,.421,0xbb955f,[[152,160],[172,161]],1,[.21,-.5]);
  detail(buf,.405,0x63533e,[[220,163],[220,144]],2,[-.35,.05]);
  face(buf,[[216,144],[216,138],[220,135],[225,140],[224,145]],'metal',.395,{form:plane(-.21,-.31),body:3});
  detail(buf,.39,0x9b865e,[[216,139],[220,135],[225,139]],1,[-.18,-.64]);
  detail(buf,.386,0x8f805c,[[219,142],[222,142]],2,[-.12,-.2]);

  const opening=outline([[322,183],[322,173],[325,170],[329,171],[332,175],[332,185]]);
  face(buf,[[314,166],[336,167],[336,188],[314,186]],'wood',.365,
    {form:plane(-.38,.09),occ:OCC_CAST,body:3,grain:{kind:'boards',cell:[6,13]}});
  face(buf,[[336,167],[351,159],[351,182],[336,188]],'wood',.351,
    {form:plane(.64,.2,[336,167],[.85,-.42,0,1]),occ:OCC_CAST,grain:{kind:'boards',cell:[5,13]}});
  face(buf,[[310,167],[323,151],[349,154],[354,160],[337,170]],'roof',.335,
    {form:plane(.13,-.7),occ:OCC_CAST,grain:{kind:'tiles',cell:[6,5]},body:2});
  detail(buf,.329,0xb07052,[[309,167],[336,170],[354,160]],2,[.18,-.57]);
  for(let y=170;y<186;y++) for(let x=322;x<333;x++) {
    if(opening.m[(y-opening.y)*opening.w+x-opening.x]) buf.erase(x,y);
  }
  surface(buf,opening,'bark',.395,{form:plane(.01,.3),body:0,wear:0});
  detail(buf,.348,0xa77450,[[321,185],[321,174],[325,169],[330,171],[333,175],[333,186]],1,[-.18,.05]);
  surface(buf,shapeEllipse(305,188,6,3),'pane',.332,{form:plane(.06,-.5),body:3,light:{gloss:.55}});
  detail(buf,.324,0xb6b8ae,[[302,188],[305,186],[308,187]],1,[.13,-.38]);
}

function roundedWindow() {
  const mask=new Uint8Array(W*H).fill(1);
  for(let y=0;y<6;y++) for(let x=0;x<6-y;x++) {
    mask[y*W+x]=mask[y*W+(W-1-x)]=0;
    mask[(H-1-y)*W+x]=mask[(H-1-y)*W+(W-1-x)]=0;
  }
  return mask;
}

export function buildCourtyard(stage=seasons[seasonIndex()]) {
  const back=farPlanes(stage), yard=new PixelBuf(W,H), canopy=new PixelBuf(120,146);
  nearYard(yard,stage);
  plantGarden(yard,stage);
  cottage(yard);
  fixtures(yard);
  seasonTree(canopy,stage);
  bakeOcclusion(yard,{reach:4,gap:4,contact:.71,crevice:.39,levels:3});
  const mask=roundedWindow();
  return {body:mask,rim:mask,layers:[
    back.toLayer('shore',.79,[.7,.7]),
    yard.toLayer('courtyard',.52,[1,1]),
    canopy.toLayer('tree',.47,[1,1],233,41),
  ]};
}

const cloudRuns=[
  [[46,62],[33,72],[24,77],[18,88],[6,96],[0,100],[14,76]],
  [[16,36],[10,46],[7,66],[1,77],[0,90],[12,100],[23,83]],
  [[51,67],[40,78],[30,81],[9,93],[1,98],[0,100],[5,88]],
];
const cloudGroups=[
  [-12,21,78,15,1],[89,14,90,14,2],[202,26,99,25,0],[331,15,76,13,1],
  [38,51,84,10,2],[154,60,90,12,1],[283,53,85,15,2],[363,77,71,8,0],
];
export function shadeSky(env,sky,dusk,overcast,night,galaxy=0) {
  const horizon=hexToLinear(sky[1]), top=hexToLinear(sky[0]);
  const atmosphere=(day,warm,cool)=>hexToLinear(mix(mix(day,warm,dusk),cool,night));
  return {
    ...env, sky:{top,bottom:horizon},
    ...(galaxy>=1 ? {palette:nebulaPalette} :
      galaxy>0 ? {paletteB:nebulaPalette,paletteMix:galaxy} : {}),
    ambient:{...env.ambient,bg1:atmosphere(0x97a3a0,0xbf9b8b,0x354472),
      bg2:atmosphere(0xa7b0b4,0xd8a992,0x455482),bg3:atmosphere(0xb6b2b5,0xf5b099,0x635c91)},
    fog:{start:.56,density:.72+overcast*.27,near:atmosphere(0x9eacb4,0xdc9e86,0x202b53),
      far:atmosphere(0xc1c1c1,0xf3b495,0x484678),form:.25},
    grade:{...env.grade,dither:.01},
  };
}

const lakeBand=[.78,.79];
const sunX=234;

function drawClouds(fx,sky,dusk,weather,t,night,galaxy) {
  const {travel,cover,rain}=weather;
  const volume=Math.max(0,(cover-.48)/.52);
  const thickness=1-galaxy*(1-volume)*.82;
  const underside=mix(sky[3],0xa56772,dusk*.31);
  const top=mix(sky[2],sky[1],.31+dusk*.32);
  fx.style({z:.954,blend:'alpha',lit:false,air:true});
  for(const [x,y,w,h] of [[-14,32,69,3],[131,17,81,3],[296,37,79,3],[241,67,120,2],[73,78,93,3]]) {
    const vx=Math.floor(wrap(x+travel*.33+128,536)-128);
    const cy=y+Math.round(cover*4);
    fx.rect(vx,cy,w,h,sky[2],(.36+cover*.19)*thickness);
    fx.rect(vx+Math.floor(w*.28),cy-1,Math.floor(w*.83),1,top,.48*thickness);
  }
  if(volume>.02) {
    fx.veilStyle({levels:3,cell:[57,16],grain:.74,edge:.51,dither:.18,core:.48,seed:51});
    fx.veilRect(-45,22,W+90,78,sky[3],volume*.84,travel*.52,-rain*5);
    fx.veilStyle({cell:[46,11],seed:98,core:.18});
    fx.veilRect(-30,58,W+60,48,sky[2],volume*.62,travel*.37,0);
  }
  fx.style({z:.946});
  cloudGroups.forEach(([x,y,w,h,profile],i)=>{
    const vx=Math.floor(wrap(x+travel*(i<4?1:.64)+148,528)-148);
    const phase=t*(.36+weather.speed*.36)+i*3.7;
    const cy=y+Math.round(cover*(i<4?5:10)+2*Math.sin(phase));
    const span=w*(.78+cover*.32+.08*Math.sin(phase*.7)), height=h*(.7+cover*.56+.15*Math.cos(phase));
    const density=(.65+cover*.33)*(1-night*.53*(1-volume))*thickness;
    const bright=mix(top,sky[2],volume*.7);
    const rim=mix(mix(0xfff7df,0xffdf8b,dusk),0x98bbdf,night);
    // The low deck grows new turrets and erodes along its lit upper edge.
    for(let j=0;j<4;j++) {
      const a=phase+j*2.3;
      const radius=Math.round(height*(.26+.11*Math.sin(a))*(j===2?1.5:1));
      const center=vx+Math.round(span*(.23+j*.16)+3*Math.sin(a*.61));
      const base=cy+Math.round(height*(j===2?.32:.56));
      for(let k=0;k<4;k++) {
        const r=Math.round(radius*(.65+k*.42));
        const yy=base-radius+Math.round(k*radius/4);
        fx.rect(center-r,yy,2*r,Math.ceil(radius/4),k?bright:rim,density*(k?.8:.62)*(1-volume*.55));
      }
    }
    cloudRuns[profile].forEach(([left,right],row)=>{
      const l=vx+Math.round(span*left/100+3*Math.sin(phase+row*.57));
      const r=vx+Math.round(span*right/100+4*Math.cos(phase+row*.42));
      const y0=cy+Math.round(height*row/7), y1=cy+Math.round(height*(row+1)/7);
      if(y1<=y0) return;
      const tone=row<2?bright:row<5?sky[2]:underside;
      fx.rect(l,y0,r-l,y1-y0,tone,density*(row===6?.65:1));
      if(dusk>.15 && row===4) fx.rect(l+Math.floor((r-l)*.12),y1-1,Math.floor((r-l)*.55),1,top,.53*dusk);
    });
  });
}

// A low, broken wooded shore. Keep the sun's opening at x=234 unobstructed.
const farBank=Array.from({length:120},(_,i)=>{
  const x=144+i*2;
  const y=Math.round(x<219?108+(x-144)/75:x<338?109-(x-219)/30:105+(x-338)/46);
  const land=Math.max(0,1-Math.abs(x-179)/45,1-Math.abs(x-281)/32,1-Math.abs(x-369)/40);
  const trees=Math.max(0,Math.sin(i*13.8)+.45*Math.sin(i*1.17));
  const h=Math.round(land*(4+trees*3));
  return {x,y,h};
});
function waterline(fx,t,weather,dusk,night) {
  const shade=mix(mix(0x486975,0x935f59,dusk),0x151f3e,night);
  const foam=mix(mix(0xd0eeec,0xffd995,dusk),0x7998c5,night);
  fx.style({z:.801,on:null,air:true,blend:'alpha',lit:false});
  for(const {x,y,h} of farBank) {
    fx.rect(x,y-h-1,2,h+2,shade,h?.78:.48);
    if(h>=4) fx.rect(x,y-h-2,1,3,shade,.67);
  }
  fx.style({z:.773,on:lakeBand});
  for(const {x,y,h} of farBank) {
    if(h>1) {
      const shift=Math.round((1+weather.speed*2)*Math.sin(t*1.8+x*.21));
      fx.rect(x,y,2,2,shade,.66);
      fx.rect(x+shift,y+2,2,h-1,shade,.41);
    }
    if(x%10===0) fx.rect(x,y+1,6,1,foam,.38+.18*Math.sin(t+x));
  }
}

function drawLake(fx,t,sky,dusk,muted,weather,night,galaxy,skyIndex) {
  const {speed,travel,rain}=weather;
  const shimmer=Math.floor(t*4);
  fx.style({z:.775,on:lakeBand,blend:'alpha',lit:false,air:true});
  const deep=mix(mix(0x338099,0x895f68,dusk),0x182a51,night);
  const shallow=mix(mix(0x84c2cc,0xf7b878,dusk),0x334870,night);
  for(let j=0;j<14;j++)
    fx.rect(139,105+j*4,245,4,mix(shallow,deep,Math.min(1,j/9)),(.63-.19*muted)*(1-night*.59));
  fx.mirrorStyle({row:1,jitter:1+speed*3,gap:.32+speed*.38,stretch:1.7,src:[.849,.92],
    fade:.7,seed:7,smear:2});
  fx.mirror(143,108,241,34,108,mix(0x7bafbc,0xd9ac92,dusk),.32-muted*.09,shimmer);
  waterline(fx,t,weather,dusk,night);
  fx.style({z:.771,air:false});
  const crest=mix(mix(0xd2f6fa,0xffda9c,dusk),0x6585b7,night);
  const trough=mix(deep,0x142f49,.53);
  for(let i=0;i<102;i++) {
    const y=110+(i*29)%49;
    const distance=y-108;
    const x=146+Math.floor(wrap(i*71+travel*(.22+distance/100)+shimmer*.4,238));
    const wave=Math.sin(t*(1.4+speed)+i*2.71)*.5+.5;
    const width=2+i%5+Math.round(distance*(.08+speed*.13));
    const alpha=(.22+wave*.43)*(1-muted*.2)*(1-dusk*.29)*(1-night*.57);
    fx.rect(x,y,width,1,i%3===0 ? trough : crest,alpha);
    if(speed>.56 && i%4===0) fx.rect(x+3,y+1,width*.72,1,sky[3],alpha*.67);
  }
  if(dusk>.025) {
    for(let i=0;i<35;i++) {
      const d=(i*17)%47, y=109+d;
      const wave=Math.sin(t*(2.1+speed)+i*2.7);
      const x=sunX+Math.round(Math.sin(i*1.92)*(4+d*.56)+wave*(1+speed*4));
      const width=2+Math.round((.17+speed*.10)*d)+(i%4);
      const alpha=dusk*(1-d*.013)*(.37+.27*wave);
      fx.rect(x-Math.floor(width*.5),y,width,1,i%4===0?0xffe5ab:0xf6c68b,alpha);
    }
  }
  if(rain>.06) {
    for(let i=0;i<18;i++) {
      const age=wrap(t*.53+i*.371,1);
      const x=160+(i*61+Math.floor(t*.53+i*.371)*59)%214;
      const y=113+i*13%44;
      fx.ring(x,y,1+Math.floor(age*6),1,crest,rain*(1-age)*.74,.32);
    }
  }
  lakeLights(fx,t,weather,night,dusk,galaxy,skyIndex);
  fx.style({on:null});
}

export function drawSky(renderer,t,sky,dusk,muted,weather,elevation,night,galaxy,skyIndex,life) {
  const fx=renderer.fx;
  heavens(fx,t,weather,night,dusk,galaxy,skyIndex,life.dream);
  drawDream(renderer,life.dream,life.wind,'sky');
  if(dusk>.025) {
    const sunY=Math.round(107-Math.max(0,elevation-5)*.76);
    fx.style({z:.963,blend:'alpha',lit:false});
    fx.glow(sunX,sunY,32,0xffbe87,dusk*.37,1.6);
    fx.circle(sunX,sunY,14,0xffe8ae,dusk);
    fx.rect(sunX-10,sunY+5,21,2,0xf4ba85,dusk*.53);
  }
  drawClouds(fx,sky,dusk,weather,t,night,galaxy);
  drawLake(fx,t,sky,dusk,muted,weather,night,galaxy,skyIndex);
  shoreline(fx,life,weather);
  drawDream(renderer,life.dream,life.wind,'near');

  const mist=Math.min(.85,weather.fog+Math.max(0,weather.cover-.58)*.53+weather.rain*.18);
  if(mist>.015 || dusk>.07) {
    const drift=weather.travel;
    const haze=mix(sky[1],sky[4],.24);
    fx.style({z:.834,air:true});
    fx.veilStyle({levels:3,cell:[44,10],grain:.83,edge:.62,dither:.22,seed:27,core:.13});
    fx.veilRect(-26,75,W+52,63,haze,mist*.76+dusk*.14,drift*.47,0);
    fx.style({z:.749});
    fx.veilStyle({cell:[52,9],seed:71,core:.09});
    fx.veilRect(106,103,324,16,haze,mist*.4+dusk*.08,drift*.71,0);
  }
  fx.style({z:.871,air:true});
  for(let i=0;i<3;i++) {
    const x=wrap(63+i*17+Math.floor(t*7.4),W+20)-10, y=45+i*4+Math.floor(Math.sin(t+i)*2);
    const v=Math.floor((t+i)*4)%2 ? 1 : -1;
    const opacity=(.77-muted*.46)*(1-weather.rain*.94)*(1-night);
    fx.line(x-2,y+v,x,y,1,0x5a5360,opacity);
    fx.line(x,y,x+3,y+v,1,0x5a5360,opacity);
  }
  fx.style({air:false});
}

export function lamps(renderer,strength,porch,post,amber,warm,t,weather,life) {
  cottageLife(renderer,life,weather,porch,cottageFront,paneOffsets);
  if(Math.max(...life.rooms,porch,post,life.open||0)<.004) return;
  for(const [i,{x}] of cottageFront.windows.entries()) {
    if(life.rooms[i]<.004) continue;
    renderer.addLight({x:x+10,y:163,color:warm,intensity:life.rooms[i]*.68,radius:28,
      kind:'point',soft:true,aspect:.59,gi:.48,name:'window '+x});
  }
  renderer.addLight({x:92+(life.lampX-105)*2,y:169+life.lampY-133,color:amber,intensity:porch*.78+(life.open||0)*.8,radius:25,
    kind:'point',soft:true,aspect:.71,gi:.42,name:'porch'});
  renderer.addLight({x:220,y:158,color:amber,intensity:post*1.17,radius:29,
    kind:'point',aspect:.73,gi:.46,name:'path lamp'});
  const b=renderer.batch;
  if(post>.004) {
    b.style({z:.381,occ:0,shade:'flat',emis:Math.round(post*110)});
    b.rect(218,140,5,4,0xd89d65);
    const {fx}=renderer;
    const visibility=post*(1-Math.max(weather.rain,weather.snow))*(1-weather.speed*.65);
    fx.style({z:.382,blend:'add',lit:false});
    fx.glow(220,142,14,0xfac288,post*(.17+weather.fog*.12),1.9);
    fx.style({air:true});
    for(let i=0;i<7 && visibility>.06;i++) {
      const orbit=t*(.33+i*.07)+i*2.31;
      const pulse=Math.max(0,Math.sin(orbit*2.7+i))**2;
      const x=220+Math.round(Math.sin(orbit)*((i+3)*2.4)+weather.direction*weather.speed*4);
      const y=147+Math.round(Math.cos(orbit*1.51)*(6+i*.74));
      fx.pixel(x,y,0xffdb9f,pulse*visibility*.83);
    }
    fx.style({air:false});
  }
}

export function cottageCovers(x,y) {
  const {left,top,right,bottom}=cottageFront.bounds;
  return x>=left && x<=right && y>=top && y<=bottom;
}

export const points={exterior:{x:0,y:0},notch:{x:383,y:0},ground:{x:244,y:190}};
export const subjects=[
  ['roof',20,54,134,59],['house',29,111,116,57],['lake',183,105,185,46],
  ['tree',250,80,89,95],['path',75,164,238,37],['kennel',309,151,45,39],
];
