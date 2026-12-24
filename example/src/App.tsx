import { useState } from 'react'
import { ArrowLeft, ArrowRight, Check, CircleCheck, ClipboardCheck, FileDown, MessageCircle, RotateCcw } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { exportURL, page, pageURL, projectKey } from './review/pages'
import { usePage } from './review/use-page'
import './demo.css'

const items = [
  ['flow', '主流程', '从入口到完成，每一步都有可操作的去向。'],
  ['edge', '异常与恢复', '输入不完整时，用户知道如何继续。'],
  ['mobile', '小屏适配', '切到手机视图，检查操作按钮与正文。'],
  ['privacy', '发布范围', '正文、页面标注和历史备注均适合分享。'],
] as const
type Decision = '通过' | '待讨论' | '未检查'
type Draft = { choices: Decision[]; note: string }
const initial: Draft = { choices: ['通过', '未检查', '未检查', '未检查'], note: '' }
const key = projectKey + '.handoff.v1'

function readDraft(): Draft {
  try {
    const value = JSON.parse(sessionStorage.getItem(key) || 'null')
    if (Array.isArray(value?.choices) && value.choices.length === items.length &&
      value.choices.every((v: string) => ['通过','待讨论','未检查'].includes(v)) &&
      typeof value.note === 'string') return value
  } catch { /* Ignore a malformed draft. */ }
  return initial
}

// Quote text as a code block so that reviewer input stays literal in Markdown.
function download(draft: Draft) {
  const lines = items.map(([id, title], index) =>
    '- [' + title + '](' + exportURL(new URL(pageURL('check'))) + '&locate=check-' + id + ') · ' + draft.choices[index])
  const text = ['# 原型评审交接单', '', ...lines, '', '## 补充说明', '',
    ...draft.note.trim().split(/\r?\n/).map(line => '    ' + (line || '无'))].join('\n')
  const link = document.createElement('a')
  link.href = URL.createObjectURL(new Blob([text + '\n'], {type:'text/markdown;charset=utf-8'}))
  link.download = 'review-brief.md'
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 1000)
}

export default function App() {
  usePage(page)
  const [draft, setDraft] = useState(readDraft)
  const [error, setError] = useState('')
  const [confirm, setConfirm] = useState(false)
  const {choices, note} = draft
  const open = choices.filter(v => v === '待讨论').length
  const count = choices.filter(v => v !== '未检查').length
  const ready = count === items.length && (!open || !!note.trim())
  const summary = page === 'brief'
  function change(next: Draft) {
    sessionStorage.setItem(key, JSON.stringify(next))
    setDraft(next)
    setConfirm(false)
    setError('')
  }
  function proceed() {
    if (!ready) {
      const incomplete = choices.indexOf('未检查')
      setError(incomplete !== -1 ? '请先检查「' + items[incomplete][1] + '」。' : '请写下需要讨论的问题。')
      document.getElementById(incomplete !== -1 ? 'choice-' + incomplete : 'reason')?.focus()
      return
    }
    location.assign(pageURL('brief'))
  }
  return <main className="handoff">
    <div className="handoff-top">
      <span><ClipboardCheck size={16}/> 评审交接单</span>
      <span>示例 · 仅当前标签页</span>
    </div>
    <h1>{summary ? '交接摘要' : '发布前自检'}</h1>
    <p>{summary ? '核对结果后下载，分享前请自行检查内容。' : '逐项记录评审结论，生成一份可交接的清单。'}</p>
    <section className="sheet" data-prototype={summary ? 'brief-list' : 'check-list'}>
      <div className="meter" data-prototype={summary ? 'brief-status' : 'check-progress'}>
        <div aria-live="polite"><strong>{count} / 4 已检查</strong>
          <span>{count-open} 通过 · {open} 待讨论</span></div>
        <div className="track">{choices.map((answer, i) =>
          <i key={i} data-value={answer}/>)}</div>
      </div>
      {items.map(([id, title, hint], i) =>
        <div className="item" key={id} data-prototype={summary ? undefined : 'check-'+id}>
          <div><strong>{title}</strong><p>{hint}</p></div>
          {summary ? <span data-value={choices[i]}>{choices[i]}</span> :
            <div role="group" aria-label={title} className="choices">
              {(['通过','待讨论'] as const).map((label,j) =>
                <Button key={label} id={!j ? 'choice-'+i : undefined} size="sm" variant="outline"
                  data-value={label} aria-pressed={choices[i] === label}
                  onClick={() => change({...draft, choices:choices.map((v,k) =>
                    k === i ? (v === label ? '未检查' : label) : v)})}>
                  {j ? <MessageCircle/> : <Check/>}{label}
                </Button>)}
            </div>}
        </div>)}
    </section>
    {summary ? <>
      <section data-prototype="brief-note" className="remarks">
        <strong>补充说明</strong><p>{note.trim() || '无'}</p>
      </section>
      {!ready && <p className="warn" role="status">自检尚未完成，返回填写后可下载。</p>}
      {ready && <p className="ready" role="status"><CircleCheck size={16}/> {open ? '含待讨论项，可导出交接单' : '四项均已通过'}</p>}
      <div className="actions">
        <Button asChild variant="outline"><a href={pageURL('check')}><ArrowLeft/>返回自检</a></Button>
        <span data-prototype="brief-export"><Button disabled={!ready} onClick={()=>download(draft)}><FileDown/>下载 Markdown</Button></span>
      </div>
    </> : <>
      <div className="remarks" data-prototype="check-note">
        <label htmlFor="reason">补充说明 {open ? '（必填）' : '（选填）'}</label>
        <Textarea id="reason" maxLength={240} value={note} onChange={e => change({...draft, note:e.target.value})}
          aria-required={open>0} placeholder="例如，网络异常时，重试能否保留已填内容？"/>
        <small>{note.length} / 240</small>
      </div>
      {error && <p className="warn" role="alert">{error}</p>}
      <div className="actions">
        <Button variant="ghost" onClick={()=>confirm ? change(initial) : setConfirm(true)} onBlur={()=>setConfirm(false)}>
          <RotateCcw/>{confirm ? '确认重置' : '重置示例'}
        </Button>
        <Button data-prototype="check-next" onClick={proceed}>预览摘要<ArrowRight/></Button>
      </div>
    </>}
  </main>
}
