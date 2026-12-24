import { useEffect, useRef, useState } from 'react'
import { pagesBuild } from './pages'
import type { Note } from './notes'

type Workspace = { doc: string; notes: Note[]; version: string; notesVersion: string; notice?: string }
const empty: Workspace = { doc: '', notes: [], version: '', notesVersion: '' }

async function snapshot(): Promise<Workspace> {
  const offline = document.getElementById('review-snapshot')
  if (offline) return JSON.parse(offline.textContent || '{}') as Workspace
  const [doc, notes] = await Promise.all(
    ['prototype-spec.md', 'annotations.json'].map((file) => fetch('./review/' + file, { cache: 'no-cache' })),
  )
  if (!doc.ok || !notes.ok) throw new Error('快照读取失败')
  const annotations = await notes.json()
  if (!Array.isArray(annotations)) throw new Error('无效的评审备注')
  return { doc: await doc.text(), notes: annotations, version: 'snapshot', notesVersion: 'snapshot' }
}

async function request(change?: object): Promise<Workspace> {
  const response = await fetch('/api/review', {
    cache: 'no-store',
    ...(change && {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(change),
    }),
  })
  const result = await response.json()
  if (!response.ok) throw new Error(result.error || '无法读写本地文件')
  return result
}

export function useReviewData() {
  const [data, setData] = useState(empty)
  const [failure, setFailure] = useState('')
  const [status, setStatus] = useState('')
  const [busy, setBusy] = useState(false)
  const writing = useRef(false)
  const generation = useRef(0)
  useEffect(() => {
    let disposed = false,
      reading = false,
      loaded = false
    if (pagesBuild) {
      snapshot().then(
        (result) => {
          if (!disposed) setData(result)
        },
        () => {
          if (!disposed) setFailure('无法读取评审快照，请刷新页面重试。')
        },
      )
      return () => {
        disposed = true
      }
    }
    async function refresh() {
      if (
        reading ||
        writing.current ||
        (loaded && (document.hidden || document.querySelector('.pin-bubble,.prd-editor,[role=dialog]')))
      )
        return
      const start = generation.current
      reading = true
      try {
        const result = await request()
        if (disposed || generation.current !== start) return
        loaded = true
        setData((prev) =>
          prev.version === result.version && prev.notesVersion === result.notesVersion ? prev : result,
        )
        if (result.notice) setStatus(result.notice)
        setFailure('')
      } catch {
        if (!disposed && start === generation.current) setFailure('暂时无法读取本地评审文件，正在重试。')
      } finally {
        reading = false
      }
    }
    refresh()
    const timer = window.setInterval(refresh, 5000)
    window.addEventListener('focus', refresh)
    return () => {
      disposed = true
      clearInterval(timer)
      window.removeEventListener('focus', refresh)
    }
  }, [])
  useEffect(() => {
    if (!status) return
    const id = window.setTimeout(() => setStatus(''), 4200)
    return () => clearTimeout(id)
  }, [status])
  async function save(change: object, message: string) {
    if (pagesBuild || writing.current || !data.version) return false
    writing.current = true
    generation.current++
    setBusy(true)
    setFailure('')
    setStatus('')
    try {
      const result = await request(change)
      setData(result)
      setStatus(message)
      return true
    } catch (e) {
      setFailure(
        e instanceof Error && !(e instanceof TypeError) ? e.message : '文件未保存，请检查本地服务后重试。',
      )
      return false
    } finally {
      writing.current = false
      setBusy(false)
    }
  }
  return {
    ...data,
    busy,
    status,
    failure,
    ready: !!data.version,
    saveDoc: (doc: string, version: string) =>
      save({ action: 'document', doc, version }, '已保存到 docs/prototype-spec.md'),
    saveNote: (previous: Note | null, note: Note | null) =>
      save({ action: 'note', previous, note }, '已保存到 docs/annotations.json'),
  }
}
