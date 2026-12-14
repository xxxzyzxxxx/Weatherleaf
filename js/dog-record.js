
const STORAGE_KEY='yifang-dog-v1';

export function freshRecord() {
  return {firstMet:'',lastFedDay:'',meals:0};
}

export function loadRecord() {
  try {
    const saved=JSON.parse(globalThis.localStorage?.getItem(STORAGE_KEY)||'null');
    if(saved && typeof saved==='object') {
      return {
        firstMet:typeof saved.firstMet==='string'?saved.firstMet:'',
        lastFedDay:typeof saved.lastFedDay==='string'?saved.lastFedDay:'',
        meals:Number(saved.meals)||0,
      };
    }
  } catch {
    // Storage can be unavailable.
  }
  return freshRecord();
}

export function saveRecord(record) {
  try {
    globalThis.localStorage?.setItem(STORAGE_KEY,JSON.stringify(record));
  } catch {
    // The dog's interactions still work for the current session.
  }
}

export function daysTogether(dayKey,firstMet) {
  if(!dayKey||!firstMet) return 1;
  const toDay=(text)=>{
    const [year,month,day]=text.split('-').map(Number);
    return Date.UTC(year,month-1,day);
  };
  return Math.max(1,Math.round((toDay(dayKey)-toDay(firstMet))/86400000)+1);
}
