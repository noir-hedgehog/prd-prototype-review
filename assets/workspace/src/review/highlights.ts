import { useEffect, useState } from 'react'
import { destination } from './bindings'

export function targets(dest: { id: string }) {
  const matches = Array.from(
    document.querySelectorAll<HTMLElement>(`.prototype-pane [data-prototype~="${dest.id}"]`),
  ).filter((el) => el.getClientRects().length)
  return matches
}

// Limit scrolling to the preview and its horizontal table. Scrolling the
// document itself would also move the independent navigation and PRD panes.
export function centerTarget(el: HTMLElement) {
  const canvas = document.getElementById('prototype')!
  if (!canvas.contains(el)) return
  const target = el.getBoundingClientRect()
  const view = canvas.getBoundingClientRect()
  canvas.scrollTop += target.top - view.top - Math.max(14, (view.height - target.height) / 2)
  const table = el.closest<HTMLElement>('[data-review-scroll]')
  if (table && table !== el) {
    const rect = table.getBoundingClientRect()
    table.scrollLeft += target.left - rect.left - (rect.width - target.width) / 2
  }
}

export function useHighlight(initial: string, current: string, notify: (s: string) => void) {
  const [selection, set] = useState(() => ({ id: initial }))
  function highlight(id: string) {
    set({ id })
  }
  useEffect(() => {
    const dest = destination(selection.id)
    if (!dest) return
    const clear = () => set({ id: '' })
    let elements: HTMLElement[] = []
    let timer = 0
    const start = performance.now()
    function reveal() {
      if (dest && current === dest.page) elements = targets(dest)
      if (!elements.length) {
        if (performance.now() - start < 2400) {
          timer = window.setTimeout(reveal, 70)
          return
        }
        notify('当前页面没有显示这个控件。')
        clear()
        return
      }
      centerTarget(elements[0])
      elements.forEach((el) => el.classList.add('prd-highlight'))
      timer = window.setTimeout(clear, 5500)
    }
    const escape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') clear()
    }
    const interact = (e: Event) => {
      if ((e.target as Element)?.closest('.prototype-pane')) clear()
    }
    reveal()
    document.addEventListener('keydown', escape)
    document.addEventListener('pointerdown', interact)
    return () => {
      clearTimeout(timer)
      elements.forEach((el) => el.classList.remove('prd-highlight'))
      document.removeEventListener('keydown', escape)
      document.removeEventListener('pointerdown', interact)
    }
  }, [selection, current, notify])
  return { active: selection.id, highlight }
}
