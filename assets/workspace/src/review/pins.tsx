import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Check, PencilLine, Trash2, X, BookOpenText } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog'
import { pagesBuild } from './pages'
import { archive, manualNote, notePage, type Note } from './notes'
import { centerTarget } from './highlights'

function target(note: Note) {
  const root = document.getElementById('prototype')
  try {
    return note.selector === ':scope' ? root : root?.querySelector<HTMLElement>(note.selector)
  } catch {
    return null
  }
}
function clamp(n: number, a: number, b: number) {
  return Math.max(a, Math.min(b, n))
}
type Position = { x: number; y: number }
type Marker = Position & { note: Note; number: number }
type Props = {
  layoutKey: string
  current: string
  notes: Note[]
  visible: boolean
  placing: boolean
  focus: string
  stop: () => void
  clearFocus: () => void
  appendix: (id: string) => void
  save: (previous: Note | null, next: Note | null) => Promise<boolean>
  notify: (msg: string) => void
}
function Bubble({
  note,
  pos,
  number,
  close,
  save,
  appendix,
}: {
  note: Note
  number: number
  pos: Position
  close: () => void
  save: Props['save']
  appendix: Props['appendix']
}) {
  const [edit, setEdit] = useState(!number)
  const [text, setText] = useState(note.text)
  const [confirm, setConfirm] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const box = ref.current!,
      area = document.getElementById('prototype')!.getBoundingClientRect()
    const w = box.offsetWidth,
      h = box.offsetHeight
    const left = pos.x + w + 30 < area.right ? pos.x + 22 : pos.x - w - 22
    box.style.left = clamp(left, area.left + 8, area.right - w - 8) + 'px'
    box.style.top = clamp(pos.y - 24, area.top + 8, area.bottom - h - 8) + 'px'
  })
  async function submit() {
    if (text.trim() && (await save(number ? note : null, { ...note, text: text.trim() }))) close()
  }
  return (
    <div className="pin-bubble" role="dialog" aria-label={number ? '标注详情' : '添加标注'} ref={ref}>
      <div className="pin-head">
        <span>{number ? '#' + number : '新标注'}</span>
        <strong>{note.title}</strong>
        <Button size="icon" variant="ghost" aria-label="关闭标注" onClick={close}>
          <X />
        </Button>
      </div>
      {edit ? (
        <>
          <Textarea
            autoFocus
            rows={4}
            value={text}
            aria-label="标注内容"
            placeholder="写下这个位置的说明…"
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') submit()
            }}
          />
          <div className="pin-tools">
            <Button size="sm" variant="ghost" onClick={close}>
              取消
            </Button>
            <Button size="sm" disabled={!text.trim()} onClick={submit}>
              <Check />
              保存标注
            </Button>
          </div>
        </>
      ) : confirm ? (
        <>
          <p>从页面和附录中删除这条标注？</p>
          <div className="pin-tools">
            <Button variant="ghost" size="sm" onClick={() => setConfirm(false)}>
              取消
            </Button>
            <Button
              size="sm"
              variant="destructive"
              onClick={async () => {
                if (await save(note, null)) close()
              }}
            >
              确认删除
            </Button>
          </div>
        </>
      ) : (
        <>
          <p>{note.text}</p>
          <div className="pin-tools">
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                close()
                appendix(note.id)
              }}
            >
              <BookOpenText />
              查看附录
            </Button>
            {!pagesBuild && (
              <>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={async () => {
                    if (await save(note, archive(note))) close()
                  }}
                >
                  标记已修改
                </Button>
                <Button
                  size="icon"
                  variant="ghost"
                  aria-label="编辑标注"
                  title="编辑标注"
                  onClick={() => setEdit(true)}
                >
                  <PencilLine />
                </Button>
                <Button
                  size="icon"
                  variant="ghost"
                  aria-label="删除标注"
                  title="删除标注"
                  onClick={() => setConfirm(true)}
                >
                  <Trash2 />
                </Button>
              </>
            )}
          </div>
        </>
      )}
    </div>
  )
}
export function NoteEditor({ note, save, close }: { note: Note; save: Props['save']; close: () => void }) {
  const [text, setText] = useState(note.text)
  const [remove, setRemove] = useState(false)
  return (
    <Dialog
      open
      onOpenChange={(v) => {
        if (!v) close()
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{remove ? '删除标注' : '编辑标注'}</DialogTitle>
          <DialogDescription>
            {notePage(note)} · {note.title}
          </DialogDescription>
        </DialogHeader>
        {remove ? (
          <p>从原型和文档附录中删除这条标注？</p>
        ) : (
          <Textarea aria-label="标注内容" rows={5} value={text} onChange={(e) => setText(e.target.value)} />
        )}
        <div className="pin-tools">
          {!remove && (
            <Button size="sm" variant="ghost" className="mr-auto" onClick={() => setRemove(true)}>
              <Trash2 />
              删除标注
            </Button>
          )}
          <Button size="sm" variant="outline" onClick={() => (remove ? setRemove(false) : close())}>
            取消
          </Button>
          <Button
            size="sm"
            variant={remove ? 'destructive' : 'default'}
            disabled={!remove && !text.trim()}
            onClick={async () => {
              if (await save(note, remove ? null : { ...note, text: text.trim() })) close()
            }}
          >
            {remove ? '确认删除' : '保存标注'}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}

export function Pins({
  layoutKey,
  current,
  notes,
  visible,
  placing,
  stop,
  save,
  appendix,
  focus,
  clearFocus,
  notify,
}: Props) {
  const [active, setActive] = useState<Note | null>(null)
  const [markers, setMarkers] = useState<Marker[]>([])
  const [draft, setDraft] = useState<Note | null>(null)
  function close() {
    setActive(null)
    setDraft(null)
  }
  useEffect(() => {
    close()
  }, [current, visible])
  useEffect(() => {
    if (placing) close()
  }, [placing])
  useEffect(() => {
    if (!focus) return
    const n = notes.find((n) => n.id === focus)
    if (!n) {
      const timeout = setTimeout(() => {
        clearFocus()
        notify('本地文件中没有这条标注')
      }, 2500)
      return () => clearTimeout(timeout)
    }
    const start = performance.now()
    const timer = window.setInterval(() => {
      const el = target(n)
      if (n.page === current && el && el.getClientRects().length) {
        centerTarget(el)
        setActive(n)
        clearFocus()
        clearInterval(timer)
      } else if (performance.now() - start > 2300) {
        clearFocus()
        appendix(n.id)
        notify('当前页面未显示该位置，已定位到附录。')
        clearInterval(timer)
      }
    }, 80)
    return () => clearInterval(timer)
  }, [focus, current, notes, clearFocus, notify])
  useEffect(() => {
    const el = active && target(active)
    el?.classList.add('pin-highlight')
    return () => el?.classList.remove('pin-highlight')
  }, [active])
  useEffect(() => {
    const root = document.getElementById('prototype')!
    function key(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        stop()
        close()
      }
    }
    function outside(e: Event) {
      if (
        e.target instanceof Element &&
        !e.target.closest('.pin-bubble,.pin-dot,.device-switch,.splitter') &&
        !draft
      )
        close()
    }
    document.addEventListener('keydown', key)
    document.addEventListener('pointerdown', outside)
    if (placing) root.classList.add('placing')
    let hovered: HTMLElement | undefined
    function node(e: MouseEvent) {
      if (!(e.target instanceof Element)) return
      const el =
        e.target.closest<HTMLElement>('button,input,textarea,a,select,label,[role=combobox],td,th') ||
        e.target.closest<HTMLElement>('*:not(svg):not(path)')
      if (el && root.contains(el)) return el
    }
    function hover(e: PointerEvent) {
      hovered?.classList.remove('pin-hover')
      hovered = node(e)
      hovered?.classList.add('pin-hover')
    }
    function select(e: MouseEvent) {
      e.preventDefault()
      e.stopPropagation()
      const el = node(e)
      if (!el) return
      hovered?.classList.remove('pin-hover')
      setDraft(manualNote(el, current, e.clientX, e.clientY))
      stop()
    }
    function block(e: Event) {
      e.preventDefault()
      e.stopPropagation()
    }
    if (placing) {
      root.addEventListener('pointermove', hover, true)
      root.addEventListener('pointerdown', block, true)
      root.addEventListener('mousedown', block, true)
      root.addEventListener('click', select, true)
    }
    return () => {
      root.classList.remove('placing')
      hovered?.classList.remove('pin-hover')
      root.removeEventListener('pointermove', hover, true)
      root.removeEventListener('pointerdown', block, true)
      root.removeEventListener('mousedown', block, true)
      root.removeEventListener('click', select, true)
      document.removeEventListener('keydown', key)
      document.removeEventListener('pointerdown', outside)
    }
  }, [current, placing, draft, stop])
  useLayoutEffect(() => {
    if (!visible || placing) {
      setMarkers([])
      return
    }
    const root = document.getElementById('prototype')!
    let frame = 0
    function measure() {
      frame = 0
      const area = root.getBoundingClientRect(),
        next: Marker[] = []
      for (const [i, note] of [...notes, ...(draft ? [draft] : [])].entries()) {
        if (note.page !== current) continue
        const el = target(note)
        if (!el || !el.getClientRects().length) continue
        const b = el.getBoundingClientRect()
        const rawX = b.left + b.width * note.x,
          rawY = b.top + b.height * note.y
        const scroller = el.closest('[data-review-scroll]')?.getBoundingClientRect()
        if (scroller && (rawX < scroller.left - 1 || rawX > scroller.right + 1)) continue
        let x = clamp(rawX, area.left + 15, area.right - 23)
        if (rawY < area.top || rawY > area.bottom) continue
        const y = clamp(rawY, area.top + 24, area.bottom - 4)
        for (let j = 0; j < 10 && next.some((m) => Math.hypot(m.x - x, m.y - y) < 28); j++) {
          x = rawX > (area.left + area.right) / 2 ? x - 30 : x + 30
        }
        next.push({ note, x, y, number: note === draft ? 0 : i + 1 })
      }
      setMarkers(next)
    }
    function schedule() {
      if (!frame) frame = requestAnimationFrame(measure)
    }
    const resize = new ResizeObserver(schedule),
      observer = new MutationObserver(schedule)
    resize.observe(root)
    resize.observe(root.closest('.prototype-pane')!)
    const content = root.querySelector('main')
    if (content) resize.observe(content)
    observer.observe(root, { childList: true, subtree: true, attributes: true, characterData: true })
    window.addEventListener('resize', schedule)
    window.addEventListener('scroll', schedule, true)
    measure()
    return () => {
      resize.disconnect()
      observer.disconnect()
      window.removeEventListener('resize', schedule)
      window.removeEventListener('scroll', schedule, true)
      cancelAnimationFrame(frame)
    }
  }, [notes, current, visible, draft, placing, layoutKey])
  const selected = markers.find((m) => m.note.id === (draft || active)?.id)
  return (
    <>
      {markers.map(({ x, y, number, note }) => (
        <button
          key={note.id}
          className={
            'pin-dot' + (selected?.note.id === note.id ? ' selected' : '') + (note.manual ? ' custom' : '')
          }
          style={{ left: x, top: y }}
          title={note.title + ' · ' + note.text}
          aria-label={'标注 ' + number + ' ' + notePage(note) + ' ' + note.title}
          onClick={() => {
            if (!draft) setActive(active?.id === note.id ? null : note)
          }}
        >
          {number || '+'}
        </button>
      ))}
      {selected && (
        <Bubble
          key={selected.note.id}
          note={selected.note}
          number={selected.number}
          pos={selected}
          close={close}
          save={save}
          appendix={appendix}
        />
      )}
    </>
  )
}
