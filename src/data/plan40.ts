import type {Subject, Topic, Question} from '../types'
import plan from './plan40.json' with {type:'json'}
import units from './lessons40.json' with {type:'json'}

export const planUrl = 'https://ripo.by/umosso/bank_SSO_011-2022/table_6/bank_6/5-04-0713-01/5-04-0713-01.html'
export const planById = new Map(plan.map(item => [item.id, item]))
export const modules = [...new Set(plan.map(item => item.module))]

// Stable option order keeps saved answers meaningful after a reload.
function question(id:string, prompt:string, choices:string[], explanation:string):Question {
  const index = Array.from(id).reduce((sum, char) => (31 * sum + char.charCodeAt(0)) >>> 0, 0) % choices.length
  const options = choices.slice(1)
  options.splice(index,0,choices[0])
  return {id,question:prompt,options,correctIndex:index,explanation}
}

export const additionalSubjects:Subject[] = units.map(unit => {
  const {id, lessons, lab, short} = unit
  const item = planById.get(id)!
  const sectionId = id+'-start'
  const topicId = (i:number) => id+'-t'+(i+1)
  const topics:Topic[] = lessons.map((lesson,i) => {
    const key = topicId(i)
    const {title,rule,example,question:prompt,answer,wrong1,wrong2,task} = lesson
    const others = lessons.filter(other => other !== lesson)
    const questions = [
      question(key+'-a', prompt, [answer,wrong1,wrong2], answer+'. '+rule+' '+example),
      question(key+'-b', 'Какой пример иллюстрирует тему «'+title+'»?',
        [example,...others.map(other=>other.example)], rule)
    ]
    return {
      id:key, code:'1.'+(i+1), title, sectionId, hours:1,
      shortDescription:rule,
      synopsis:{
        summary:rule, keyPoints:[example],
        content:['## Задание для отчёта',task,'## Самопроверка',prompt,
          '> Сначала запишите свой ответ. Затем пройдите тест и сопоставьте результат с разбором.',
          '## Практикум',lab+' — часть '+(i+1)+' из '+lessons.length+'. Сохраните результат для общего отчёта.'].join('\n\n')
      },
      test:{id:key+'-test',title,durationMinutes:5,maxScore:10,questions},
      prerequisites:i?[topicId(i-1)]:[],
      position:{x:120+390*i,y:250}
    }
  })
  return {
    id,title:item.title,shortTitle:short,code:'5-04-0713-01',subtitle:item.module,
    department:item.module,teacher:'',group:'37В',course:3,
    totalHours:item.hours,theoryHours:0,practiceHours:0,
    sections:[{id:sectionId,romanNum:'I',title:lab,hours:topics.length+2,practiceHours:2,topicIds:topics.map(t=>t.id)}],
    topics,
    practicalWorks:[{
      id:1,number:1,title:lab,hours:2,workType:'practical',
      goals:'Объедините результаты трёх заданий в один отчёт. Обоснуйте каждый вывод исходными данными.',
      tasks:lessons.map(l=>l.task),
      sampleReport:['# '+lab,...lessons.map((l,i)=>'## '+(i+1)+'. '+l.title+'\n'+l.task+
        '\n\nИсходные данные и ход работы\n\nРезультат и его проверка\n'),
        '## Вывод\nКакое расхождение удалось обнаружить или исключить? На какие данные опирается вывод?'].join('\n\n')
    }]
  }
})
