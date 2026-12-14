// One short encounter at a time. Clock and random stream are independent of frame rate.
export const dreams={
  balloons: {title:'热气球远航',mode:'sunny',stage:6,seconds:48},
  kites:    {title:'锦鲤风筝',mode:'cloud',stage:1,seconds:37},
  train:    {title:'云桥列车',mode:'overcast',stage:7,seconds:38},
  cranes:   {title:'云隙飞鹤',mode:'overcast',stage:2,seconds:32},
  jellies:  {title:'浮游雨水母',mode:'rain',rain:.44,stage:4,seconds:38},
  frogs:    {title:'荷叶伞小队',mode:'rain',rain:.32,stage:3,seconds:30},
  boats:    {title:'纸船漂流',mode:'rain',rain:.72,stage:1,seconds:32},
  koi:      {title:'水洼游鲤',mode:'rain',rain:.92,stage:4,seconds:34},
  whale:    {title:'星海巡鲸', mode:'galaxy',stage:4,seconds:46},
  lanterns: {title:'孔明灯', mode:'dusk',stage:7,seconds:30},
  sprites:  {title:'树下精灵', mode:'galaxy',stage:1,seconds:32},
  island:   {title:'云间浮岛', mode:'cloud',stage:4,seconds:50},
  rainbow:  {title:'雨后双虹', mode:'sunny',stage:1,seconds:55},
  fireworks:{title:'村庄烟花', mode:'galaxy',stage:10,seconds:19},
  moon:     {title:'超级月亮', mode:'galaxy',stage:7,seconds:86},
  meteors:  {title:'流星雨', mode:'galaxy',stage:10,seconds:28},
};

const clamp=x=>Math.max(0,Math.min(1,x));
const smooth=x=>clamp(x)**2*(3-2*clamp(x));
export function eventFrame(id,progress,seed=0,fade=1) {
  const u=clamp(progress);
  return {id,u,age:u*dreams[id].seconds,seed,alpha:fade*smooth(u*8)*smooth((1-u)*8)};
}

// Artistic calendar using the selected city's date. These are not astronomical predictions.
let lunar;
export function calendarEvent(date) {
  const day=date?.slice(5,10);
  if(!day) return null;
  if((day>='08-11'&&day<='08-13')||(day>='12-12'&&day<='12-15')) return 'meteors';
  if(day==='01-01'||day==='12-31') return 'moon';
  if(day>='09-01'&&day<='10-12') {
    try {
      lunar??=new Intl.DateTimeFormat('en-u-ca-chinese',{month:'numeric',day:'numeric',timeZone:'UTC'});
      const parts=lunar.formatToParts(new Date(date+'T12:00:00Z'));
      if(parts.find(p=>p.type==='month')?.value==='8'&&parts.find(p=>p.type==='day')?.value==='15')
        return 'moon';
    } catch { /* Runtimes without a lunar calendar still use the fixed dates. */ }
  }
  return null;
}

export function candidates(a,w,night,afterRain) {
  if(w.snow>.045||w.fog>.46) return [];
  const day=!a.dark && night<.1;
  if(w.rain>.025) {
    if(!day) return [];
    const wet=['boats'];
    if(w.speed<=.86) {
      wet.push('jellies');
      if(w.rain<.62) wet.push('frogs');
      if(w.rain<.38 && w.cover>=.55) wet.push('train');
    }
    if(w.rain>=.42||w.speed>.86) wet.push('koi');
    return wet;
  }
  if(w.speed>.86) return [];
  const ids=[];
  if(night>.6) {
    if(w.cover<.66) ids.push('whale');
    if(w.cover<.56) ids.push('moon');
    if(w.cover<.42) ids.push('meteors');
    if(w.cover<.8 && (a.season===0 || w.speed<.4)) ids.push('sprites');
    if(!a.late && w.cover<.75 && (a.season===3 || w.speed<.58)) ids.push('fireworks');
  }
  if(a.dark && !a.late && w.speed<.54 && w.cover<.74) ids.push('lanterns');
  if(day) {
    if(afterRain && w.cover<.74) ids.push('rainbow');
    if(w.cover<.8) ids.push('island');
    if(w.cover<.64 && w.speed<.52) ids.push('balloons');
    if(w.speed>=.12) ids.push('kites');
    if(w.cover>=.46) ids.push('train');
    if(w.cover>=.36) ids.push('cranes');
    if(w.cover>=.82) ids.push('jellies');
  }
  return ids;
}

export function createDreams(seed=1227) {
  const roll=()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296;
  const firstDelay=()=>20+roll()*25;
  const seen=new Set();
  let next=firstDelay(),lastTime=-1,lastId,active,place,day,special,specialSeen,pool;
  let raining=false,rainUntil=-1,rainReady=0,sunlit=false;
  function reset(now) {
    active=null; lastId=null; pool=null; seen.clear();
    next=now+firstDelay(); specialSeen=false;
    raining=false; rainUntil=-1;
  }
  function weather(sample,now) {
    const p=sample.place||{};
    const key=[p.name,p.latitude,p.longitude,!!sample.forecast].join('/');
    if(key!==place) {
      place=key;
      reset(now);
    }
    const date=sample.observedAtLocal?.slice(0,10);
    if(day!==date) {
      day=date; special=calendarEvent(day); specialSeen=false;
    }
    const wet=sample.rainVisual>.025 || sample.liquidRain>.02;
    if(!sample.forecast && raining && !wet) {
      rainUntil=now+900;
      rainReady=now+4+roll()*8;
    }
    if(wet || sample.forecast) rainUntil=-1;
    raining=wet;
    sunlit=sample.sunAltitudeDeg>2 && sample.directSun>.08;
  }
  function pick(allowed,a) {
    // Calendar nights give the matching event first place, then resume the rotation.
    if(allowed.includes('rainbow')) return 'rainbow';
    // A change from cloud to drizzle or downpour starts a fresh rotation.
    // Keep the last id so a shared event never plays twice across the boundary.
    const signature=allowed.join(',');
    if(pool!==signature) {
      seen.clear();
      pool=signature;
    }
    if(!specialSeen && allowed.includes(special)) return special;
    if(allowed.every(id=>seen.has(id))) seen.clear();
    const choices=allowed.filter(id=>!seen.has(id) && (id!==lastId||allowed.length===1));
    // One of the two celestial events opens each clear-night round.
    const sky=choices.filter(id=>id==='moon'||id==='meteors');
    if(sky.length===2) return sky[floorRoll(sky.length)];
    const seasonal=a.season===0?'sprites':a.season===3?'fireworks':null;
    if(choices.includes(seasonal)) choices.push(seasonal);
    return choices[floorRoll(choices.length)];
  }
  function floorRoll(length) {return Math.floor(roll()*length);}
  function update(t,a,w,night) {
    if(t<lastTime) reset(t);
    lastTime=t;
    // Only a real clearing can bypass the normal cooldown. A cloudy interval after
    // rain must not cause a new island to appear every few seconds.
    const clearing=!raining&&sunlit&&t>=rainReady&&t<rainUntil;
    if(!active && t<next && !clearing) return null;
    const allowed=candidates(a,w,night,clearing||(!raining&&sunlit&&active?.id==='rainbow'));
    if(active) {
      if(!allowed.includes(active.id)) active.exit??=t;
      const fade=active.exit==null?1:1-smooth((t-active.exit)/1.8);
      const progress=(t-active.start)/dreams[active.id].seconds;
      if(progress<1 && fade>0) return eventFrame(active.id,progress,active.seed,fade);
      active=null;
      next=t+75+roll()*60;
      return null;
    }
    if(t<next && !allowed.includes('rainbow')) return null;
    if(!allowed.length) {next=t+8;return null;}
    const id=pick(allowed,a);
    if(id==='rainbow') rainUntil=-1;
    else seen.add(id);
    if(id===special) specialSeen=true;
    active={id,start:t,seed:Math.floor(roll()*997)};
    lastId=id;
    return eventFrame(id,0,active.seed);
  }
  return {weather,update};
}
