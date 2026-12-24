import { readFileSync } from 'node:fs'
import { fromMarkdown } from 'mdast-util-from-markdown'
const read = (name) => readFileSync(new URL(name, import.meta.url), 'utf8')
const pages = JSON.parse(read('src/pages.json'))
const notes = JSON.parse(read('docs/annotations.json'))
const doc = read('docs/prototype-spec.md')
if (!doc.trim() || !Array.isArray(notes) || !Object.keys(pages).length)
  throw Error('请检查正文、备注数组和页面清单')
for (const [id, label] of Object.entries(pages)) {
  if (!/^[a-z][a-z0-9]*$/.test(id) || typeof label !== 'string' || !label.trim())
    throw Error('页面 ID 或名称无效 ' + id)
}
let count = 0
function walk(node, parent) {
  const fail = (reason) => {
    throw Error('docs/prototype-spec.md 第 ' + node.position.start.line + ' 行，' + reason)
  }
  if (
    (node.type === 'link' || node.type === 'definition') &&
    node.url.startsWith('#page-') &&
    !Object.hasOwn(pages, node.url.slice(6))
  )
    fail('页面不存在 ' + node.url)
  if (node.type === 'html' && /^<!--\s*prototype:/.test(node.value)) {
    const m = node.value.match(/^<!--[ \t]*prototype:([a-z][a-z0-9]*)-[A-Za-z0-9-]+[ \t]*-->$/)
    if (!m || !Object.hasOwn(pages, m[1])) fail('检查标记和页面 ID ' + node.value)
    if (
      !((parent.type === 'heading' && [2, 3].includes(parent.depth)) || parent.type === 'paragraph') ||
      parent.children.at(-1) !== node ||
      !tree.children.includes(parent)
    )
      fail('定位标记应放在顶层段落、二级或三级标题末尾')
    count++
  }
  node.children?.forEach((child) => walk(child, node))
}
const tree = fromMarkdown(doc)
walk(tree)
for (const n of notes)
  if (!n.archivedAt && !Object.hasOwn(pages, n.page)) throw Error('待处理标注未找到页面 ' + n.page)
console.log(
  '已检查 ' + Object.keys(pages).length + ' 个页面标识和 ' + count + ' 个正文标记。请在浏览器核对控件定位。',
)
