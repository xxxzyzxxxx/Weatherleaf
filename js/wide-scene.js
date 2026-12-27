
import {loadRecord, saveRecord, daysTogether} from './dog-record.js';

const modes={standard:'low',high:'med',ultra:'high'};
const tierOrder=Object.keys(modes);
const labels={standard:'横版 · 标准',high:'横版 · 清晰',ultra:'横版 · 高光'};

function waitForFrame(frame,canvas) {
  return new Promise((resolve,reject)=>{
    const poll=setInterval(()=>{
      const page=frame.contentWindow;
      if(page?.__courtyard && page.__px?.ready) {
        clearInterval(poll);
        clearTimeout(timeout);
        resolve(page);
      } else if(page?.document?.getElementById('error')?.hidden===false) {
        clearInterval(poll);
        clearTimeout(timeout);
        reject(new Error('PixelCore WebGL2 初始化失败'));
      }
    },40);
    const timeout=setTimeout(()=>{
      clearInterval(poll);
      reject(new Error('PixelCore 画面加载超时'));
    },location.hostname.endsWith('.github.io') ? 45000 : 9000);
    canvas.before(frame);
  });
}

class PixelDog {
  constructor(api) {
    this.api=api;
    this.record=loadRecord();
    this.day='';
  }
  setDay(day) {
    this.day=day;
    if(!this.record.firstMet) {
      this.record.firstMet=day;
      saveRecord(this.record);
    }
  }
  pick(point) {
    const p=this.api.artPoint((point.x+1)*innerWidth/2,(1-point.y)*innerHeight/2);
    if(Math.abs(p.x-305)<=6&&Math.abs(p.y-188)<=4) return 'bowl';
    const {x,y,w,h}=this.api.snapshot().dogBounds;
    return p.x>=x&&p.x<x+w&&p.y>=y&&p.y<y+h?'dog':null;
  }
  pet() { this.api.petDog(); }
  requestFeed() {
    const record=loadRecord();
    if(this.record.lastFedDay===this.day||record.lastFedDay===this.day) return 'already';
    this.record={firstMet:record.firstMet||this.record.firstMet||this.day,lastFedDay:this.day,
      meals:Math.max(record.meals,this.record.meals)+1};
    saveRecord(this.record);
    this.api.feedDog();
    this.onFed?.({days:daysTogether(this.day,this.record.firstMet)});
    return 'fed';
  }
  info() {
    return {
      model:'pixel-labrador',fedToday:!!this.day&&this.record.lastFedDay===this.day,
      meals:this.record.meals,days:daysTogether(this.day,this.record.firstMet),
      hit:this.api.snapshot().dogBounds,
    };
  }
}

export class WideScene {
  static async create(canvas,{companion=false,dog=true}={}) {
    const frame=document.createElement('iframe');
    frame.title='横版像素庭院';
    frame.tabIndex=-1;
    frame.className='wide-render-frame';
    const url=new URL('../prototype-2d/index.html',import.meta.url);
    url.search=new URLSearchParams({wide:'1',embedded:'1',dog:dog?'1':'0'});
    if(location.hostname.endsWith('.github.io')) url.searchParams.set('web','3');
    if(companion) url.searchParams.set('widget','1');
    frame.src=url.href;
    try {
      const child=await waitForFrame(frame,canvas);
      return new WideScene(canvas,frame,child,dog,companion);
    } catch(error) {
      frame.remove();
      throw error;
    }
  }

  constructor(canvas,frame,child,dog,companion) {
    this.canvas=canvas;
    this.frame=frame;
    this.page=child;
    this.api=child.__courtyard;
    this.kind='wide';
    this.pixelMode=true;
    this.dog=dog?new PixelDog(this.api):null;
    this.quality={tier:{id:'high',post:false},info:()=>{
      const id=this.quality.tier.id;
      const {artW,artH}=this.api.layout();
      return {id,label:labels[id],width:artW,height:artH,shadowMap:'PixelCore',gpu:'WebGL2'};
    }};
    canvas.setAttribute('aria-label','实时横版像素庭院');
    if(!companion) {
      let press;
      canvas.addEventListener('pointerdown',(event)=>{
        if(event.button===0) press={x:event.clientX,y:event.clientY,id:event.pointerId};
      });
      canvas.addEventListener('pointercancel',()=>{press=null;});
      canvas.addEventListener('pointerup',(event)=>{
        if(press?.id===event.pointerId&&Math.hypot(event.clientX-press.x,event.clientY-press.y)<6) {
          this.tap(event.clientX,event.clientY);
        }
        press=null;
      });
    }
  }

  setInitialWeather(params) { this.setWeather(params,{instant:true}); }
  setWeather(params,options) { this.api.setWeather(params,options); }
  weatherInfo() { return this.api.weather(); }
  resetCamera() { this.api.resize(); }
  setPixelMode() { return true; }
  setSupersample() { return 1; }
  setQuality(id) {
    if(Object.hasOwn(modes,id)) {
      this.quality.tier.id=id;
      this.page.__px.renderer.setQuality(modes[id]);
      this.onQualityChange?.(this.quality.info());
    }
    return this.quality.info();
  }
  cycleQuality() {
    return this.setQuality(tierOrder[(tierOrder.indexOf(this.quality.tier.id)+1)%tierOrder.length]);
  }

  tap(x,y) {
    if(this.isCompanionHit(x,y)) this.onTap?.({x:x/innerWidth*2-1,y:1-y/innerHeight*2});
  }
  isCompanionHit(x,y) { return this.api.hitClient(x,y); }

  getCompanionHitShape() {
    const {dpr,x,y,physicalW,physicalH,scale}=this.api.layout();
    return {kind:'cut-corner',x:x/dpr,y:y/dpr,width:physicalW/dpr,height:physicalH/dpr,corner:6*scale/dpr};
  }
}
