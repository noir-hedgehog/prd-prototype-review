import { fromMarkdown } from 'mdast-util-from-markdown'
import { titles } from './pages'

export function destination(id: string) {
  if (!/^[a-z][a-z0-9]*-[a-zA-Z0-9-]+$/.test(id)) return
  const page = id.split('-')[0]
  if (Object.hasOwn(titles, page)) return { page, id }
}

export type Block = {
  start: number
  end: number
  line: number
  depth: number
  chapter: number
  marker?: { start: number; end: number; id: string }
}

// Only real inline HTML nodes can be markers. Examples inside backticks,
// fenced code or link text remain literal Markdown.
export function readBindings(markdown: string) {
  const blocks: Block[] = []
  const lines = new Map<number, Block>()
  const headings: { id: string; title: string }[] = []
  let chapter = 0,
    clean = '',
    pos = 0
  for (const node of fromMarkdown(markdown).children) {
    if ((node.type !== 'heading' && node.type !== 'paragraph') || !node.position) continue
    const { start, end } = node.position
    const line = start.line
    const depth = node.type === 'heading' ? node.depth : 0
    if (depth === 2) chapter = line
    const block: Block = { start: start.offset!, end: end.offset!, line, depth, chapter }
    for (const child of node.children) {
      if (child.type !== 'html' || !child.position) continue
      const match = /^<!--[ \t]*prototype:([a-zA-Z0-9-]+)[ \t]*-->$/.exec(child.value)
      if (!match) continue
      const offset = child.position.start.offset!
      const first = markdown[offset - 1] === ' ' ? offset - 1 : offset
      block.marker = { start: first, end: child.position.end.offset!, id: match[1] }
      clean += markdown.slice(pos, first)
      pos = block.marker.end
    }
    if (depth === 2) {
      const title = markdown
        .slice(block.start, block.end)
        .replace(/<!--[ \t]*prototype:[a-zA-Z0-9-]+[ \t]*-->/g, '')
        .replace(/^##\s+|\n=+$/g, '')
        .trim()
      headings.push({ id: 'chapter-' + line, title })
    }
    blocks.push(block)
    lines.set(line, block)
  }
  return { blocks, lines, headings, clean: clean + markdown.slice(pos) }
}

export function selectedBlock(blocks: Block[], text: string, start: number, end: number) {
  if (end > start) {
    const part = text.slice(start, end)
    start += part.length - part.trimStart().length
    end -= part.length - part.trimEnd().length
  }
  return blocks.find(
    (b) =>
      b.start <= start &&
      start <= b.end &&
      end <= b.end &&
      end >= start &&
      (!b.depth || b.depth === 2 || b.depth === 3),
  )
}
export function bind(text: string, block: Block, id: string) {
  const { start, end } = block.marker ?? { start: block.end, end: block.end }
  return text.slice(0, start) + (id ? ' <!-- prototype:' + id + ' -->' : '') + text.slice(end)
}
