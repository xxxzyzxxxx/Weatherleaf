// The pivot is on the ground, between the paws. The muzzle and tail mirror around it.
const {sin,cos,round,abs,PI}=Math;
const ivory=0xfff5dc, cream=0xf3e6ca, tan=0xd8b88d, shade=0xc4ae94;
const nose=0x251f26, collar=0x287d80;
const route=[
  [0,144,184,'walk'],[3,228,181,'walk'],[5.8,327,184,'kennel'],
  [7.2,327,184,'walk'],[10,212,184,'walk'],[12,150,194,'dig'],
  [16,150,194,'chase'],[18,212,182,'chase'],[20.5,262,194,'walk'],
  [22,240,194,'roll'],[25.6,240,194,'walk'],[29,167,187,'sleep'],
  [36,167,187,'walk'],[39,98,181,'sit'],[43,98,181,'walk'],[46,144,184,'sit'],
  [48,144,184,'walk'],
];

function goalAt(t,life,feeding) {
  if(feeding) return {x:286,y:189,dir:1,action:'eat'};
  if(life.shelter) return {x:327,y:184,dir:-1,action:'kennel'};
  if(life.heat>.35&&t%48>12&&t%48<36) return {x:269,y:181,dir:-1,action:'sit'};
  const phase=t%48, end=route.findIndex(([at])=>at>phase);
  const [a,x,y,pose]=route[end-1], [b,u,v]=route[end];
  const k=(phase-a)/(b-a);
  let action=pose;
  if(pose==='chase' && !life.butterflies) action='walk';
  if((pose==='dig'||pose==='roll') && (life.wet||life.dark)) action='sit';
  if(life.late && phase>=12 && phase<36) return {x:172,y:188,dir:1,action:'sleep'};
  return {x:x+(u-x)*k,y:y+(v-y)*k,dir:u<x||pose==='dig'?-1:1,action};
}

export function createLabrador() {
  let last,px,py;
  return {
    reset(){last=undefined;},
    feedTicks(){return 138+Math.ceil(abs((px??286)-286)*60/70);},
    pose(t,life,feeding,pet) {
      const goal=goalAt(t,life,feeding);
      const dt=t-last;
      if(last==null||dt<0||dt>1) {
        px=goal.x; py=goal.y;
      }
      const dx=goal.x-px,dy=goal.y-py, distance=Math.hypot(dx,dy);
      const step=Math.max(0,dt)*(feeding?70:56);
      if(distance>step+.01) {
        px+=dx*step/distance; py+=dy*step/distance;
        goal.action='run'; goal.dir=dx<0?-1:1;
      } else {px=goal.x;py=goal.y;}
      last=t;
      if(pet && ['sleep','roll','dig'].includes(goal.action)) goal.action='sit';
      return {...goal,x:round(px),y:round(py),pet,feeding,hot:life.heat>.35};
    },
  };
}

function heart(fx,x,y,t) {
  fx.style({z:.265,blend:'alpha',lit:false});
  y-=round(sin(t*6)*2);
  for(const [dx,dy,w] of [[-3,0,2],[1,0,2],[-4,1,8],[-4,2,8],[-3,3,6],[-2,4,4],[-1,5,2]])
    fx.rect(x+dx,y+dy,w,1,0xed5269,1);
  fx.rect(x-2,y+1,1,1,0xffdfd8,1);
}

function inKennel(b,t) {
  b.style({z:.375,shade:'round',occ:0,emis:0});
  b.ellipse(327,177,4,4,0,ivory);
  b.ellipse(323,178,2,3,0,tan);
  b.ellipse(331,178,2,3,0,tan);
  b.style({z:.37,shade:'flat',occ:0,emis:0});
  b.rect(325,178,5,3,cream);
  b.rect(326,178,2,2,nose);
  if(t%4>.2) for(const x of [325,329]) b.rect(x,176,1,1,nose);
  for(const x of [323,328]) b.rect(x,183,3,2,ivory);
}

// Articulated gait, dropped ears and a thick tapered otter tail.
export function drawLabrador(renderer,dog,t) {
  const {x,y,dir,action,pet,feeding}=dog, {batch:b,fx}=renderer;
  if(feeding) {
    b.style({z:.311,shade:'flat',occ:0,emis:0});
    b.rect(302,185,6,2,0xad763d);
    b.rect(304,184,2,1,0xe3aa61);
  }
  if(action==='kennel') {
    inKennel(b,t);
    if(pet) heart(fx,327,163,t);
    return {x:321,y:171,w:13,h:15};
  }
  const z=.314, X=i=>x+dir*round(i);
  const rect=(i,j,w,h,c)=>b.rect(X(i)-(dir<0?w-1:0),y+round(j),w,h,c);
  const oval=(i,j,w,h,c)=>b.ellipse(X(i),y+round(j),w,h,0,c);
  const line=(a,h,u,v,r,c)=>b.line(X(a),y+round(h),X(u),y+round(v),r,c);
  const sit=action==='sit',sleep=action==='sleep',dig=action==='dig',eat=action==='eat';
  const moving=['walk','chase','run'].includes(action);
  const trot=action==='run'||action==='chase';
  const stride=sin(t*(trot?18:12)), lift=moving?round(abs(stride)*(trot?2:1)):0;
  const wag=sin(t*(pet?19:sleep?1.5:8))*(pet?4:2);
  const roll=action==='roll';
  const back=roll?sin((t%48-22)/3.6*PI)**2:0;
  const down=sleep||roll, low=dig||eat;
  const base=(down?-5:sit?-7:-11)-lift-(sleep&&sin(t*2.6)>.5?1:0);
  const tx=sit?-12:-17,ty=down?-2:sit?-1:-14+wag;
  fx.style({z:.337,lit:false,blend:'alpha'});
  fx.ellipse(x,y,down?16:12,2,0x191c18,.36);
  b.style({z:z+.006,shade:'flat',occ:0,emis:0});
  line(-8,base,-13,(ty+base)/2,4,shade);
  line(-12,(ty+base)/2,tx,ty,3,cream);
  line(tx,ty,-20,sit||down?-1:ty-1+wag*.45,2,ivory);

  function paw(a,front,near) {
    const motion=(front?-1:1)*(near?1:-1);
    const stretch=moving?round(stride*motion*3):0;
    const reach=dig&&front?round(3+4*sin(t*18*motion)):0;
    const h=moving?-round(Math.max(0,motion*cos(t*(trot?18:12)))*2):0;
    const toe=a+stretch+reach+(front?1:-1);
    const c=near?cream:shade;
    line(a,base,a+(front?0:-2),-5-lift,3,c);
    line(a+(front?0:-2),-5-lift,toe,h-1,2,c);
    rect(toe-1,h-2,4,2,near?ivory:shade);
  }
  if(!down) {paw(-5,false,false);paw(7,true,false);}
  b.style({z,shade:'round',occ:0,emis:0});
  oval(-2,base,10,5,cream);
  oval(-7,base,5,5,cream);
  oval(5,base+(low?2:sit?-3:0),5,down?4:6,ivory);
  if(sit) oval(-4,-4,7,4,cream);
  if(low) {
    line(3,base,11,-6,7,cream);
  } else if(!down) {
    line(5,base,8,base-(sit?8:4),7,cream);
    oval(7,base-(sit?6:3),4,5,ivory);
  }
  b.style({z:z-.004,shade:'flat',occ:0,emis:0});
  if(down) {
    rect(4,-2,11,2,cream);
    if(roll) for(let i=0;i<4;i++) {
      const a=i<2?-7:5, h=-4-round(back*(9+3*sin(i*2+t*10)));
      const foot=a+round(4*cos(t*8+i));
      line(a,base,foot,h,3,i%2?cream:tan);
      rect(foot-1,h-1,4,2,ivory);
    }
  } else {
    if(sit) rect(-7,-2,9,2,cream);
    else paw(-7,false,true);
    paw(4,true,true);
  }
  const hy=down?-6-round(back*2):low?-6+round(sin(t*(dig?13:8))):-17-lift-(pet||sit?2:0);
  const hx=low?12:down?10:9;
  if(down||low) {
    line(hx-4,hy-4,hx-6,hy+2,2,collar);
    rect(hx-6,hy+2,2,2,0xf1b650);
  } else {
    line(hx-6,hy+2,hx,hy+7,2,collar);
    rect(hx-1,hy+7,2,2,0xf1b650);
  }
  b.style({z:z-.008,shade:'round',occ:0,emis:0});
  oval(hx,hy,6,5,ivory);
  oval(hx+5,hy+2,5,3,cream);
  b.style({z:z-.012,shade:'flat',occ:0,emis:0});
  rect(hx-5,hy-2,4,6,tan);
  rect(hx-4,hy,4,6,0xe6c69d);
  rect(hx-3,hy+5,2,1,shade);
  rect(hx+7,hy,3,2,nose);
  rect(hx+8,hy+2,2,1,nose);
  const closed=(sleep&&!pet)||t%4.3<.14||roll;
  rect(hx+2,hy-1,2,closed?1:2,nose);
  if(!closed) rect(hx+2,hy-1,1,1,0x918678);
  rect(hx+4,hy+3,4,1,0x766057);
  if(!low&&!down&&(dog.hot||pet||t%6<3)) rect(hx+5,hy+4,2,dog.hot?3+round(sin(t*10)):2,0xe68679);
  if(dig) for(let i=0;i<4;i++) {
    const u=(t*2.5+i*.25)%1;
    rect(6-24*u,-2-4*sin(PI*u),2,1,i%2?0x89613d:0xb08b57);
  }
  if(pet) heart(fx,x,y-(down?21:31),t);
  return {x:x-21,y:y-(down?16:24),w:43,h:down?17:25};
}
