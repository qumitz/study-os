import {useLayoutEffect, useRef} from 'react'
import type {NavTab} from '../components/Sidebar'

const readingOrder: Partial<Record<NavTab, number>> = {
  dashboard:0, admin:0, teacher:1, subjects:2, labs:3, schedule:4, tests:5, settings:6,
}

/** Give the arriving page a small directional cue, without animating the app
 * shell, delaying navigation, or keeping a stale interactive page onscreen. */
export function useRouteMotion(tab: NavTab) {
  const main = useRef<HTMLElement>(null)
  const previous = useRef<NavTab>(tab)
  useLayoutEffect(() => {
    const direction = Math.sign((readingOrder[tab] ?? 0)-(readingOrder[previous.current] ?? 0))
    main.current?.style.setProperty('--route-x', `${direction*10}px`)
    main.current?.style.setProperty('--route-y', direction ? '0px' : '5px')
    previous.current = tab
  }, [tab])
  return main
}
