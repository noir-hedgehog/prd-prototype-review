// File access is deliberately limited to the two review documents.
import { createHash, randomUUID } from 'node:crypto'
import { readFileSync, writeFileSync, mkdirSync, renameSync, rmSync } from 'node:fs'
import { isDeepStrictEqual } from 'node:util'
import { join } from 'node:path'
import type { Plugin } from 'vite'
import type { Note } from './src/review/types.ts'

const root = import.meta.dirname
const docPath = join(root, 'docs', 'prototype-spec.md')
const pinPath = join(root, 'docs', 'annotations.json')
const history = join(root, '.review-history')
const hash = (s: string) => createHash('sha256').update(s).digest('hex')
class Conflict extends Error {}
function validate(notes: Note[]) {
  if (!Array.isArray(notes)) throw Error('标注应为数组')
  const seen = new Set<string>()
  for (const n of notes) {
    if (
      !n ||
      !['id', 'selector', 'text', 'title', 'page'].every(
        (k) => typeof n[k as keyof Note] === 'string' && String(n[k as keyof Note]).trim(),
      ) ||
      !/^[a-zA-Z0-9_-]{1,128}$/.test(n.id) ||
      seen.has(n.id) ||
      ![n.x, n.y].every((v) => typeof v === 'number' && v >= 0 && v <= 1) ||
      [n.anchor, n.section, n.resolution, n.archivedAt].some((v) => v !== undefined && typeof v !== 'string')
    )
      throw Error('无效或重复的标注')
    seen.add(n.id)
  }
}
function replace(file: string, previous: string, value: string) {
  if (previous === value) return
  mkdirSync(history, { recursive: true })
  writeFileSync(join(history, hash(previous) + (file === docPath ? '.md' : '.json')), previous)
  const tmp = file + '.' + randomUUID() + '.tmp'
  try {
    writeFileSync(tmp, value, { flag: 'wx' })
    renameSync(tmp, file)
  } finally {
    rmSync(tmp, { force: true })
  }
}
type Change =
  | { action: 'document'; doc: string; version: string }
  | { action: 'note'; previous: Note | null; note: Note | null }
// Synchronous compare and replace in one local Vite process, after body parsing.
function workspace(change?: Change) {
  const doc = readFileSync(docPath, 'utf8')
  const raw = readFileSync(pinPath, 'utf8')
  const notes: Note[] = JSON.parse(raw)
  validate(notes)
  if (change === undefined) return { doc, notes, version: hash(doc), notesVersion: hash(raw) }
  if (change.action === 'document') {
    if (change.version !== hash(doc)) throw new Conflict('正文已更新，请先复制草稿再重新打开并合并。')
    if (typeof change.doc !== 'string' || !change.doc.trim()) throw Error('正文不能为空')
    replace(docPath, doc, change.doc)
  } else if (change.action === 'note') {
    const { previous, note } = change
    if (previous !== null) validate([previous])
    if (note !== null) validate([note])
    if (!previous && !note) throw Error('缺少标注')
    const id = (previous || note)!.id
    const idx = notes.findIndex((n) => n.id === id)
    if (!isDeepStrictEqual(notes[idx] ?? null, previous) || (note && note.id !== id))
      throw new Conflict('标注已更新，请重新打开后修改。')
    if (!note) notes.splice(idx, 1)
    else if (idx < 0) notes.push(note)
    else notes[idx] = note
    replace(pinPath, raw, JSON.stringify(notes, null, 2) + '\n')
  } else throw Error('不支持的操作')
  return workspace()
}
export function reviewFiles(editable: boolean): Plugin {
  return {
    name: 'review-files',
    configureServer(server) {
      if (!editable) return
      server.middlewares.use('/api/review', async (req, res) => {
        res.setHeader('Content-Type', 'application/json; charset=utf-8')
        res.setHeader('Cache-Control', 'no-store')
        const host = req.headers.host
        if (
          !host ||
          !/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host) ||
          !['GET', 'POST'].includes(req.method || '') ||
          (req.method === 'POST' &&
            (req.headers.origin !== 'http://' + host ||
              req.headers['content-type']?.split(';')[0] !== 'application/json'))
        ) {
          res.statusCode = 403
          res.end(JSON.stringify({ error: '仅允许本机同源读写' }))
          return
        }
        try {
          let change: Change | undefined
          if (req.method === 'POST') {
            let raw = ''
            req.setEncoding('utf8')
            for await (const part of req) {
              raw += part
              if (raw.length > 4 * 1024 * 1024) throw Error('评审内容过大')
            }
            change = JSON.parse(raw)
          }
          res.end(JSON.stringify(workspace(change)))
        } catch (e) {
          res.statusCode = e instanceof Conflict ? 409 : 400
          res.end(JSON.stringify({ error: e instanceof Error ? e.message : '无法处理评审文件' }))
        }
      })
    },
    generateBundle() {
      const data = workspace()
      this.emitFile({ type: 'asset', fileName: 'review/prototype-spec.md', source: data.doc })
      this.emitFile({ type: 'asset', fileName: 'review/annotations.json', source: readFileSync(pinPath) })
    },
  }
}
