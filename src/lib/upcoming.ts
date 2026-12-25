import type {ScheduleItem} from '../types'

export function upcoming(items:ScheduleItem[],now:Date){
  const weekday=(now.getDay()+6)%7
  return items.flatMap(item=>{
    const time=/^(\d{1,2}):(\d{2})/.exec(item.time)
    if(!time || Number(time[1])>23 || Number(time[2])>59 || !Number.isInteger(item.dayIndex) || item.dayIndex<0 || item.dayIndex>6)return []
    const start=new Date(now)
    start.setDate(start.getDate()+(item.dayIndex-weekday+7)%7)
    start.setHours(Number(time[1]),Number(time[2]),0,0)
    if(start<now)start.setDate(start.getDate()+7)
    return [{item,start}]
  }).sort((a,b)=>+a.start- +b.start).slice(0,4)
}

