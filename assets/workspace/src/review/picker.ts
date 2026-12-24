import { useEffect } from 'react'
import { destination } from './bindings'

// Pick only explicit, durable targets. Never execute the business action.
export function usePicker(
  page: string,
  picking: boolean,
  finish: (id?: string) => void,
  notify: (message: string) => void,
) {
  useEffect(() => {
    if (!picking) return
    const pane = document.querySelector<HTMLElement>('.prototype-pane')!
    let hover: HTMLElement | null = null
    function mark(el: HTMLElement | null) {
      if (hover === el) return
      hover?.classList.remove('pick-hover')
      el?.classList.add('pick-hover')
      hover = el
    }
    function target(event: Event) {
      const source = event.target as Element
      const el = source.closest<HTMLElement>('[data-prototype]')
      const id = el?.dataset.prototype?.split(' ').find((key) => destination(key)?.page === page)
      return el && id ? { el, id } : null
    }
    function over(e: Event) {
      mark(target(e)?.el ?? null)
    }
    function leave() {
      mark(null)
    }
    function intercept(e: Event) {
      const source = e.target as Element
      if (!source.closest('#prototype,#review-profile')) return
      if (e.type === 'keydown' && !['Enter', ' '].includes((e as KeyboardEvent).key)) return
      e.preventDefault()
      e.stopPropagation()
      if (e.type !== 'click' && e.type !== 'keydown') return
      const match = target(e)
      if (match) finish(match.id)
      else notify('请点选带蓝框的控件或区域')
    }
    const esc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') finish()
    }
    const events = ['pointerdown', 'mousedown', 'click', 'keydown', 'dragstart', 'drop']
    events.forEach((name) => pane.addEventListener(name, intercept, true))
    pane.addEventListener('pointerover', over)
    pane.addEventListener('pointerleave', leave)
    document.addEventListener('keydown', esc)
    return () => {
      leave()
      events.forEach((name) => pane.removeEventListener(name, intercept, true))
      pane.removeEventListener('pointerover', over)
      pane.removeEventListener('pointerleave', leave)
      document.removeEventListener('keydown', esc)
    }
  }, [page, picking, finish, notify])
}
