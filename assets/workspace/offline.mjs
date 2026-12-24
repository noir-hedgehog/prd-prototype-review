import { readFileSync, writeFileSync } from 'node:fs'

const read = path => readFileSync(new URL('./dist/' + path, import.meta.url), 'utf8')
const html = read('index.html')
const entry = html.match(/<script type="module"[^>]* src="\.\/(assets\/[^"]+\.js)"><\/script>/)
const style = html.match(/<link rel="stylesheet"[^>]* href="\.\/(assets\/[^"]+\.css)">/)
if (!entry || !style) throw Error('无法识别入口，请检查 Vite 构建产物')
const snapshot = JSON.stringify({
  doc: read('review/prototype-spec.md'),
  notes: JSON.parse(read('review/annotations.json')),
  version: 'snapshot',
  notesVersion: 'snapshot',
}).replaceAll('<', '\\u003c')
const script = read(entry[1]).replace(/<\/script/gi, '<\\/script')
const css = read(style[1]).replace(/<\/style/gi, '<\\/style')
const bundle = html
  .replace(entry[0], () => '<script type="application/json" id="review-snapshot">' + snapshot +
    '</script><script type="module">' + script + '</script>')
  .replace(style[0], () => '<style>' + css + '</style>')
writeFileSync(new URL('./dist/review.html', import.meta.url), bundle)
console.log('已生成 dist/review.html。默认模板与自带示例支持离线查看，扩展项目的外部资源需另行打包。')
