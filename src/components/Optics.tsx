import React, {useEffect, useState} from 'react'
import {RotateCcw} from 'lucide-react'
import {GlassFolio} from './GlassFolio'

const fonts = ['Prata','Lora','Manrope']
const themes = ['dark','light','system']
const covers = ['glass','astro'] as const
const releaseCover = import.meta.env.VITE_COVER === 'astro' ? 'astro' : 'glass'
function preference(key:string, allowed:readonly string[], fallback:string){
  const saved = localStorage.getItem(key)
  return saved && allowed.includes(saved) ? saved : fallback
}
export function useAppearance(){
  const [theme,choose] = useState(()=>preference('study_os_theme', themes,'dark'))
  const [font,setFont] = useState(()=>preference('study_os_headings', fonts,'Prata'))
  const [system,change] = useState(()=>matchMedia('(prefers-color-scheme: dark)').matches)
  const dark = theme==='system'?system:theme==='dark'
  useEffect(()=>{
    const mq=matchMedia('(prefers-color-scheme: dark)')
    const sync=()=>change(mq.matches)
    mq.addEventListener('change',sync)
    return ()=>mq.removeEventListener('change',sync)
  },[])
  React.useLayoutEffect(()=>{
    const root=document.documentElement
    root.classList.toggle('dark',dark)
    root.dataset.font=font
    localStorage.setItem('study_os_theme',theme)
    localStorage.setItem('study_os_headings',font)
  },[dark,font,theme])
  return {theme,choose,font,setFont,dark}
}
export type Appearance=ReturnType<typeof useAppearance>
export function AppearanceOptions({appearance:a}:{appearance:Appearance}){
  return <div className="appearance">
    <fieldset><legend>Тема</legend>{themes.map((t,i)=><button key={t} type="button" aria-pressed={a.theme===t} onClick={()=>a.choose(t)}>{['Тёмная','Светлая','Системная'][i]}</button>)}</fieldset>
    <fieldset><legend>Шрифт заголовков</legend>{fonts.map(f=><button key={f} type="button" style={{fontFamily:f}} aria-pressed={a.font===f} onClick={()=>a.setFont(f)}>{f}</button>)}</fieldset>
    <p className="type-sample">Учебный план</p>
  </div>
}

export function Cover({controls=false}:{controls?:boolean}){
  const [cover,setCover]=useState(releaseCover)
  const [play,replay]=useState(0)
  const [failed,fail]=useState(false)
  return <>
    {cover==='glass' ? <GlassFolio key={'glass'+play}/> : !failed && <img alt="" key={cover+play} className={'optics-art '+cover} fetchPriority="high"
      src={import.meta.env.BASE_URL+cover+'.png'} onLoad={e=>e.currentTarget.classList.add('lit')} onError={()=>fail(true)}/>}
    {controls && <div className="cover-tools">
      {import.meta.env.DEV && <button onClick={()=>{fail(false);setCover(cover===covers[0]?covers[1]:covers[0])}} title="Предпросмотр другой обложки">Обложка № 0{cover==='glass'?1:2}</button>}
      <button aria-label="Повторить анимацию" title="Повторить анимацию" onClick={()=>{fail(false);replay(n=>n+1)}}><RotateCcw size={16}/></button>
    </div>}
  </>
}
