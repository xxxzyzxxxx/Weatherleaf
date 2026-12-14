
import {
  PixelBuf, OCC_CAST, bakeOcclusion, setFrame, shapePoly, shapeRect, shapeEllipse,
  formFlat, formPlane, formRound, formRidged, formBevel, paintSurface, patternOf,
  rampFrom, buildPalette, paletteBudget, createReflection,
} from './engine/pixelcore.js';

export const SIZE = 240;
setFrame(SIZE, SIZE);

const paletteSpec = {
  colors: [0x221e22, 0x151820, 0x432f27, 0xf6db9b, 0xfff1cf, 0xfdf4e3],
  ramps: [
    rampFrom([0x151821, 0x2a3344, 0x535f70, 0x939da3, 0xc8cacc], 23),
    rampFrom([0x172621, 0x334930, 0x5c733d, 0x8c9f55, 0xb9b969], 23),
    rampFrom([0x1c2a30, 0x304945, 0x485d46, 0x717e59, 0x9da17a], 17),
    rampFrom([0x251c24, 0x522e30, 0x8b493b, 0xb76046, 0xdc8260, 0xf1af77], 23),
    rampFrom([0x222027, 0x4e4142, 0x887365, 0xc8b298, 0xe5d4b5, 0xfaf1d9], 25),
    rampFrom([0x212022, 0x513a2d, 0x855939, 0xb68152, 0xe3ae69, 0xffd18c], 22),
    rampFrom([0x172229, 0x34454e, 0x5e7d87, 0xa3b6ae, 0xd3d9b8], 15),
    rampFrom([0x313f2a, 0x676439, 0xa3944f, 0xd2b869, 0xf0da94], 13),
    rampFrom([0x2a1b2a, 0x63343b, 0x8f4e59, 0xb6757c, 0xe0a6a0], 10),
  ],
};
export const palette = buildPalette(paletteSpec);
export const paletteCount = paletteBudget(paletteSpec).count;

const paletteMaterials = {
  earth: [0x392c28, 0x644636, 0x8c6547],
  grass: [0x435734, 0x697e47, 0x919959],
  leaf: [0x33482e, 0x5c7542, 0x8c9e55],
  bark: [0x47352b, 0x715340, 0x9d7552],
  roof: [0x76382f, 0xb65e45, 0xd3805b],
  wall: [0x9c8978, 0xdac6a6, 0xe7d6b8],
  path: [0x6f695b, 0xa9a393, 0xc4bda8],
  wood: [0x614032, 0x936546, 0xb98654],
  pane: [0x344655, 0x68808a, 0x9caba0],
  metal: [0x343c3c, 0x645b4b, 0x91846a],
  water: [0x3a5155, 0x657b7b, 0x8ca2a0],
};
const ramps = Object.fromEntries(Object.entries(paletteMaterials).map(([name, colors]) => [name, rampFrom(colors, 7)]));
const poly = (points) => shapePoly(points.flat());
const tilt = (nx, ny, origin = [0, 0], axes) => formPlane({ normal: [nx, ny], origin, axes });
const flat = formFlat();

function surface(buf, shape, material, z, options = {}) {
  const { form = flat, body = 3, grain, occ = 0, light, emis, wear = 0.28, seed = 19 } = options;
  paintSurface(buf, shape, form, {
    ramp: options.ramp ?? ramps[material], body, occ, wear, seed, ...(emis === undefined ? {} : { emis }),
    ...(grain ? { pattern: patternOf(grain.kind, { cell: grain.cell, seed, contrast: grain.contrast ?? 0.34 }) } : {}),
    ...(light ? { light } : {}),
  }, { z });
}

function detail(buf, z, color, points, width = 1, normal = [0, 0]) {
  buf.brush({ z, occ: 0, nx: normal[0], ny: normal[1], emis: 0, mat: 0 });
  for (let i = 1; i < points.length; i++) buf.line(...points[i - 1], ...points[i], color, width);
}

function face(buf, points, material, z, opts) {
  surface(buf, poly(points), material, z, opts);
}

function stone(buf, points, i) {
  const faceShape = poly(points);
  const z = 0.527;
  const cast = points.map(([x,y]) => [x,y+2]);
  surface(buf, poly(cast), 'path', z + .014, { body: 0, form: tilt(.1,.45) });
  surface(buf, faceShape, 'path', z, {
    form: formBevel(faceShape, { width: 2, tilt: .38 }), body: 3 + (i % 4 === 0),
    grain: { kind: 'marks', cell: [10, 8] }, light: { gloss: .18 }, seed: i + 300,
  });
}

const yardEdge = [[18,126],[25,117],[64,104],[115,91],[154,97],[195,108],[216,120],
  [222,129],[221,151],[212,163],[180,188],[146,205],[90,215],[61,203],[27,184],[20,173]];
const flagstones = [
  [[48,185],[65,179],[82,185],[78,194],[65,197],[50,191]],
  [[62,174],[69,166],[85,163],[99,171],[91,180],[76,181]],
  [[80,159],[91,154],[103,155],[111,165],[102,171],[91,163]],
  [[93,150],[108,145],[124,149],[128,157],[114,162],[104,153]],
  [[112,141],[127,136],[141,142],[140,150],[130,153],[123,146]],
  [[128,132],[140,126],[154,132],[153,139],[143,143],[134,136]],
  [[141,124],[151,119],[163,124],[164,132],[155,135],[145,131]],
];

function ground(buf) {
  face(buf, yardEdge.map(([x,y]) => [x,y + (y > 142 ? 10 : 8)]), 'earth', .573, {
    form: tilt(.22,.57), body: 3, grain: { kind: 'streaks', cell: [12,5] },
  });
  face(buf, yardEdge, 'grass', .551, {
    form: tilt(0,-.62,[90,165],[.91,.29,-.45,.46]), grain: { kind: 'clumps', cell: [17,14] },
    light: { gloss: .08 },
  });
  const patches = [
    [38,143,13,7], [49,155,15,10], [64,137,12,4], [103,117,12,6], [171,141,18,5],
    [113,182,18,8], [194,158,11,7], [129,193,16,7], [84,203,8,5], [167,184,14,7],
  ];
  patches.forEach(([x,y,rx,ry],i) => {
    surface(buf, shapeEllipse(x,y,rx,ry), 'grass', .541, {
      body: i % 3 === 0 ? 4 : 2, form: tilt(0,-.6), grain: {kind:'clumps',cell:[8,5]}, seed: 60+i,
    });
  });
  flagstones.forEach((p,i) => stone(buf,p,i));
  face(buf, [[76,156],[81,152],[89,153],[91,157],[85,160],[79,160]], 'water', .512, {
    form: tilt(.05,-.51), body: 2, light: { reflect: .82, gloss: .8, receive: .65 },
  });
  detail(buf,.505,0x89999a,[[77,156],[82,154],[86,154]],1,[.12,-.6]);
  for (const [x,y] of [[33,149],[37,171],[46,176],[50,165],[48,134],[66,153],[74,138],[98,137],
    [105,174],[101,192],[115,200],[132,188],[143,185],[155,193],[208,147],[211,137],[188,163],
    [165,173],[189,172],[67,194],[82,201],[30,158],[100,123],[122,126],[155,145]]) {
    const hue = x % 2 ? 0x536d3a : 0x829650;
    detail(buf,.448,hue,[[x-2,y-3],[x,y],[x+1,y-5]],1,[.18,-.49]);
    detail(buf,.444,0x6d8147,[[x,y],[x+3,y-2]],1,[.15,-.62]);
  }
  for (const [x,y] of [[31,167],[38,173],[44,178],[116,186],[121,192],[126,189],[159,181],[164,177]]) {
    detail(buf,.438,0xb9ac72,[[x,y],[x+1,y-1],[x+2,y]],1,[.18,-.25]);
  }
}

function fence(buf) {
  for (let i=0;i<12;i++) {
    const x=24+i*8, y=Math.round(123-i*2.55);
    surface(buf,shapeRect(x,y-12-(i%3),4,14+i%3),'wood',.677,{ body: 3+i%2, form: tilt(.29,0) });
  }
  detail(buf,.669,0x9d7a57,[[23,115],[113,86]],3,[.1,-.38]);
  detail(buf,.668,0x88654c,[[24,121],[113,92]],2,[.1,-.22]);
}

export function treeTrunk(buf) {
  face(buf,[[54,128],[62,119],[65,96],[59,78],[64,70],[73,94],[79,76],[87,74],[76,104],[76,121],[83,131],[76,132],[69,128],[61,133]],'bark',.47,{
    form: tilt(-.43,.08,[62,110],[1,.14,.2,1]), occ: OCC_CAST,
    grain:{kind:'streaks',cell:[7,13]}, body:3,
  });
  detail(buf,.465,0x94724c,[[60,127],[67,116],[67,101],[63,90]],2,[-.5,.06]);
}
export const crownMasses = [
    [46,84,20,16,2,.489], [74,62,22,19,3,.487], [91,78,17,14,3,.48],
    [53,63,19,17,4,.476], [73,82,26,20,3,.475], [43,81,20,15,4,.471],
    [88,91,16,10,2,.469], [57,98,19,10,2,.463],
    [62,72,21,15,4,.46], [81,74,17,12,4,.455], [36,75,11,8,3,.454],
    [59,59,13,10,4,.451], [55,82,14,10,4,.445],
  ];
function tree(buf) {
  treeTrunk(buf);
  crownMasses.forEach(([x,y,rx,ry,body,z],i) => {
    const shape = shapeEllipse(x,y,rx,ry);
    surface(buf,shape,'leaf',z,{
      form: formRound({of:'dome',box:[shape.x,shape.y,shape.w,shape.h],bands:4,tilt:[.64,-.32]}),
      body, grain:{kind:'clumps',cell:[10,8]}, occ:OCC_CAST, light:{transl:.3}, seed: 88+i,
    });
  });
  for (const [x,y,w] of [[27,80,3],[33,65,5],[44,59,4],[44,79,5],[54,53,5],[60,66,6],[70,59,5],
    [79,54,3],[86,65,5],[99,74,5],[94,84,4],[85,91,3],[52,89,5],[68,82,5],[75,73,5]]) {
    detail(buf,.431,0x849752,[[x,y+1],[x+2,y],[x+w,y]],1,[-.31,-.6]);
  }
}

const wallFront = [[118,83],[174,100],[174,139],[118,122]];
const wallEnd = [[174,100],[207,80],[207,119],[174,139]];
const roofNear = [[109,85],[175,105],[196,67],[132,46]];
const roofFar = [[132,46],[196,67],[215,82],[151,61]];
const pane = [[124,99],[137,103],[137,114],[124,110]];
const door = [[143,107],[157,111],[157,134],[143,130]];

function house(buf) {
  surface(buf,poly(wallFront),'wall',.489,{
    form:tilt(-.43,.15,[118,83],[.91,.28,0,1]),occ:OCC_CAST,grain:{kind:'marks',cell:[14,13]},
  });
  face(buf,[[174,100],[195,66],[207,80],[207,119],[174,139]],'wall',.47,{
    form:tilt(.52,.16,[174,100],[.86,-.51,0,1]),occ:OCC_CAST,grain:{kind:'marks',cell:[16,13]},
  });
  for (const [points,n] of [
    [[[117,118],[174,135]],[-.42,.14]], [[[174,135],[208,115]],[.52,.15]],
    [[[119,87],[119,120]],[-.4,.14]], [[[172,103],[172,136]],[-.43,.15]],
    [[[174,105],[205,86]],[.54,.14]], [[[204,85],[204,117]],[.53,.14]],
    [[[178,102],[194,71]],[.54,.14]], [[[192,85],[204,91]],[.54,.14]],
  ]) detail(buf,.459,0x866549,points,2,n);
  detail(buf,.447,0xb98253,[[116,88],[115,115],[112,120],[111,126]],2,[-.45,.1]);
  face(buf,pane,'pane',.449,{ form: tilt(-.44,.14), body:1, light:{gloss:.52} });
  detail(buf,.442,0x6f4a32,[[123,98],[138,103],[138,115],[123,111],[123,98]],2,[-.42,.11]);
  detail(buf,.438,0xb79568,[[130,101],[130,112]],1,[-.42,.13]);
  detail(buf,.436,0x977658,[[124,104],[137,108]],1,[-.42,.13]);
  detail(buf,.441,0xb1a28a,[[122,112],[139,117]],2,[.04,-.64]);
  face(buf,door,'wood',.438,{
    form:tilt(-.5,.125,[143,109],[.9,.26,0,1]),body:1,grain:{kind:'boards',cell:[5,15]},
  });
  detail(buf,.429,0x69503b,[[142,132],[142,106],[158,111],[158,134]],2,[-.4,.17]);
  detail(buf,.427,0xbd9b63,[[153,124],[155,124]],1,[-.48,.1]);

  const otherPane = [[184,103],[195,97],[195,108],[184,115]];
  face(buf,otherPane,'pane',.444,{ form:tilt(.48,.2),body:1 });
  detail(buf,.432,0x74513b,[[183,103],[196,96],[196,109],[183,116],[183,103]],2,[.5,.17]);
  detail(buf,.424,0xa68868,[[190,100],[190,112]],1,[.5,.17]);

  const nearForm = tilt(-.42,-.67,[109,85],[.91,.28,-.47,.86]);
  const farForm = tilt(.54,-.28,[132,46],[.91,.28,.78,.63]);
  for (const [points,form,z] of [[roofFar,farForm,.462],[roofNear,nearForm,.447]]) {
    face(buf,points,'roof',z,{
      form:formRidged(form,{along:'v',period:6,profile:'saw',tilt:.26,depth:0}),
      occ:OCC_CAST,grain:{kind:'tiles',cell:[9,6]},light:{gloss:.24},wear:.44,
    });
  }
  for (let col=0;col<5;col++) {
    const t=(col+1)/6;
    const x=Math.round(132+(109-132)*t), y=Math.round(46+(85-46)*t);
    detail(buf,.436,0x9a4936,[[x,y],[x+63,y+20]],1,[-.4,-.59]);
    for (let slot=0;slot<7;slot++) {
      const px=x+5+slot*8+(col%2)*3, py=y+Math.round((px-x)*.31);
      detail(buf,.431,0xc57351,[[px,py-2],[px+3,py-1]],1,[-.42,-.69]);
    }
  }
  detail(buf,.425,0xcf8259,[[131,46],[195,66]],2,[-.15,-.61]);
  detail(buf,.421,0x7c4437,[[109,86],[175,106],[215,83]],2,[-.1,.46]);
  detail(buf,.416,0xa15e44,[[175,104],[214,82]],1,[.49,-.14]);
  face(buf,[[159,59],[168,62],[168,45],[159,42]],'roof',.394,{ form:tilt(-.53,.07),occ:OCC_CAST,body:2 });
  face(buf,[[168,62],[176,57],[176,41],[168,45]],'roof',.39,{ form:tilt(.64,.05),occ:OCC_CAST,body:2 });
  face(buf,[[158,42],[165,38],[178,41],[169,46]],'roof',.38,{ form:tilt(.04,-.75),occ:OCC_CAST });
  detail(buf,.375,0x694436,[[162,42],[166,40],[173,41],[169,43]],1,[.06,.5]);

  stone(buf,[[137,132],[149,128],[164,133],[162,138],[151,142],[138,138]],4);
  face(buf,[[140,112],[152,107],[165,112],[164,116],[153,121],[139,117]],'roof',.405,{
    form:tilt(-.14,-.67),occ:OCC_CAST,body:3,
  });
  detail(buf,.397,0xac6446,[[139,117],[153,122],[165,116]],1,[.15,-.45]);
  detail(buf,.403,0x8e6242,[[139,118],[139,133]],2,[-.45,.08]);
}

function props(buf) {
  // Bench and lamp at the bend.
  detail(buf,.439,0x766040,[[43,137],[42,143]],2,[-.4,-.05]);
  detail(buf,.438,0x766040,[[64,142],[63,148]],2,[-.4,-.05]);
  face(buf,[[41,129],[62,135],[62,140],[41,134]],'wood',.435,{ form:tilt(-.3,.23),body:3 });
  face(buf,[[42,136],[49,132],[69,138],[63,142]],'wood',.425,{ form:tilt(.2,-.65),body:4 });
  detail(buf,.422,0xc6935d,[[42,135],[63,141]],1,[.1,-.62]);
  detail(buf,.416,0x524a39,[[82,153],[82,136]],2,[-.42,-.1]);
  detail(buf,.412,0x857a52,[[80,153],[84,154]],2,[.1,-.54]);
  face(buf,[[78,135],[79,130],[84,130],[86,136],[83,139],[80,138]],'metal',.405,{form:tilt(-.4,-.29),body:2});
  detail(buf,.4,0x8d7954,[[78,131],[82,127],[86,131]],1,[-.33,-.66]);
  detail(buf,.398,0x8b7f5c,[[81,133],[83,133],[83,136]],1,[-.37,-.15]);

  const front=[[164,157],[186,164],[186,182],[164,176]];
  const opening = poly([[169,175],[169,165],[172,162],[177,163],[180,167],[180,178]]);
  face(buf,front,'wood',.365,{
    form:tilt(-.49,.13,[165,157],[.95,.28,0,1]),occ:OCC_CAST,grain:{kind:'boards',cell:[5,14]},
  });
  face(buf,[[186,164],[202,155],[202,173],[186,182]],'wood',.355,{
    form:tilt(.57,.15,[186,164],[.88,-.48,0,1]),occ:OCC_CAST,grain:{kind:'boards',cell:[6,14]},
  });
  face(buf,[[160,156],[174,144],[204,151],[187,165]],'roof',.338,{
    form:tilt(-.26,-.68,[160,156],[.94,.28,-.54,.67]),occ:OCC_CAST,grain:{kind:'boards',cell:[6,8]},body:2,
  });
  detail(buf,.331,0xa86b48,[[160,157],[187,165],[204,152]],2,[.12,-.61]);
  for(let y=162;y<=179;y++) for(let x=169;x<=180;x++) {
    if(opening.m[(y-opening.y)*opening.w+x-opening.x]) buf.erase(x,y);
  }
  surface(buf,opening,'bark',.394,{
    form:tilt(-.25,.35),body:0,wear:0,
  });
  detail(buf,.349,0xbe8a56,[[168,176],[168,165],[172,161],[178,163],[181,166],[181,179]],1,[-.42,.12]);
  detail(buf,.348,0x8e5e49,[[166,177],[180,181]],2,[.11,-.62]);
  surface(buf,shapeEllipse(154,179,5,3),'pane',.345,{body:3,form:tilt(.08,-.62),light:{gloss:.62}});
  detail(buf,.337,0xc1b9a1,[[151,178],[154,177],[157,178]],1,[.05,-.55]);

  for (const [x,y,v] of [[105,131,1],[109,129,0],[203,123,1],[213,135,0],[42,155,0]]) {
    face(buf,[[x-3,y-5],[x+3,y-5],[x+2,y],[x-2,y+1]],'roof',.433,{form:tilt(-.45,.2),body:2+v});
    detail(buf,.426,0xad7757,[[x-3,y-5],[x+3,y-5]],2,[.1,-.66]);
    detail(buf,.42,0x82924e,[[x-2,y-6],[x,y-9],[x+1,y-6],[x+3,y-8]],1,[-.16,-.35]);
  }
}

function makeSilhouette(buffers) {
  const body = new Uint8Array(SIZE * SIZE);
  for (let y=0;y<SIZE;y++) for (let x=0;x<SIZE;x++) {
    body[y*SIZE+x] = buffers.some((buffer) => buffer.has(x,y)) ? 1 : 0;
  }
  const rim=body.slice();
  for (let y=1;y<SIZE-1;y++) for (let x=1;x<SIZE-1;x++) {
    const p=y*SIZE+x;
    if (body[p-1] || body[p+1] || body[p-SIZE] || body[p+SIZE]) rim[p]=1;
  }
  return {body,rim};
}

export function buildCourtyard() {
  const back = new PixelBuf(SIZE,SIZE), yard = new PixelBuf(SIZE,SIZE);
  yard.brush({z:.55,occ:0});
  fence(back);
  ground(yard);
  tree(yard);
  house(yard);
  props(yard);
  bakeOcclusion(yard,{reach:4,gap:5,contact:.74,crevice:.45,levels:3});
  return {
    ...makeSilhouette([back,yard]),
    layers:[back.toLayer('fence',.69,[.75,.75]),yard.toLayer('courtyard',.52,[1,1])],
  };
}

export function makePuddle() {
  return createReflection({
    axis:'y',line:154,x:77,y:154,w:13,h:7,on:[.497,.532],onMat:true,src:[.38,.46],
    tint:0x819694,alpha:.43,lift:0,stretch:1.9,gap:.22,jitter:1,z:.505,
  });
}

export const subjects = [
  ['tree',22,43,85,90],['roof',108,37,108,71],['wall',116,86,93,55],
  ['path',47,120,119,78],['doghouse',160,144,45,39],['lamp',76,126,11,30],['puddle',76,152,16,10],
];

export { face, detail, surface, stone, tree };
