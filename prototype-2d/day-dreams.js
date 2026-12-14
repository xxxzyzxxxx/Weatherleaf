// Daytime encounters in 384 × 216 art coordinates. Every phase follows the scene clock.
const {abs,cos,sin,PI,round,floor,sqrt}=Math;
const clamp=x=>Math.max(0,Math.min(1,x));
const wave=x=>.5+.5*sin(x);
const cream=0xfff1c9,ink=0x3a4054;
const lake=[.78,.79];

function balloons(f,{age:t,u,seed,alpha:a},wind) {
  const direction=wind<0?-1:1;
  for(const [i,offset,r,base,shadow,accent] of [
    [0,-65,8,0x428ca4,0x345676,0xb7eddc],[1,57,10,0xe49639,0xb7653f,cream],
    [2,0,16,0xce5947,0x863d43,0xffdf92]]) {
    const x=round(193+direction*((u-.5)*(389+60*abs(wind))+offset)+4*sin(t*.49+i));
    const y=round(41+(i===1?16:i===0?-11:0)+8*sin(t*.38+i*4+seed));
    const neck=round(r*.27),bottom=y+round(1.32*r);
    f.style({z:.923,lit:false,blend:'alpha',air:true});
    for(let j=-r;j<=bottom-y;j++) {
      const v=j/r,h=round(r*(v<.55?sqrt(Math.max(0,1-v*v)):.84-(v-.55)*.76));
      f.rect(x-h,y+j,2*h+1,1,shadow,a);
      f.rect(x-h,y+j,round(h*1.82)+1,1,base,a);
      if(h>=2) {
        f.rect(x-round(.72*h),y+j,Math.max(1,round(h*.32)),1,accent,a);
        f.rect(x+round(.14*h),y+j,Math.max(1,round(h*.45)),1,accent,a);
      }
      if(v>-.12&&v<.12) f.rect(x-h,y+j,2*h+1,1,cream,a*.73);
    }
    for(const side of [-1,1]) f.line(x+side*neck,bottom,x+side*(neck-1),bottom+5,1,ink,a);
    f.rect(x-neck,bottom+5,neck*2+1,5,0x734239,a);
    f.rect(x-neck,bottom+5,neck*2+1,2,0xffac57,a);
    const flame=wave(t*1.65+i)**4;
    f.rect(x-1,bottom,3,3,0xffcb58,a*flame);
    f.style({blend:'add'});
    f.glow(x,bottom,10,0xffad52,a*.64*flame,2);
  }
}

function kites(f,{age:t,alpha:a,seed},wind) {
  const dir=wind<0?-1:1;
  f.style({z:.918,lit:false,air:true,blend:'alpha'});
  for(let i=0;i<2;i++) {
    const phase=t*.65+seed+i*2;
    const x=round(215-i*53+dir*(24+abs(wind)*41)+16*sin(phase*.68));
    const y=round(37+25*i+10*cos(phase));
    const len=i?42:57,body=i?0x287f94:0xc85446,light=i?0x7fd9ce:0xffaa58;
    const edge=i?0x244f71:0x8d3946;
    // A bowed tether descends behind the ridge.
    let px=x,py=y;
    for(let j=1;j<=14;j++) {
      const v=j/14,xx=round(x-dir*v*(59+abs(wind)*41)+7*sin(PI*v));
      const yy=round(y+(123-y)*v+5*sin(PI*v));
      f.line(px,py,xx,yy,1,ink,a*.56);
      px=xx;py=yy;
    }
    for(let j=0;j<len;j++) {
      const v=j/len,cx=x+dir*j,cy=y+round(sin(t*3-j*.15+i)*v*6+v*v*4);
      const r=round((i?6:9)*(1-v*.76));
      const spread=v>.78?round((v-.78)*33):0;
      if(spread) {
        for(const s of [-1,1]) f.rect(cx,cy+s*spread-1,1,3,body,a);
        continue;
      }
      f.rect(cx,cy-r,1,2*r+1,edge,a);
      f.rect(cx,cy-r+1,1,2*r-1,body,a);
      f.rect(cx,cy+round(r*.46),1,Math.ceil(r*.47),light,a);
      if(j>11 && j%6<3) for(let k=-1;k<=1;k++) f.pixel(cx,cy+k*3+abs(j%6-1),cream,a*.87);
      if(j<2||j===10) f.rect(cx,cy-r,1,2*r+1,cream,a);
    }
    f.circle(x+dir*6,y-2,3,cream,a);
    f.circle(x+dir*6,y-2,2,ink,a);
    f.pixel(x+dir*5,y-3,0xffffff,a);
  }
}

function train(f,{age:t,u,alpha:a,seed}) {
  const dir=seed%2?-1:1;
  const x=round(240+dir*(u-.5)*544),y=58;
  const X=d=>x-dir*d;
  f.style({z:.922,air:true,blend:'alpha',lit:false});
  // A cloud causeway forms ahead of the engine and dissolves behind the last car.
  for(let j=-8;j<23;j++) {
    const cx=j*19+74,dist=dir*(x-cx);
    const k=a*clamp((dist+105)/67)*clamp((202-dist)/66);
    if(k<=0) continue;
    const h=round(4+4*wave(t*1.06+j*2.3));
    const offset=round(4*sin(j*3.91+t*.62));
    f.ellipse(cx,y+5,13,h,0xafc2d7,k*.74);
    f.ellipse(cx+offset,y+5,10,h,0xd8dee3,k);
    f.ellipse(cx+offset+4,y+4,7,4,0xffefdc,k*.74);
    f.ellipse(cx-6,y+3,6,3,0xf7f6f2,k*.9);
    f.rect(cx-9,y-1,19,2,0x646179,k);
    f.rect(cx-8,y+1,10,1,0xaa8292,k);
    if(j%2) f.pixel(cx,y+h+7,cream,k*.84);
  }
  const box=(d,dy,w,h,c,k=a)=>f.rect(X(d)-(dir===1?w-1:0),y+dy,w,h,c,k);
  for(let i=0;i<3;i++) {
    const d=34+i*29;
    box(d,-15,26,11,i===1?0x526779:0x994c4d);
    box(d-1,-17,28,3,ink);
    box(d,-7,26,2,0xe9a558);
    for(let j=0;j<4;j++) box(d+2+6*j,-13,4,5,j%2?0xffcc79:cream);
    box(d-2,-4,30,2,ink);
    for(const k of [4,21]) f.circle(X(d+k),y-3,2,ink,a);
  }
  box(1,-12,24,10,0x2e5968);
  box(3,-11,18,2,0x61a4a3);
  box(19,-20,13,16,0x963e3c);
  box(18,-22,15,3,ink);
  box(21,-17,7,6,0xffce79);
  box(5,-20,4,10,ink);
  box(4,-21,6,3,0x964d3f);
  box(0,-6,33,3,0xbb6349);
  for(let j=0;j<4;j++) {
    const cx=X(5+7*j);
    f.circle(cx,y-4,4,ink,a);
    f.circle(cx,y-4,2,0xd88359,a);
  }
  const dy=round(1.5*sin(t*6));
  box(5+round(cos(t*6)),-4+dy,22,1,cream);
  for(let j=0;j<9;j++) {
    const v=((j+t*2.7)%9)/9;
    const cx=X(7+round(44*v)),cy=y-23-round(16*v+sin(v*6)*3);
    f.circle(cx,cy,round(2+7*v),0xfff9ed,a*(1-v)*.94);
  }
  f.style({blend:'add'});
  f.glow(x,y-9,12,0xffc767,a*.8,2);
  f.circle(x,y-9,2,cream,a);
}

function cranes(f,{age:t,u,alpha:a,seed}) {
  const x0=round(218+32*sin(t*.26+seed));
  f.style({z:.827,blend:'add',lit:false,air:true});
  for(const [offset,width,slope] of [[-14,12,-.69],[0,24,-.43],[23,7,-.24],[33,13,-.15]]) {
    for(let j=0;j<89;j++) {
      const v=j/89,x=round(x0+offset+slope*j),w=round(width*(.51+v));
      const k=a*clamp(v*6)*clamp((1-v)*3)*(.13+.07*wave(t*.7+offset));
      f.rect(x,24+j,w,1,0xffe9af,k);
      f.rect(x+2,24+j,Math.max(1,w-4),1,0xfff6cd,k*.8);
    }
  }
  f.glow(x0+8,30,37,0xffe7b9,a*.38,2);
  f.style({z:.766,on:lake});
  for(let i=0;i<26;i++)
    f.rect(x0-24+round(28*sin(i*7.1+t*.35)),110+i,4+i%9,1,cream,a*.65*wave(t*3+i));
  f.style({z:.915,on:null,blend:'alpha'});
  for(let i=0;i<5;i++) {
    const x=round(432-u*498+abs(i-2)*33),y=round(52+(i-2)*14+4*sin(t*.88+i));
    const flap=sin(t*3.8+i*1.3),k=i===2?1:.76;
    const dy=round(flap*10*k);
    f.line(x,y,x+13,y+3,1,ink,a);
    f.line(x-3,y,x-12,y-3,2,0xfaf3da,a);
    f.line(x-14,y-3,x-19,y-2,1,0xc78347,a);
    f.rect(x-14,y-5,4,3,0xfff6e5,a);
    f.rect(x-13,y-6,3,1,0xc34142,a);
    f.ellipse(x,y,6,2,0xf8f2df,a);
    for(const s of [-1,1]) {
      const tx=x+round((s+1)*2),ty=y+round(dy*.69)+s*4;
      f.line(x,y,tx,ty,4,0xfff6e5,a);
      f.line(tx,ty,tx+6,y+dy+s*5,2,0x49536a,a);
      f.line(tx,ty,tx+4,y+dy+s*7,1,ink,a);
    }
  }
}

function jellies(f,{age:t,u,alpha:a,seed},wind) {
  const direction=wind<0?-1:1;
  const drift=round((u-.5)*(120+180*abs(wind)))*direction;
  for(const [i,x0,y0,r,c,rim] of [
    [0,108,40,10,0xb297e3,0xffdbfa],[1,294,41,12,0x57c8d4,0xd5fffa],
    [2,237,68,9,0xe096bb,0xffdfc1],[3,173,34,18,0x57bdcd,0xc1ffff]]) {
    const phase=t*2.3+i+seed,flex=sin(phase);
    const x=x0+drift+round(6*sin(t*.9+i)),y=y0+round(8*sin(t*.58+i)+2*flex);
    const w=round(r*(1+.13*flex)),h=round(r*(.76-.15*flex));
    f.style({z:.918,lit:false,air:true,blend:'alpha'});
    for(let j=-2;j<=2;j++) {
      let prev=x+j*round(w*.34);
      const length=round(r*(1.8+.38*cos(j*3)+.23*sin(j+phase)));
      for(let k=1;k<=length;k+=2) {
        const v=k/length;
        const px=x+round(j*w*.34+v*(5*sin(phase-k*.27+j)-wind*r*1.1));
        f.line(prev,y+k-1,px,y+k+1,1,j%2?rim:c,a*(1-v*.79));
        prev=px;
      }
      f.pixel(prev,y+length+2,rim,a*.84);
    }
    for(let j=0;j<=h;j++) {
      const half=round(w*sqrt(1-((j-h)/h)**2));
      f.rect(x-half,y+j-h,half*2+1,1,c,a*(.97-.28*j/h));
      for(const s of [-1,1]) {
        f.pixel(x+s*half,y+j-h,rim,a*.95);
        f.pixel(x+s*round(half*.51),y+j-h,rim,a*.58);
      }
    }
    for(let j=-w;j<=w;j++) f.pixel(x+j,y+round(1.3*sin(j*.64+phase)),rim,a);
    f.style({blend:'add'});
    f.glow(x,y-3,round(r*1.5),c,a*(.42+.16*flex),2.3);
    f.ellipse(x,y-3,round(w*.27),2,rim,a*.68);
  }
}

export function drawCloudDream(f,e,wind) {
  switch(e.id) {
    case 'balloons': balloons(f,e,wind);break;
    case 'kites': kites(f,e,wind);break;
    case 'train': train(f,e);break;
    case 'cranes': cranes(f,e);break;
    case 'jellies': jellies(f,e,wind);break;
  }
}

function ripples(f,x,y,u,a) {
  f.ring(x,y,2+round(13*u),1,0xb2f4ff,a*(1-u)*.93,.31);
  if(u<.3) for(const d of [-1,1])
    f.pixel(x+d*round(2+u*14),y-round(4*sin(u*10)),0xf6ffff,a);
}

// A sheltered route between the kennel and the steps. Each landing pushes out a ring.
function frogs(f,{age:t,u,alpha:a},wind) {
  for(let i=0;i<3;i++) {
    const phase=u*13-i*.12;
    const k=phase-floor(phase),hop=clamp((k-.44)/.56),lift=sin(PI*hop);
    const x=round(346+i*30-(floor(phase)+hop)*25);
    const ground=186+round(3*sin(x*.073+i*.5)),y=ground-round(9*lift);
    const width=i?11:13,stick=x+round(3*wind+2*sin(t*2+i));
    f.style({z:.372,blend:'alpha',lit:false,air:true});
    f.ellipse(x,ground,9,2,0x213947,a*.55);
    ripples(f,x,ground,k,a);
    f.line(x+5,y-5,stick,y-19,1,0xb6c254,a);
    // Folded leaf, veins and droplets.
    for(let dx=-width;dx<=width;dx++) {
      const top=y-23+round(6*(dx/width)**2+dx*.17*wind);
      const bottom=y-15+round(dx*.17*wind+sin(dx*.74+i));
      f.rect(stick+dx,top,1,bottom-top+1,0x326f52,a);
      f.rect(stick+dx,top,1,bottom-top-1,dx<0?0x85b74b:0x509151,a);
      f.pixel(stick+dx,top,0xc8e681,a);
    }
    for(const d of [-1,1]) f.line(stick,y-22,stick+d*6,y-17,1,0xc0d979,a*.86);
    f.rect(stick+3,y-22,2,1,0xfff6db,a);
    if(i===0) {
      f.ellipse(stick,y-24,4,2,0xffacb9,a);
      f.rect(stick-1,y-27,2,4,0xffddd1,a);
      f.rect(stick-1,y-24,2,2,0xffcf59,a);
    }
    const drop=(t*1.4+i*.31)%1;
    f.rect(stick-width,y-16+round(15*drop*drop),1,2,0xd8ffff,a*(1-drop));
    f.ellipse(x,y-5,7,6,0x234b44,a);
    f.ellipse(x,y-5,6,5,i===1?0x94bb4a:0x60ab57,a);
    f.ellipse(x-1,y-3,4,3,0xffe6a5,a);
    for(const side of [-1,1]) {
      const ex=x-1+side*4;
      f.circle(ex,y-10,3,0x366549,a);
      f.circle(ex,y-10,2,cream,a);
      f.rect(ex-1,y-11,2,3,ink,a);
      f.rect(x+side*(4+round(2*lift))-2,y-1,5,2,0x86c852,a);
    }
    f.rect(x-3,y-7,4,1,0x304344,a);
    f.rect(x-6,y-6,2,1,0xff9b7d,a);
  }
}

function runnel(f,t,a,rain) {
  // Connect the existing hollows with a shallow moving sheet of water.
  f.style({z:.501,air:true,on:[.518,.555],blend:'alpha',lit:false});
  for(let x=62;x<300;x+=2) {
    const y=184+round(2*sin(x*.056)+sin(x*.19+t));
    const depth=round((4+3*rain+sin(x*.11+t*.8))*clamp((x-62)/27)*clamp((300-x)/23));
    if(depth<1) continue;
    f.rect(x,y-depth,2,depth*2,0x53768c,a*.65);
    if(sin(x*.4-t*2)>.28) f.rect(x,y+depth-1,2,1,0x9bbfce,a*.7);
    if(cos(x*.28-t*3)>.42) f.rect(x,y-depth,2,1,0xd0e7eb,a*.64);
  }
  f.style({z:.398,on:null});
}

function boats(f,{age:t,u,alpha:a},wind,rain) {
  runnel(f,t,a,rain);
  const dir=wind<0?-1:1;
  for(let i=0;i<4;i++) {
    const x=round(182+dir*((u-.5)*396+82-i*54));
    if(x<58||x>302) continue;
    const y=184+round(2*sin(x*.056)+sin(t*3.5+i));
    const k=a*clamp((x-58)/18)*clamp((302-x)/18);
    const paper=[0xffb47c,0xfff8d6,0x9fe7e3,0xffd484][i];
    const fold=[0xd46e5b,0xcbaf92,0x549bb5,0xd88751][i];
    for(const s of [-1,1])
      f.line(x-dir*5,y+1,x-dir*21,y+1+s*3,1,0xb9eefa,k*.73);
    f.ellipse(x,y,11,2,0x233d55,k*.63);
    for(let j=0;j<9;j++) {
      f.rect(x-j,y-12+j,j+1,1,cream,k);
      if(j) f.rect(x+1,y-12+j,j,1,fold,k);
    }
    for(let j=-13;j<=13;j++) {
      const h=round(7-abs(j)*.46);
      f.rect(x+j,y-7,1,h,j<0?fold:paper,k);
      f.pixel(x+j,y-7,paper,k);
      if(abs(j)<6) f.pixel(x+j,y+2+round(sin(t*4+j*.4)),paper,k*.53);
    }
    f.line(x,y-1,x+11,y-7,1,cream,k);
    ripples(f,x+dir*10,y,(t*1.3+i*.61)%1,k*.66);
  }
}

function koi(f,{age:t,alpha:a,seed},rain) {
  runnel(f,t,a,rain);
  for(let i=0;i<3;i++) {
    const phase=t*(.76+.067*i)+i*1.8+seed;
    const xx=108+i*70,dir=cos(phase)<0?-1:1;
    const x=round(xx+23*sin(phase)),y=184+round(3*cos(phase*2+i));
    const k=a*(.32+.68*clamp(abs(cos(phase))*4)),base=i===1?0xffb044:0xffeed1;
    const tail=round(4*sin(t*6+i));
    f.ellipse(x,y+2,11,3,0x194c62,k*.69);
    for(const s of [-1,1]) {
      f.line(x-dir*6,y,x-dir*14,y+tail+s*3,2,0xff9456,k);
      f.line(x+dir*2,y,x-dir*2,y+5*s,2,0xffb576,k*.92);
    }
    for(let j=-8;j<=9;j++) {
      const v=j/9,half=round(sqrt(1-v*v)*(3.8+v));
      const cy=y+round(sin(t*6+j*.4+i)*clamp(-v)*2);
      const xx=x+j*dir;
      f.rect(xx,cy-half,1,2*half+1,base,k);
      if(j>=3&&j<7||j>=-4&&j<0) f.rect(xx,cy-half+1,1,half+1,0xe75d36,k);
      if(j%4===1) f.pixel(xx,cy-half,0xffffed,k);
    }
    f.pixel(x+dir*7,y-1,ink,k);
    f.pixel(x+dir*7,y+2,ink,k);
    const leap=wave(phase*2+PI/2)**3;
    f.line(x-dir*7,y+3,x-dir*19,y+tail+4,1,0xe6ffff,k*leap);
    ripples(f,x-dir*7,y,(t*1.2+i*.36)%1,k);
    f.style({blend:'add'});
    f.glow(x,y,12,0xff9c4a,k*.31,2);
    f.style({blend:'alpha'});
  }
}

export function drawPuddleDream(f,e,wind,rain) {
  if(!e||e.alpha<.001) return;
  switch(e.id) {
    case 'frogs': frogs(f,e,wind);break;
    case 'boats': boats(f,e,wind,rain);break;
    case 'koi': koi(f,e,rain);break;
    default: return;
  }
  f.style({on:null,blend:'alpha',air:false,lit:false});
}
