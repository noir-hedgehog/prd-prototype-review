import { createContext, useEffect, useLayoutEffect, useState } from 'react'
import { Divider } from './layout-controls'

export const narrow = () => innerWidth < 900
export const PhoneMode = createContext(false)
export const InsidePrototype = createContext(false)
import { projectKey } from './pages'
const storage = projectKey + '.layout'
type Widths = { nav: number; doc: number }
const defaults = (width: number) => ({
  nav: Math.round(Math.min(230, Math.max(178, width * 0.15))),
  doc: Math.round(Math.min(550, Math.max(306, width * 0.32))),
})
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, Math.round(value)))
const minNav = 154,
  minDoc = 286,
  minCanvas = 390
function initial() {
  const params = new URLSearchParams(location.search)
  const value = params.get('layout') || localStorage.getItem(storage) || ''
  const [nav, doc, mode] = value.split(',').map(Number)
  const manual = Number.isFinite(nav) && Number.isFinite(doc) && nav >= minNav && doc >= minDoc
  return { widths: manual ? { nav, doc } : null, phone: mode === 1 }
}
const start = initial()
export function useLayout(navOpen: boolean, docOpen: boolean) {
  const [width, setWidth] = useState(innerWidth)
  const [saved, setSaved] = useState<Widths | null>(start.widths)
  const [phone, setPhone] = useState(start.phone)
  useEffect(() => {
    const resize = () => setWidth(innerWidth)
    window.addEventListener('resize', resize)
    return () => window.removeEventListener('resize', resize)
  }, [])
  const configured = saved ?? defaults(width)
  const navMax = Math.min(360, width - minCanvas - (docOpen ? minDoc : 0))
  const nav = navOpen && !narrow() ? clamp(configured.nav, minNav, navMax) : 0
  const docMax = width - nav - minCanvas
  const doc = docOpen && !narrow() ? clamp(configured.doc, minDoc, docMax) : 0
  const value = [saved?.nav || 0, saved?.doc || 0, phone ? 1 : 0].join(',')
  useLayoutEffect(() => {
    localStorage.setItem(storage, value)
  }, [value])
  function divider(side: 'nav' | 'doc') {
    if (narrow() || !(side === 'nav' ? navOpen : docOpen)) return null
    const first = side === 'nav'
    const min = first ? minNav : minDoc
    const max = first ? Math.min(navMax, doc ? nav + doc - minDoc : navMax) : docMax
    return (
      <Divider
        side={side}
        size={first ? nav : doc}
        min={min}
        max={max}
        reset={() => setSaved(null)}
        move={(requested) => {
          const next = clamp(requested, min, max)
          if (first) setSaved({ nav: next, doc: doc ? nav + doc - next : configured.doc })
          else setSaved({ nav: nav || configured.nav, doc: next })
        }}
      />
    )
  }
  return { nav, doc, divider, phone, setPhone, value }
}
