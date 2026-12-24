// Usage: node tests/smoke.cjs <static example URL or file URL>
const {chromium} = require('playwright')
const assert = require('node:assert/strict')
const fs = require('node:fs/promises')
const url = process.argv[2]
if (!url) throw Error('Pass the URL of the built example')

async function run(browser) {
  const p = await browser.newPage({viewport:{width:1440,height:900}})
  const errors = []
  p.on('pageerror', e => errors.push(e.message))
  p.on('request', r => { if(r.method() !== 'GET') errors.push(r.method() + ' ' + r.url()) })
  p.setDefaultTimeout(8500)
  const button = (name) => p.getByRole('button',{name,exact:true})
  const focus = (id) => p.locator('[data-prototype="'+id+'"].prd-highlight')
  await p.goto(url,{timeout:45000})
  await p.locator('.prd-copy h1').waitFor()
  assert.equal(await button('编辑 PRD').count(),0)
  assert.equal(await button('添加标注').count(),0)
  const markers = await p.locator('.prd-copy [data-locate]').evaluateAll(nodes => nodes.map(el=>el.dataset.locate))
  assert.equal(markers.length,11)
  for (const id of markers) {
    await p.locator('.prd-copy [data-locate="'+id+'"]').click()
    await focus(id).waitFor()
    await p.keyboard.press('Escape')
  }
  assert.ok(await button('下载 Markdown').isDisabled())
  await p.getByText('返回自检',{exact:true}).click()
  await button('预览摘要').click()
  assert.match(await p.getByRole('alert').innerText(), /异常与恢复/)
  for (const [i, value] of [[1,'待讨论'],[2,'通过'],[3,'通过']]) {
    await p.locator('.choices').nth(i).getByRole('button',{name:value}).click()
  }
  await p.locator('#reason').fill('   ')
  await button('预览摘要').click()
  assert.match(await p.getByRole('alert').innerText(), /问题/)
  await p.locator('#reason').fill('测试问题')
  await button('手机原型').click()
  await button('预览摘要').click()
  await p.getByText('3 通过 · 1 待讨论').waitFor()
  await p.reload()
  await p.getByText('测试问题',{exact:true}).waitFor()
  for (const [label,expected] of [['下载 Markdown','测试问题'],['导出 Markdown','历史备注']]) {
    const result = p.waitForEvent('download')
    await button(label).click()
    const data = await fs.readFile(await (await result).path(),'utf8')
    assert.ok(data.includes(expected))
    assert.ok(!data.includes('file:///'))
  }
  await button('桌面原型').click()
  await p.getByText('返回自检',{exact:true}).click()
  await button('重置示例').click()
  await button('确认重置').click()
  await p.getByText('1 / 4 已检查').waitFor()
  await p.locator('.pin-dot').first().click()
  await p.getByRole('dialog',{name:'标注详情'}).waitFor()
  await button('关闭标注').click()
  await p.setViewportSize({width:390,height:844})
  await p.reload()
  await button('打开 PRD').click()
  await p.locator('[data-locate="brief-note"]').click()
  await focus('brief-note').waitFor()
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth <= innerWidth &&
    document.querySelector('#prototype').scrollWidth <= document.querySelector('#prototype').clientWidth))
  assert.deepEqual(errors,[])
  console.log('PASS: 11 targets, notes, validation, session, exports, phone, cross-page navigation and read-only requests')
}
;(async()=>{
  const browser=await chromium.launch()
  try {await run(browser)} finally {await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
