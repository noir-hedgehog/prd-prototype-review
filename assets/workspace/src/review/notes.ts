import { titles } from './pages'

import type { Note } from './types'
export type { Note } from './types'
export function notePage(n: Note) {
  return titles[n.page] ?? n.page
}
export function manualNote(el: HTMLElement, page: string, x: number, y: number): Note {
  // Prefer durable control ids and unique component classes over positional paths.
  const parts: string[] = []
  for (let node: HTMLElement | null = el; node && node.id !== 'prototype'; node = node.parentElement) {
    const anchor = node.dataset.prototype?.split(' ')[0]
    if (anchor && /^[a-z][a-z0-9]*-[a-zA-Z0-9-]+$/.test(anchor)) {
      parts.unshift('[data-prototype~="' + anchor + '"]')
      break
    }
    if (node.id && !node.id.startsWith('radix-')) {
      parts.unshift('#' + CSS.escape(node.id))
      break
    }
    const unique = Array.from(node.classList).find(
      (c) => /^[a-z][a-z-]+$/.test(c) && document.querySelectorAll('#prototype .' + c).length === 1,
    )
    if (unique) {
      parts.unshift('.' + unique)
      break
    }
    const siblings = Array.from(node.parentElement!.children).filter((s) => s.tagName === node!.tagName)
    parts.unshift(
      node.tagName.toLowerCase() +
        (siblings.length > 1 ? ':nth-of-type(' + (siblings.indexOf(node) + 1) + ')' : ''),
    )
  }
  const b = el.getBoundingClientRect()
  return {
    id: crypto.randomUUID(),
    manual: true,
    page,
    anchor: el.closest<HTMLElement>('[data-prototype]')?.dataset.prototype?.split(' ')[0],
    title: '手动标注',
    text: '',
    selector: parts.join(' > ') || ':scope',
    x: (x - b.left) / Math.max(b.width, 1),
    y: (y - b.top) / Math.max(b.height, 1),
  }
}

export function archive(note: Note): Note {
  return { ...note, archivedAt: new Date().toISOString() }
}
export function reopen(note: Note): Note {
  const active = { ...note }
  delete active.archivedAt
  return active
}
