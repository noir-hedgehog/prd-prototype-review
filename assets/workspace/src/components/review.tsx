import { memo, useMemo, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { MouseEvent, ReactNode, CSSProperties } from 'react'
import Markdown from 'react-markdown'
import {
  BookOpenText,
  Scan,
  Download,
  PanelLeftClose,
  PanelLeftOpen,
  PencilLine,
  Check,
  ArrowUpRight,
  MessageSquarePlus,
  Eye,
  EyeOff,
  LayoutGrid,
  MessagesSquare,
  Link2,
  Unlink,
  X,
  FileText,
} from 'lucide-react'
import { Button } from './ui/button'
import { Textarea } from './ui/textarea'
import { exportURL, titles, pageURL, pagesBuild, projectKey } from '@/review/pages'
import { useReviewData } from '@/review/store'
import { archive, reopen, notePage, type Note } from '@/review/notes'
import { Pins, NoteEditor } from '@/review/pins'
import { PhoneMode, InsidePrototype, useLayout, narrow as compact } from '@/review/layout'
import { DeviceSwitch } from '@/review/layout-controls'
import { bind, destination, readBindings, selectedBlock, type Block } from '@/review/bindings'
import { usePicker } from '@/review/picker'
import { useHighlight } from '@/review/highlights'
import './review.css'

const query = new URLSearchParams(location.search)
const requestedDoc = query.get('doc')
const initialScroll = requestedDoc
  ? 0
  : Number(query.get('reading') ?? sessionStorage.getItem(projectKey + '.prd-reading')) || 0
const initialPin = query.get('pin') || ''
const initialSource = Number(query.get('prdSource')) || 0
const initialSection = destination(query.get('locate') || '')?.id ?? ''
if (requestedDoc || query.has('reading') || query.has('pin') || query.has('layout') || query.has('locate')) {
  if (requestedDoc) query.delete('doc')
  query.delete('prdSource')
  query.delete('locate')
  query.delete('layout')
  query.delete('reading')
  query.delete('pin')
  if (location.protocol !== 'file:') history.replaceState(history.state, '', location.pathname + (query.size ? '?' + query : '') + location.hash)
}
const chapterId = (line: number) => 'chapter-' + line
const draftKey = projectKey + '.draft'
const docTitle = '产品需求文档'
const Article = memo(function Article({
  model,
  active,
  activeChapter,
}: {
  model: ReturnType<typeof readBindings>
  active: string
  activeChapter?: number
}) {
  const props = (line: number) => {
    const block = model.lines.get(line)
    const id = block?.marker?.id
    return id
      ? {
          'data-locate': id,
          'data-source': line,
          'data-selected': active === id && activeChapter === block?.chapter ? 'true' : undefined,
          title: '在原型中定位',
        }
      : {}
  }
  return (
    <article className="prd-copy">
      <Markdown
        skipHtml
        allowedElements={[
          'h1',
          'h2',
          'h3',
          'h4',
          'h5',
          'h6',
          'p',
          'ol',
          'ul',
          'li',
          'a',
          'em',
          'strong',
          'hr',
          'blockquote',
          'code',
          'pre',
          'br',
          'del',
        ]}
        components={{
          h2: ({ node, children }) => {
            const line = node?.position?.start.line || 0
            const loc = props(line)
            return (
              <h2 id={chapterId(line)}>
                {loc['data-locate'] ? (
                  <button type="button" {...loc} aria-label={'在原型中定位 · ' + String(children)}>
                    {children}
                    <Scan aria-hidden="true" size={14} />
                  </button>
                ) : (
                  children
                )}
              </h2>
            )
          },
          h3: ({ node, children }) => {
            const loc = props(node?.position?.start.line || 0)
            return (
              <h3>
                {loc['data-locate'] ? (
                  <button type="button" {...loc} aria-label={'在原型中定位 · ' + String(children)}>
                    {children}
                    <Scan aria-hidden="true" size={14} />
                  </button>
                ) : (
                  children
                )}
              </h3>
            )
          },
          p: ({ node, children }) => {
            const line = node?.position?.start.line || 0
            const loc = props(line)
            const summary =
              loc['data-locate'] && !node?.children.some((n) => n.type === 'element' && n.tagName === 'a')
            return (
              <p
                {...loc}
                role={summary ? 'button' : undefined}
                tabIndex={summary ? 0 : undefined}
                onKeyDown={
                  summary
                    ? (e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault()
                          e.currentTarget.click()
                        }
                      }
                    : undefined
                }
              >
                {children}
              </p>
            )
          },
          a: ({ href = '', children }) => {
            const page = href.startsWith('#page-') ? href.slice(6) : ''
            return Object.hasOwn(titles, page) ? (
              <a
                className="prd-jump"
                href={pageURL(page)}
                data-page={page}
                aria-label={'打开原型 · ' + titles[page]}
              >
                {children}
                <ArrowUpRight size={13} />
              </a>
            ) : (
              <a href={href} target={href.startsWith('#') ? undefined : '_blank'} rel="noreferrer">
                {children}
              </a>
            )
          },
        }}
      >
        {model.clean}
      </Markdown>
    </article>
  )
})
function exportDoc(doc: string, notes: Note[], historyNotes: Note[]) {
  const body = doc.replace(/\]\(#page-(\w+)\)/g, (_, key) => '](' + exportURL(new URL(pageURL(key))) + ')')
  const full =
    body +
    (notes.length ? '\n\n## 附录 · 页面标注\n\n' : '') +
    notes
      .map((n, i) => {
        const url = new URL(pageURL(n.page))
        url.searchParams.set('pin', n.id)
        return (
          '### ' +
          (i + 1) +
          ' · ' +
          notePage(n) +
          ' · ' +
          n.title +
          '\n\n' +
          n.text +
          '\n\n[定位到原型](' +
          exportURL(url) +
          ')'
        )
      })
      .join('\n\n')
  const historyText = historyNotes.length
    ? '\n\n## 历史备注\n\n' +
      historyNotes
        .map((n, i) =>
          [
            '### ' + (i + 1) + ' · ' + (n.section || notePage(n)),
            '已修改 · ' + n.archivedAt?.slice(0, 10),
            n.text,
            n.resolution,
          ]
            .filter(Boolean)
            .join('\n\n'),
        )
        .join('\n\n')
    : ''
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([full + historyText], { type: 'text/markdown;charset=utf-8' }))
  a.download = 'PRD-review.md'
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}
export function Review({ children }: { children: ReactNode }) {
  const { doc, notes: allNotes, saveDoc, saveNote, failure, status, ready, busy, version } = useReviewData()
  const notes = useMemo(() => allNotes.filter((n) => !n.archivedAt), [allNotes])
  const historyNotes = useMemo(
    () => allNotes.filter((n) => n.archivedAt).sort((a, b) => b.archivedAt!.localeCompare(a.archivedAt!)),
    [allNotes],
  )
  const editVersion = useRef('')
  const [left, setLeft] = useState(
    () => !compact() && localStorage.getItem(projectKey + '.review-left') !== 'no',
  )
  const [docOpen, setDocOpen] = useState(
    () => !!requestedDoc || (!compact() && localStorage.getItem(projectKey + '.review-open') !== 'no'),
  )
  const layout = useLayout(left, docOpen)
  const [current, setCurrent] = useState('')
  const [visible, setVisible] = useState(
    () => !!initialPin || localStorage.getItem(projectKey + '.review-pins') !== 'no',
  )
  const [placing, setPlacing] = useState(false),
    [focus, setFocus] = useState(initialPin)
  const [editing, setEditing] = useState<string | null>(null)
  const [editingNote, setEditingNote] = useState<Note | null>(null)
  const [message, setMessage] = useState('')
  const { active, highlight } = useHighlight(initialSection, current, setMessage)
  const [chapter, setChapter] = useState('')
  const scroll = useRef<HTMLDivElement>(null),
    editor = useRef<HTMLTextAreaElement>(null)
  const scrollTop = useRef(initialScroll),
    pending = useRef(requestedDoc === 'history' ? 'note-history' : '')
  const model = useMemo(() => readBindings(doc), [doc])
  const headings = [
    ...model.headings,
    { id: 'appendix', title: '附录 · 页面标注' },
    { id: 'note-history', title: '历史备注' },
  ]
  // This transient source only disambiguates repeated links in the TOC.
  // The destination always comes from the persistent marker.
  const [sourceLine, setSourceLine] = useState(initialSource)
  const origin = model.lines.get(sourceLine)
  const selectedLine = active
    ? (origin?.marker?.id === active ? origin : model.blocks.find((b) => b.marker?.id === active))?.chapter
    : undefined
  const selectedChapter = selectedLine ? chapterId(selectedLine) : undefined
  const editModel = useMemo(() => (editing === null ? null : readBindings(editing)), [editing])
  const [range, setRange] = useState({ start: 0, end: 0 })
  const [picking, setPicking] = useState<Block | null>(null)
  const selected = editModel && selectedBlock(editModel.blocks, editing!, range.start, range.end)
  const savedScroll = useRef(0)
  const bound = selected?.marker?.id
  function chooseBlock() {
    const area = editor.current
    if (!area || !editModel) return
    const { selectionStart: start, selectionEnd: end } = area
    const block = selectedBlock(editModel.blocks, area.value, start, end)
    if (!block) {
      setMessage('请把光标放在一个段落、二级或三级标题内')
      return
    }
    setRange({ start, end })
    savedScroll.current = area.scrollTop
    setFocus('')
    setPlacing(false)
    setMessage('')
    highlight('')
    setPicking(block)
    if (compact()) setDocOpen(false)
  }
  function finishPick(id?: string) {
    const block = picking ?? selected
    if (!block || editing === null) return
    const top = picking ? savedScroll.current : (editor.current?.scrollTop ?? 0)
    setPicking(null)
    setDocOpen(true)
    if (id !== undefined) {
      draft(bind(editing, block, id))
      setSourceLine(block.line)
      highlight(id)
      setMessage(id ? '已关联，保存文档后生效' : '已解除关联，保存文档后生效')
    } else setMessage('')
    requestAnimationFrame(() => {
      const area = editor.current
      if (!area) return
      const end = id === undefined ? block.end : (block.marker?.start ?? block.end)
      area.focus({ preventScroll: true })
      area.setSelectionRange(Math.min(range.start, end), Math.min(range.end, end))
      area.scrollTop = top
    })
  }
  usePicker(current, !!picking, finishPick, setMessage)
  const stop = useCallback(() => setPlacing(false), [])
  const clear = useCallback(() => setFocus(''), [])
  function toggle(side: 'left' | 'doc') {
    if (picking) return
    const opening = side === 'left' ? !left : !docOpen
    if (compact()) {
      setDocOpen(side === 'doc' && opening)
      setLeft(side === 'left' && opening)
    } else {
      localStorage.setItem(
        side === 'left' ? projectKey + '.review-left' : projectKey + '.review-open',
        opening ? 'yes' : 'no',
      )
      if (side === 'left') setLeft(opening)
      else setDocOpen(opening)
    }
  }
  useLayoutEffect(() => {
    const change = (e: Event) => {
      setCurrent((e as CustomEvent<string>).detail)
      setPlacing(false)
    }
    const media = matchMedia('(min-width: 900px)')
    function resize() {
      setLeft(!compact() && localStorage.getItem(projectKey + '.review-left') !== 'no')
      setDocOpen(!compact() && localStorage.getItem(projectKey + '.review-open') !== 'no')
    }
    media.addEventListener('change', resize)
    window.addEventListener('review-page', change)
    return () => {
      media.removeEventListener('change', resize)
      window.removeEventListener('review-page', change)
    }
  }, [])
  useEffect(() => {
    if (!message) return
    const id = setTimeout(() => setMessage(''), 3200)
    return () => clearTimeout(id)
  }, [message])
  function track() {
    const el = scroll.current
    if (!el) return
    scrollTop.current = el.scrollTop
    sessionStorage.setItem(projectKey + '.prd-reading', String(el.scrollTop))
    const top = el.getBoundingClientRect().top + 45
    const active = Array.from(el.querySelectorAll<HTMLElement>('h2[id]'))
      .filter((h) => h.getBoundingClientRect().top <= top)
      .at(-1)
    setChapter(active?.id || headings[0]?.id || '')
  }
  function anchor(id: string) {
    const el = scroll.current,
      section = document.getElementById(id)
    if (!el || !section) return
    el.scrollTop += section.getBoundingClientRect().top - el.getBoundingClientRect().top - 20
    track()
    if (id.startsWith('note-'))
      section.animate([{ background: '#dbeafe' }, { background: 'transparent' }], { duration: 1800 })
  }
  useLayoutEffect(() => {
    if (!ready || !docOpen || editing !== null || !scroll.current) return
    if (pending.current) {
      anchor(pending.current)
      pending.current = ''
    } else {
      scroll.current.scrollTop = scrollTop.current
      track()
    }
  }, [docOpen, editing, doc, ready])
  function goTo(id: string) {
    if (picking) return
    highlight('')
    if (compact()) setLeft(false)
    if (editing !== null) setEditing(null)
    if (docOpen && editing === null) anchor(id)
    else {
      pending.current = id
      setDocOpen(true)
    }
  }
  function follow(url: string, pin = '') {
    if (scroll.current) track()
    const dest = new URL(url)
    if (dest.origin !== location.origin) {
      dest.searchParams.set('reading', String(scrollTop.current))
      dest.searchParams.set('layout', layout.value)
    }
    if (pin) dest.searchParams.set('pin', pin)
    location.assign(dest.href)
  }
  function clickLink(e: MouseEvent<HTMLElement>) {
    const source = e.target as Element
    if (picking) {
      e.preventDefault()
      return
    }
    const trigger = source.closest<HTMLElement>('[data-locate]')
    const id = !source.closest('a') && trigger?.dataset.locate
    const dest = id && destination(id)
    if (id && !dest) {
      setMessage('未找到关联页面，请检查页面标识')
      return
    }
    if (dest) {
      if (e.detail && window.getSelection()?.type === 'Range') return
      setPlacing(false)
      setFocus('')
      if (compact()) setDocOpen(false)
      const line = Number(trigger?.dataset.source)
      setSourceLine(line)
      if (dest.page === current) {
        highlight(dest.id)
      } else {
        const url = new URL(pageURL(dest.page))
        url.searchParams.set('locate', dest.id)
        url.searchParams.set('prdSource', String(line))
        follow(url.href)
      }
      return
    }
    const a = source.closest('a')
    if (!a || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
    const page = a.dataset.page
    if (!page) return
    e.preventDefault()
    highlight('')
    if (page === current) {
      if (compact()) setDocOpen(false)
      document.getElementById('prototype')?.scrollTo({ top: 0, behavior: 'smooth' })
    } else follow(a.href)
  }
  function locate(n: Note) {
    if (compact()) {
      setLeft(false)
      setDocOpen(false)
    }
    if (n.page !== current) {
      follow(pageURL(n.page), n.id)
      return
    }
    setVisible(true)
    setPlacing(false)
    setFocus(n.id)
  }
  function draft(s: string) {
    setEditing(s)
    sessionStorage.setItem(draftKey, s)
    sessionStorage.setItem(draftKey + '.version', editVersion.current)
  }
  function insert(page: string) {
    const area = editor.current
    if (!area || !page) return
    const pos = area.selectionStart,
      end = area.selectionEnd
    const link = '[' + (area.value.slice(pos, end) || titles[page]) + '](#page-' + page + ')'
    draft(area.value.slice(0, pos) + link + area.value.slice(end))
    requestAnimationFrame(() => {
      area.focus()
      area.setSelectionRange(pos + link.length, pos + link.length)
    })
  }
  async function finish(save: boolean) {
    if (busy || picking) return
    setMessage('')
    if (save && editing !== null && !(await saveDoc(editing, editVersion.current))) return
    sessionStorage.removeItem(draftKey)
    sessionStorage.removeItem(draftKey + '.version')
    setEditing(null)
  }
  function add() {
    setPlacing(!placing)
    setVisible(true)
    if (compact()) {
      setLeft(false)
      setDocOpen(false)
    }
  }
  return (
    <div
      className="workspace"
      style={{ '--nav-w': layout.nav + 'px', '--doc-w': layout.doc + 'px' } as CSSProperties}
    >
      {left && (
        <aside className="rail rail-left" aria-label="入口和目录">
          <header>
            <LayoutGrid />
            <strong>原型导航</strong>
            <Button
              variant="ghost"
              size="icon"
              title="收起导航"
              aria-label="收起导航"
              onClick={() => toggle('left')}
            >
              <PanelLeftClose />
            </Button>
          </header>
          <div className="rail-scroll">
            <h2>入口</h2>
            <nav onClick={clickLink}>
              {Object.entries(titles).map(([id, label]) => (
                <a key={id} href={pageURL(id)} data-page={id} className={id === current ? 'here' : ''}>
                  <FileText />
                  {label}
                  <ArrowUpRight />
                </a>
              ))}
            </nav>
            <h2>文档目录</h2>
            <nav>
              {headings.map(({ title, id }, i) => (
                <button
                  key={id}
                  onClick={() => goTo(id)}
                  aria-current={(selectedChapter ?? chapter) === id ? 'location' : undefined}
                >
                  {id === 'appendix' || id === 'note-history' ? (
                    <MessagesSquare />
                  ) : (
                    <span>{String(i + 1).padStart(2, '0')}</span>
                  )}
                  {title}
                </button>
              ))}
            </nav>
          </div>
        </aside>
      )}
      {layout.divider('nav')}
      {docOpen && (
        <aside className="rail rail-doc" aria-label="PRD 文档">
          <header>
            <BookOpenText />
            <strong>{docTitle}</strong>
            {pagesBuild ? (
              <span className="text-xs text-neutral-500 mr-2">只读</span>
            ) : (
              <Button
                size="icon"
                variant="ghost"
                title="编辑 PRD"
                aria-label="编辑 PRD"
                disabled={!ready || editing !== null}
                onClick={() => {
                  editVersion.current = sessionStorage.getItem(draftKey + '.version') ?? version
                  setMessage('')
                  setRange({ start: 0, end: 0 })
                  setEditing(sessionStorage.getItem(draftKey) ?? doc)
                }}
              >
                <PencilLine />
              </Button>
            )}
            <Button
              size="icon"
              variant="ghost"
              title="导出 Markdown"
              aria-label="导出 Markdown"
              disabled={!ready}
              onClick={() => exportDoc(editing ?? doc, notes, historyNotes)}
            >
              <Download />
            </Button>
            <Button
              size="icon"
              variant="ghost"
              aria-label="收起 PRD"
              title="收起 PRD"
              onClick={() => toggle('doc')}
            >
              <PanelLeftClose />
            </Button>
          </header>
          {editing !== null ? (
            <div className="prd-editor">
              <label>
                <Link2 size={15} />
                插入原型链接
                <select
                  disabled={busy || !!picking}
                  aria-label="插入原型链接"
                  value=""
                  onChange={(e) => insert(e.target.value)}
                >
                  <option value="">选择页面</option>
                  {Object.entries(titles)

                    .map(([k, v]) => (
                      <option key={k} value={k}>
                        {v}
                      </option>
                    ))}
                </select>
              </label>
              <div className="binding-tools">
                {picking ? (
                  <Button size="sm" variant="outline" onClick={() => finishPick()}>
                    <X />
                    取消关联操作
                  </Button>
                ) : (
                  <>
                    <Button size="sm" variant="outline" disabled={busy || !current} onClick={chooseBlock}>
                      <Scan />
                      关联原型
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      disabled={busy || !bound}
                      onClick={() => finishPick('')}
                    >
                      <Unlink />
                      解除关联
                    </Button>
                  </>
                )}
              </div>
              <small className="binding-help" aria-live="polite">
                {failure ||
                  message ||
                  (picking
                    ? '请在原型中点选蓝框区域，按 Esc 取消。'
                    : bound
                      ? '当前关联 · ' + bound
                      : '将光标放入段落或标题，再点「关联原型」。')}
              </small>
              <Textarea
                ref={editor}
                autoFocus
                aria-label="编辑 PRD 正文"
                readOnly={busy || !!picking}
                onSelect={(e) => {
                  if (!picking)
                    setRange({ start: e.currentTarget.selectionStart, end: e.currentTarget.selectionEnd })
                }}
                value={editing}
                onChange={(e) => draft(e.target.value)}
                onKeyDown={(e) => {
                  if ((e.ctrlKey || e.metaKey) && e.key === 's') {
                    e.preventDefault()
                    finish(true)
                  }
                }}
              />
              <small>移动段落时请保留末尾的定位标记。阅读时标记会隐藏。</small>
              <div>
                <Button variant="ghost" size="sm" disabled={!!picking} onClick={() => finish(false)}>
                  取消
                </Button>
                <Button
                  size="sm"
                  disabled={!!picking || busy || !editing.trim()}
                  onClick={() => finish(true)}
                >
                  <Check />
                  保存文档
                </Button>
              </div>
            </div>
          ) : (
            <div className="prd-scroll" ref={scroll} onScroll={track} onClick={clickLink}>
              <div className="prd-eyebrow">
                PRD <span> / </span> 产品需求{' '}
                <small>
                  <Scan size={13} /> 点击段落定位原型
                </small>
              </div>
              {ready ? (
                <Article model={model} active={active} activeChapter={selectedLine} />
              ) : (
                <p>{failure || '正在读取评审文档…'}</p>
              )}
              <section className="prd-notes">
                <h2 id="appendix">
                  附录 · 页面标注 <small>{notes.length}</small>
                </h2>
                {!pagesBuild && (
                  <Button variant="outline" size="sm" disabled={!ready} onClick={add}>
                    <MessageSquarePlus />
                    添加标注
                  </Button>
                )}
                {ready && !notes.length && <p className="notes-empty">暂无补充标注</p>}
                {notes.map((n, i) => (
                  <div className="note-entry" key={n.id} id={'note-' + n.id}>
                    <button
                      className="note-row"
                      onClick={() => locate(n)}
                      aria-label={'定位标注 ' + (i + 1) + ' ' + n.title}
                    >
                      <span>{i + 1}</span>
                      <div>
                        <small>
                          {notePage(n)} <ArrowUpRight size={12} />
                        </small>
                        <strong>{n.title}</strong>
                        <p>{n.text}</p>
                      </div>
                    </button>
                    {!pagesBuild && (
                      <>
                        <Button
                          size="icon"
                          variant="ghost"
                          title="标记已修改并归档"
                          aria-label={'标记已修改 ' + (i + 1)}
                          disabled={busy}
                          onClick={() => saveNote(n, archive(n))}
                        >
                          <Check />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label={'编辑附录标注 ' + (i + 1)}
                          title="编辑标注"
                          onClick={() => setEditingNote(n)}
                        >
                          <PencilLine />
                        </Button>
                      </>
                    )}
                  </div>
                ))}
                <h2 id="note-history">
                  历史备注 <small>{historyNotes.length}</small>
                </h2>
                {ready && !historyNotes.length && <p className="notes-empty">暂无已归档备注</p>}
                {historyNotes.map((n) => (
                  <div className="history-item" key={n.id}>
                    <div>
                      <small>已修改 · {n.archivedAt?.slice(0, 10)}</small>
                      {!pagesBuild && (
                        <Button
                          size="sm"
                          variant="ghost"
                          disabled={busy}
                          onClick={() => saveNote(n, reopen(n))}
                        >
                          恢复为待处理
                        </Button>
                      )}
                    </div>
                    <strong>{n.section || notePage(n)}</strong>
                    <p>{n.text}</p>
                    {n.resolution && <p className="resolution">{n.resolution}</p>}
                    {n.anchor && model.blocks.some((b) => b.marker?.id === n.anchor) && (
                      <button
                        className="history-link"
                        onClick={() => {
                          const element = scroll.current?.querySelector<HTMLElement>(
                            '[data-locate="' + CSS.escape(n.anchor!) + '"]',
                          )
                          element?.scrollIntoView({ block: 'center' })
                          element?.animate([{ background: '#dbeafe' }, { background: 'transparent' }], {
                            duration: 2200,
                          })
                        }}
                      >
                        查看对应段落 ↑
                      </button>
                    )}
                  </div>
                ))}
              </section>
            </div>
          )}
        </aside>
      )}
      {layout.divider('doc')}
      <section
        data-picking={picking ? 'true' : undefined}
        className="prototype-pane"
        aria-label="原型预览"
        data-device={layout.phone ? 'phone' : 'desktop'}
      >
        <div className="review-bar" aria-label="原型工具">
          {!left && (
            <Button size="sm" variant="ghost" aria-label="打开入口和目录" onClick={() => toggle('left')}>
              <PanelLeftOpen />
              目录
            </Button>
          )}
          <DeviceSwitch phone={layout.phone} setPhone={layout.setPhone} />
          <span className="review-where">{titles[current] || '原型预览'}</span>
          <div id="review-profile" />
          <div className="review-tools">
            {picking ? (
              <Button size="sm" variant="outline" onClick={() => finishPick()}>
                <X />
                取消点选
              </Button>
            ) : placing ? (
              <Button size="sm" variant="outline" onClick={stop}>
                <X />
                取消标注
              </Button>
            ) : (
              <>
                <Button
                  size="icon"
                  variant="ghost"
                  aria-label={visible ? '隐藏标注' : '显示标注'}
                  title={visible ? '隐藏标注' : '显示标注'}
                  onClick={() => {
                    localStorage.setItem(projectKey + '.review-pins', visible ? 'no' : 'yes')
                    setVisible(!visible)
                  }}
                >
                  {visible ? <Eye /> : <EyeOff />}
                </Button>
                {!pagesBuild && (
                  <Button size="sm" variant="outline" disabled={!ready || !current} onClick={add}>
                    <MessageSquarePlus />
                    添加标注
                  </Button>
                )}
              </>
            )}
            {!docOpen && !picking && (
              <Button size="sm" variant="ghost" aria-label="打开 PRD" onClick={() => toggle('doc')}>
                <PanelLeftOpen />
                PRD
              </Button>
            )}
          </div>
        </div>
        <div className="prototype-stage">
          <div className="device-screen">
            <div id="prototype">
              <InsidePrototype.Provider value={true}>
                <PhoneMode.Provider value={layout.phone}>{children}</PhoneMode.Provider>
              </InsidePrototype.Provider>
            </div>
            <div id="prototype-overlays" />
          </div>
        </div>
      </section>
      {editingNote && <NoteEditor note={editingNote} save={saveNote} close={() => setEditingNote(null)} />}
      <Pins
        layoutKey={layout.nav + ',' + layout.doc + ',' + layout.phone}
        current={current}
        visible={visible && !picking}
        notes={notes}
        placing={placing}
        stop={stop}
        save={saveNote}
        focus={focus}
        clearFocus={clear}
        notify={setMessage}
        appendix={(id) => goTo('note-' + id)}
      />
      {(!docOpen || editing === null || picking) &&
        (picking || message || placing || failure || status || busy) && (
          <div className="review-message" role="status">
            {failure ||
              (picking
                ? message || '点选要关联的控件或区域'
                : busy
                  ? '正在写入本地文件…'
                  : placing
                    ? '点击原型中的位置添加标注 · Esc 取消'
                    : message || status)}
          </div>
        )}
    </div>
  )
}
