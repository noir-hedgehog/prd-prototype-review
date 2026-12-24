import { mkdirSync, cpSync } from 'node:fs'
import { resolve, basename, dirname, relative, isAbsolute } from 'node:path'
import { fileURLToPath } from 'node:url'
const root = fileURLToPath(new URL('../', import.meta.url))
const template = resolve(root, 'assets/workspace')
const example = process.argv.length === 4 && process.argv[3] === "--example"
if (process.argv.length !== 3 && !example) throw Error('请提供一个新目录，例如 node scripts/create.mjs ../my-review')
const target = resolve(process.argv[2])
const rel = relative(root, target)
if (!isAbsolute(rel) && rel.split(/[\\/]/)[0] !== '..') throw Error('请选择技能目录以外的新位置。')
mkdirSync(dirname(target), { recursive: true })
try {
  mkdirSync(target)
} catch (err) {
  if (err.code === 'EEXIST') throw Error('目标已存在，请选择新的目录。现有文件未改动。')
  throw err
}
cpSync(template, target, {
  recursive: true,
  errorOnExist: true,
  force: false,
  filter: (p) =>
    !['node_modules', 'dist', '.review-history', '.DS_Store', '.git'].includes(basename(p)) &&
    !basename(p).startsWith('.env'),
})
if (example) {
  cpSync(resolve(root, "example"), target, {
    recursive: true,
    filter: (p) => ![".git", "node_modules", "dist", ".review-history", ".DS_Store"].includes(basename(p)) &&
      !basename(p).startsWith(".env"),
  })
}
console.log('已创建 ' + target + '。进入目录，依次执行 npm ci 和 npm run dev。')
