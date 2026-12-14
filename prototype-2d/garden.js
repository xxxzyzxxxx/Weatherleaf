const {sin,cos,round,abs,PI}=Math;
const sat=x=>Math.min(1,Math.max(0,x));
const wood=0x784735,honey=0xe4a669,ink=0x402c32;

export function createGarden(){
  let visit=-100,water=-100,started=false,growth=0,last,cycle=0;
  let marks=[],anchor;
  function tap(id,t){
    if(id==='birdhouse') visit=t;
    else if(id==='flowers'){
      if(growth>=1){growth=0;cycle++;}
      started=true;
      water=t;
    } else return false;
    return true;
  }
  function update(a){
    const t=a.t,dt=last==null?0:Math.max(0,t-last);
    if(t<last){marks=[];anchor=null;visit=water=-100;}
    last=t;
    if(started) growth=sat(growth+dt*(.018+.09*a.rain)+.17*Math.max(0,Math.min(2,t-water)-Math.max(0,t-dt-water)));
    a.garden={visit:t-visit,water:t-water,growth,cycle,started};
    const stormTime=t%41;
    const d=Math.min(abs(stormTime-6),abs(stormTime-23));
    a.flash=a.storm*sat(1-d/.38)**2;
    marks=marks.filter(m=>t-m.t<m.ttl);
    const dog=a.dog;
    if(dog&&['walk','run','chase'].includes(dog.action)&&(a.damp>.12||a.snowpack>.15)){
      if(!anchor||abs(dog.x-anchor.x)>6){
        anchor={x:dog.x,y:dog.y+(anchor?.side?2:-2),side:!anchor?.side,t,ttl:a.snowpack>.15?15:5};
        marks.push(anchor);
      }
    }else anchor=null;
  }
  function draw({batch:b,fx:f},a){
    house(b,a);
    flowers(b,f,a);
    weather(f,a);
    f.style({z:.373,lit:false,air:true,blend:'alpha',on:null});
    for(const m of marks){
      const k=.65*sat((1-(a.t-m.t)/m.ttl)*2);
      f.ellipse(m.x,m.y,2,1,0x26384b,k);
      for(const j of [-1,1]) f.pixel(m.x+j,m.y-2,0x283143,k);
    }
    f.style({air:false});
  }
  return {tap,update,draw};
}

function house(b,a){
  const v=a.garden.visit,t=a.t;
  b.style({z:.389,occ:0,shade:'flat',emis:0});
  b.rect(252,147,5,22,wood);
  b.rect(253,148,2,20,honey);
  b.line(253,164,247,156,2,wood);
  b.rect(244,137,20,20,ink);
  b.rect(245,137,18,18,0xd89753);
  for(let j=247;j<264;j+=5)b.rect(j,139,1,16,0xaf663d);
  for(let j=0;j<10;j++)b.rect(254-j,128+j,j*2+1,1,honey);
  for(const s of [-1,1]){
    b.line(254,128,254+s*13,139,5,0x743740);
    b.line(254,126,254+s*13,137,2,a.snowpack>.2?0xf3f6ff:0xec7352);
  }
  b.ellipse(254,144,5,5,0,ink);
  b.rect(242,155,24,3,wood);
  b.rect(242,155,24,1,honey);
  b.rect(252,150,5,2,wood);
  if(v>=0&&v<24){
    const nest=round(9*sat(v/3));
    if(nest) for(let j=0;j<3;j++) b.rect(254-nest+j,152+j,nest*2+1-j*2,1,j%2?wood:0xffc25c);
    if(v>3)for(const s of [-1,1]){
      const cy=v<8?150:148+round(2*sin(t*6+s));
      b.ellipse(254+s*3,cy,2,3,0,v<8?0xeef9ec:0xffcb61);
      if(v>=8){
        b.rect(254+s*3,cy-1,1,1,ink);
        b.rect(253+s*3,cy+1,3,1,0xf57c38);
      }
    }
  }
  const visit=v<24?v:t%49;
  if(visit<0||visit>14||(v>=24&&(a.wet||a.dark))) return;
  const k=sat(1-visit/1.8)+sat((visit-11)/3);
  const x=round(242-k*102),y=round(152-k*101-18*sin(k*PI)-(!k&&sin(t*4)>.6?2:0));
  b.line(x,y-2,x-8,y-5,2,ink);
  b.ellipse(x,y-3,5,4,0,0x609aa2);
  b.ellipse(x+2,y-2,3,2,0,0xffcd7a);
  b.rect(x+1,y-10,6,6,0x344d65);
  b.rect(x+5,y-9,1,1,0xffffff);
  b.rect(x+7,y-7,3,2,0xffb343);
  b.line(x,y-4,x-5,y-5+(k?round(6*sin(t*19)):0),3,0x30476a);
  if(v<3)b.line(x+7,y-10,x+12,y-4,1,0xd79548);
}

function flowers(b,f,a){
  const {growth:g,cycle,started,water}=a.garden;
  b.style({z:.37,shade:'flat',occ:0,emis:0});
  b.rect(14,169,53,11,ink);
  b.rect(16,170,49,4,0x50332b);
  b.rect(14,174,53,5,0xa76140);
  b.rect(13,173,55,2,honey);
  for(let x=16;x<67;x+=12){
    b.rect(x,174,2,6,wood);
    b.rect(x,175,1,1,0xffce87);
  }
  const palette=[[0xff95ae,0xffefcf],[0xffb733,0xf5854d],[0xe47038,0xffcb62],[0xc5caff,0xf8f3ff]][(a.season+cycle)%4];
  for(let i=0;i<8;i++){
    const x=19+i*6;
    const h=round((9+i%3*3)*(started?sat(g*1.6):.43));
    const dx=round(a.gust*h*.19+sin(a.t*2+i)*.65);
    const y=172-h;
    if(h<2){b.rect(x,171,2,1,honey);continue;}
    b.line(x,172,x+dx,y,1,0x477943);
    b.line(x,y+3,x-3,y+1,2,0x89b854);
    b.line(x,y+4,x+3,y+2,2,0x639345);
    if(!started||g<.58+i*.05) continue;
    b.rect(x+dx-2,y-1,5,3,palette[i%2]);
    b.rect(x+dx-1,y-2,3,5,palette[i%2]);
    b.rect(x+dx,y,1,1,0xffdb52);
  }
  if(a.snowpack>.3)b.rect(14,172,52,2,0xe2f3ff);
  if(water>=0&&water<2){
    f.style({z:.332,air:true,lit:false,blend:'alpha'});
    for(let j=0;j<21;j++){
      const u=(water*1.8+j*.351)%1;
      f.rect(18+j*2+round(5*u),round(147+23*u*u),1,2,0xb4faff,1-water*.36);
    }
    f.style({air:false});
  }
}

function weather(f,a) {
  const {t,wind,rain,damp,snowpack:s}=a;
  f.style({z:.36,on:null,air:true,blend:'alpha',lit:false});
  if(a.approaching&&!a.dark) for(let i=0;i<3;i++){
    const x=round(396-(t*48+i*21)%420),y=round(95+sin(t*1.3+i)*12+i*4);
    const dy=round(4*sin(t*13+i));
    for(const side of [-1,1])f.line(x,y,x+side*5,y+dy,1,ink,.86);
    f.line(x,y,x+4,y-1,1,ink,.9);
  }
  if(rain>.02||damp>.09){
    // Eaves, window panes, and drops shed by the crown after rain.
    for(let i=0;i<17;i++){
      const u=(t*(1.5+i%4*.25)+i*.617)%1,x=23+8*i;
      if(i%4===0||rain>.51) {
        const top=113+round(44*u*u);
        f.line(x+round(u*wind*4),top,x+round(u*wind*4),top+round(2+rain*5),1,0xc0e8ed,(.28*damp+.39*rain)*(1-u*.4));
      }
      const dx=round(301+sin(i*24)*33+wind*u*4);
      f.rect(dx,round(135+(i%4)*3+26*u*u),1,2,0xd6f7ff,damp*(1-u*.56));
    }
    for(const x of [42,113])for(let i=0;i<6;i++){
      const u=(t*(.28+.06*(i%3))+i*.76+x*.2)%1;
      const y=127+round(13*u);
      if(y!==133&&y!==134) f.rect(x+3+i*2+(i>=3?3:0),y,1,2,0xe0faff,rain*.7);
    }
    for(let i=0;i<28;i++) f.rect(46+(i*41)%83,78+i%6*5,3+i%5,1,0xffe5cc,damp*(.18+.13*sin(t*3+i)));
  }
  if(s>.015){
    // Broken drifts anchored to the tile courses; leave the chimney uncovered.
    f.style({on:[.421,.453]});
    for(let i=0;i<72;i++){
      const x=18+i*2,h=round(s*(26+6*sin(i*.34)+3*cos(i*.81)+2*sin(i*4.3)));
      if(h>0) f.rect(x,74,2,h,0xe5edf5,s*.96);
      const lip=round(s*(5+2*cos(i*.89)+2*sin(i*2.3)));
      if(lip>0)f.rect(x,110-lip,2,lip,0xf1f7ff,s*.9);
    }
    f.style({on:[.522,.557]});
    f.rect(0,152,384,59,0xc8d9ea,s*.78);
    for(let i=0;i<63;i++){
      const x=(i*107)%384,y=158+(i*31)%49;
      f.ellipse(x,y,6+i%9,1+round(3*s),0xf0f6fc,s*.68);
    }
    f.style({on:[.45,.49]});
    for(let j=0;j<12;j++)f.rect(254,91+j*4,88,2,0xf4fbff,s*.79);
    f.style({on:null});
  }
  if(a.morning&&!a.wet)for(let i=0;i<24;i++){
    const k=Math.max(0,sin(t*1.7+3.91*i))**8;
    f.star(6+i*16,184+(i*37)%18,1,0xedffff,k*a.morning*.9);
  }
  if(abs(wind)>.48)for(let i=0;i<17;i++){
    const u=(t*(.18+i%3*.05)+i*.618)%1;
    const x=round((wind<0?1-u:u)*400-8),y=round(165+23*sin(10*u+i)+7*cos(t*5+i));
    f.line(x,y,x+round(3*cos(t*8+i)),y+1,1,a.season===2?0xf5ac45:0x91b366,.87);
  }
  if(a.heat>0){
    f.style({z:.408,blend:'add'});
    f.veilStyle({cell:[4,14],levels:4,seed:51,grain:.74,edge:.8});
    for(let i=0;i<8;i++)f.veil(31+i*15+3*sin(t*3+i),70,8,20,0xffd88f,a.heat*.18,0,-t*14);
  }
  if(a.flash>.01){
    f.style({z:.931,blend:'add'});
    const x=t%41<14?201:335;
    f.glow(x,29,81,0xcbdcff,a.flash*.84,2);
    let prev=x;
    for(let j=0;j<10;j++){
      const nx=x+round(7*sin(j*17)+j*1.7);
      f.line(prev,23+j*7,nx,30+j*7,1,0xe2f3ff,a.flash);
      if(j===3||j===6)f.line(nx,30+j*7,nx-12,44+j*7,1,0xcbeaff,a.flash*.62);
      prev=nx;
    }
  }
  f.style({air:false,blend:'alpha',on:null});
}
