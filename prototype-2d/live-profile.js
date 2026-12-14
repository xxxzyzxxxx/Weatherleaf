
import {mixSky, skyFor} from './panorama.js';

const clamp=(v,low=0,high=1)=>Math.min(high,Math.max(low,v));
const unit=(v)=>clamp(Number(v)||0);
const lerp=(a,b,t)=>a+(b-a)*t;
const smooth=(v)=>{const u=unit(v);return u*u*(3-2*u);};
const mixHex=(a,b,t)=>mixSky([a],[b],t)[0];

export function profileFromWeather(weather) {
  const altitude=Number.isFinite(weather.sunAltitudeDeg) ? weather.sunAltitudeDeg : 25;
  const azimuth=Number.isFinite(weather.sunAzimuthDeg) ? weather.sunAzimuthDeg : 180;
  const sun=(90-azimuth+360)%360;
  const cloud=unit(weather.cloud);
  const rain=unit(weather.rainVisual);
  const snow=unit(weather.snowVisual);
  const fog=weather.condition?.family==='fog' ? .82 : cloud*.10;
  const night=1-smooth((altitude+9)/11);
  const low=(1-smooth((altitude-3)/20))*(1-night);
  const beam=unit(weather.directSun);
  const key=Math.max(0,lerp(.09+beam*1.18,.08,night)*(1-fog*.53)*(1-snow*.36));
  const lights=(1-smooth((altitude+5)/13))*(.91+Math.max(rain,snow)*.09);
  const bright=Math.max(cloud*.53,Math.max(rain,snow)*.39,fog*.31);
  const sunlight=0xffefdc;
  const sunset=0xffaa76;
  const pale=0xe6edf7;
  const keyColor=mixHex(mixHex(sunlight,sunset,low),pale,bright);

  const cyan=skyFor('overcast');
  const day=mixSky(skyFor('sunny'),cyan,smooth((cloud-.06)/.86));
  const twilight=mixSky(day,skyFor('dusk'),low*(1-cloud*.78)*(1-fog*.7));
  const precipitation=mixSky(twilight,skyFor('rain'),Math.max(rain,snow)*.67);
  const sky=mixSky(precipitation,skyFor('galaxy'),night);
  const wind=unit(weather.windNorm);
  const gust=unit((Number(weather.windGustKmh)-Number(weather.windKmh))/55);
  const lateral=clamp((Number(weather.windX)||0)+.24*(Number(weather.windZ)||0),-1,1);
  const lee=.23+(1-night)*bright*.3;
  const opacity=smooth((altitude+1)/6)*(1-smooth((altitude-10)/12))
    *(1-cloud**1.4)*(1-fog)*(1-Math.max(rain,snow));

  return {
    color:keyColor,
    light:[sun,clamp(altitude,2,82),key,
      lerp(lee,.071,night),lerp(lee+.028,.107,night),lerp(lee+.055,.177,night),
      beam*smooth((cloud-.08)/.33)*(1-smooth((cloud-.65)/.26))*.9,
      lights,lights,lights,Math.max(rain*.08,snow*.11,fog*.2)],
    sky,
    air:[unit(wind+gust*.48),cloud,rain,lateral,snow,fog,opacity,1,
      unit(weather.snowCoverTarget),unit(weather.wetnessTarget),night,night],
  };
}
