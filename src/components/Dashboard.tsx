import {upcoming} from '../lib/upcoming'
import React from 'react'
import {ArrowUpRight, CalendarDays} from 'lucide-react'
import {Subject,StudentProgress,ScheduleItem,User} from '../types'
import {Cover} from './Optics'
import {getInstitutionById} from '../lib/groupRegistry'

interface DashboardProps {
  subjects:Subject[]
  allProgress:Record<string,StudentProgress>
  currentUser:User
  schedule:ScheduleItem[]
  onSelectSubject:(s:Subject)=>void
  onOpenSubject:()=>void
  onOpenSchedule:()=>void
  onOpenLabs:()=>void
  onOpenTests:()=>void
  onOpenAdminPanel?:()=>void
}
export function Dashboard({subjects,allProgress,currentUser,schedule,onSelectSubject,onOpenSchedule,onOpenSubject,onOpenLabs,onOpenTests,onOpenAdminPanel}:DashboardProps){
  const [now,tick]=React.useState(()=>new Date())
  React.useEffect(()=>{
    const timer=setInterval(()=>tick(new Date()),60000)
    return ()=>clearInterval(timer)
  },[])
  const events=upcoming(schedule,now)
  const rows=subjects.map(s=>({s,done:s.topics.filter(t=>allProgress[s.id]?.topicStatuses[t.id]==='completed').length}))
  const done=rows.reduce((n,r)=>n+r.done,0)
  const total=subjects.reduce((n,s)=>n+s.topics.length,0)
  const labs=subjects.reduce((n,s)=>n+s.practicalWorks.length,0)
  const names=currentUser.name.trim().split(/\s+/)
  const name=currentUser.name.includes('Гость')?'Гость':(names[1]&&!names[1].startsWith('(')?names[1]:names[0])||'Студент'
  const percent=total?Math.round(done*100/total):0
  return <div className="overview">
    <section className="optics-hero">
      <Cover controls/>
      <h1>Привет, {name}!</h1>
      <p>{currentUser.role==='admin'?'Администратор платформы · Все учреждения':'Группа '+(currentUser.group||subjects[0]?.group||'37В')+' · '+(currentUser.institutionName||getInstitutionById(currentUser.institutionId).name)}</p>
      <div className={'total '+(percent===100?'complete':'')}>{percent}%</div>
      <div>Общий прогресс · {done} из {total} тем</div>
      <button className="lab-link" onClick={onOpenLabs}>Практикум · {labs} {labs%10===1&&labs%100!==11?'работа':labs%10>=2&&labs%10<=4&&!(labs%100>=12&&labs%100<=14)?'работы':'работ'}</button>
      <button className="map-link" disabled={!subjects.length} onClick={onOpenSubject}>К карте <ArrowUpRight size={19}/></button>
    </section>
    {currentUser.role==='admin'&&onOpenAdminPanel&&<section className="p-4 border border-rule rounded-xl bg-panel"><h2>Режим администратора платформы</h2><p>Управление учреждениями, группами, дисциплинами и расписанием</p><button className="px-4 py-2 rounded-lg bg-action text-white" onClick={onOpenAdminPanel}>Открыть управление сайтом</button></section>}
    <div className="overview-columns">
      <section><h2>Предметы</h2>
        {!rows.length && <p>Для этой группы ещё нет предметов.</p>}
        {rows.map(({s,done})=>{
          const value=s.topics.length?Math.round(100*done/s.topics.length):0
          return <button className="discipline" key={s.id} onClick={()=>onSelectSubject(s)} title={s.title}>
            <span>{s.shortTitle||s.title}<small>{s.teacher} · {s.totalHours} ч</small></span>
            <progress aria-label={s.title} max="100" value={value}/><span>{value}%</span>
            <small>{done} из {s.topics.length} тем · Практикум {s.practicalWorks.length}</small>
          </button>
        })}
      </section>
      <section><h2>Ближайшие события</h2>
        {events.length===0 && <p>В расписании пока нет занятий.</p>}
        {events.map(({item,start})=><button key={item.id} className="upcoming" onClick={onOpenSchedule}>
          <time dateTime={start.toISOString()}>{start.toLocaleString('ru-RU',{weekday:'short',day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'})}</time>
          {item.title}<small>{[item.type,item.room,item.teacher].filter(Boolean).join(' · ')}</small>
        </button>)}
        <button onClick={onOpenSchedule}><CalendarDays size={17}/>Расписание<ArrowUpRight size={17}/></button>
        <button onClick={onOpenTests}>Тесты и ОКР<ArrowUpRight size={17}/></button>
        <div className="quote"><small>Фокус недели</small>«Маленькие шаги каждый день приводят к большим результатам»</div>
      </section>
    </div>
  </div>
}
