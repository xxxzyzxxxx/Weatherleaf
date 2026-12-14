import {createGarden} from './garden.js';
const {round,sin,cos,PI}=Math;
const clamp=x=>Math.min(1,Math.max(0,x));
const zones=[
  ['flowers',12,158,69,184],
  ['left',39,121,65,149],['right',112,121,137,149],
  ['door',75,121,99,163],['porch',99,120,112,145],
  ['post',212,133,229,164],['chime',26,111,39,136],
  ['bench',147,150,179,174],['chimney',52,52,74,76],
  ['lake',192,110,257,133],['lake',344,109,383,136],
];
const duration={left:90,right:90,post:90,porch:90,door:5,chime:3,bench:9,chimney:5,lake:3,tree:5};
export function fixtureAt({x,y}) {
  if((x>=239&&x<270&&y>=125&&y<158&&y>=123+Math.abs(x-254)*.8)||
     (x>=251&&x<258&&y>=158&&y<169)) return 'birdhouse';
  if(((x-298)/45)**2+((y-119)/37)**2<1) return 'tree';
  return zones.find(([,l,t,r,b])=>x>=l&&x<r&&y>=t&&y<b)?.[0];
}

export function createFixtures(){
  const garden=createGarden();
  const active=new Map();
  function tap(p,t) {
    const id=fixtureAt(p);
    if(!id) return;
    if(garden.tap(id,t)) return id;
    const prior=active.get(id);
    if(prior && duration[id]===90 && t-prior.start<90) active.delete(id);
    else active.set(id,{start:t,x:round(p.x),y:round(p.y)});
    return id;
  }
  function apply(a,porch,post) {
    garden.update(a);
    a.porch=porch;a.post=post;
    const lamps={left:a.rooms[0],right:a.rooms[1],porch,post};
    for(const [id,state] of active) {
      const dt=a.t-state.start;
      if(dt<0||dt>=duration[id]) {active.delete(id);continue;}
      if(Object.hasOwn(lamps,id)) {
        state.value??=lamps[id]>.4?0:1;
        const k=clamp((90-dt)/2);
        lamps[id]+=(state.value-lamps[id])*k;
      }
      if(id==='chime') a.chimeSwing=sin(dt*15)*2.6*(1-dt/3)**2;
      if(id==='door') a.open=clamp(dt*2.8)*clamp((5-dt)*2);
    }
    a.rooms=[lamps.left,lamps.right];
    a.porch=lamps.porch;a.post=lamps.post;
  }
  function draw(renderer,a) {
    garden.draw(renderer,a);
    const f=renderer.fx;
    for(const [id,state] of active) {
      const t=a.t-state.start;
      f.style({z:.33,on:null,air:true,lit:false,blend:'alpha'});
      if(id==='door') doorway(renderer,a.open);
      if(id==='bench') birds(f,t);
      if(id==='lake') splash(f,state.x,state.y,t);
      if(id==='chimney') smokeHeart(f,t,a.wind);
      if(id==='tree') leaves(f,t,a);
      if(id==='chime') for(let i=0;i<3;i++) {
        const u=(t-i*.36)/2;
        if(u<0||u>1) continue;
        const x=round(35+i*5+sin(u*7)*4),y=round(116-24*u),k=1-u*u;
        f.ellipse(x,y,2,1,0xffdc80,k);
        f.rect(x+1,y-6,1,6,0xfff5bf,k);
        f.rect(x+2,y-6,3,2,0xffdb77,k);
      }
      f.style({air:false,on:null,blend:'alpha'});
    }
  }
  return {tap,apply,draw};
}

function doorway({batch:b,fx:f},k) {
  const gap=round(13*k);
  if(!gap) return;
  b.style({z:.397,occ:0,shade:'flat',emis:0});
  b.rect(80,125,16,36,0x673e31);
  b.rect(81,126,14,34,0x98583d);
  b.rect(95-gap,125,2,36,0x4d3430);
  b.rect(92-gap,143,2,2,0xf9c761);
  b.style({z:.393,emis:85});
  b.rect(96-gap,125,gap,36,0xffbc69);
  b.rect(96-gap,151,gap,10,0xffdd8e);
  if(gap>8) {
    b.style({emis:0});
    b.rect(91,136,4,8,0x916044);
    b.rect(92,137,2,5,0xffdfa1);
    b.rect(89,150,7,2,0x885239);
    b.rect(90,151,1,6,0x885239);
    b.rect(91,147,4,3,0xc76849);
    b.rect(92,144,1,3,0x588243);
  }
  f.style({blend:'add'});
  f.glow(92,154,20,0xffae50,k*.43,2);
  for(let i=0;i<16;i++) f.rect(96-gap-round(i*.65),161+i,gap+i,1,0xffbd62,k*.49*(1-i/16));
}

function birds(f,t) {
  for(let i=0;i<5;i++) f.rect(151+i*5,157,2,1,0xffdc8b,clamp(7-t-i*.5));
  for(let i=0;i<2;i++) {
    const fly=clamp(1-(t-i*.62)/1.8)+clamp((t-6+i*.44)/2.2);
    const d=i?1:-1,x=round(163+d*(7+fly*90)),y=round(157-96*fly-14*sin(fly*PI));
    const peck=fly?0:round(3*Math.max(0,sin(t*6+i)));
    const k=clamp((1-fly)*5);
    f.line(x,y-3,x+d*8,y-5,2,0x393348,k);
    f.ellipse(x,y-3,5,3,i?0x76aabb:0xe29556,k);
    f.rect(x-d*3-2,y-9+peck,5,5,0x474052,k);
    f.pixel(x-d*4,y-8+peck,0xffefd1,k);
    f.rect(x-d*6-1,y-6+peck,2,1,0xffbe60,k);
    f.line(x,y-4,x+d*4,y-5+(fly?round(sin(t*22)*6):0),2,0x595175,k);
  }
}

function splash(f,x,y,t) {
  f.style({z:.743,on:[.78,.79]});
  for(const start of [0,.24,.53,1.03]) {
    const u=(t-start)/1.92;
    if(u>=0&&u<1) f.ring(x,y,1+round(32*u),1,0xf1ffff,1-u,.35);
  }
  f.style({on:null});
  if(t<.85) {
    const u=t/.85,px=x+round(20*u-10),py=y-round(17*sin(u*PI));
    f.ellipse(px,py,5,2,0xff994a,1);
    f.line(px-4,py,px-8,py+round(4*cos(PI*u)),2,0xffdb84,1);
    f.pixel(px+3,py,0x36324a,1);
  }
  for(let i=0;i<12;i++) {
    const u=t-.78-i*.025;
    if(u>0&&u<.8) f.pixel(x+10+round(u*(i-6)*4),y-round((4+i%5)*sin(u*PI/.8)),0xffffff,1);
  }
}

function smokeHeart(f,t,wind) {
  const k=clamp(t*2)*clamp((5-t)/2);
  for(let i=0;i<35;i++) {
    const v=i*2*PI/35,r=clamp(t*.9)*(.66+t*.13);
    const x=63+wind*t*7+r*15*sin(v)**3;
    const y=51-t*8-r*(12*cos(v)-5*cos(2*v)-2*cos(3*v));
    f.circle(round(x),round(y),2,0xffd6cb,k*.56);
  }
}

function leaves(f,t,a) {
  const colors=[[0xffc5d5,0xffebdc],[0xade26c,0xffde7a],[0xff8749,0xffcc52],[0xc4e7ff,0xffffff]][a.season];
  for(let i=0;i<40;i++) {
    const u=(t-i%9*.13)/(2.5+i%7*.21);
    if(u<0||u>1) continue;
    const x=round(298+sin(i*43)*31+u*a.wind*60+sin(10*u+i)*8);
    const y=round(112+cos(i*17)*19+u*70-14*sin(PI*u));
    const k=clamp((1-u)*4);
    f.line(x,y,x+round(2*cos(i+u*13)),y+1,2,colors[i%2],k);
  }
}
