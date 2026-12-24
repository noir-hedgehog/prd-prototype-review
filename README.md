# PRD 与原型评审

把一份 Markdown PRD 和能实际操作的多页原型放在同一个工作区。点正文里的需求，右侧会切换页面并框出对应控件。评审意见直接标在控件上，处理后保留在历史备注中。

**[在线操作示例](https://noir-hedgehog.github.io/prd-prototype-review/)**　·　[示例 PRD](example/docs/prototype-spec.md)　·　[离线 HTML](https://github.com/noir-hedgehog/prd-prototype-review/releases/latest/download/review.html)　·　[下载项目与 Skill](https://github.com/noir-hedgehog/prd-prototype-review/releases/latest)　·　[完整使用指南](references/使用指南.md)

[![点击 PRD 中的异常与恢复，右侧自动框出对应检查项](docs/workspace.png)](https://noir-hedgehog.github.io/prd-prototype-review/?page=check&locate=check-edge)

## 用一分钟走完一次评审

1. [打开示例](https://noir-hedgehog.github.io/prd-prototype-review/)，点击正文「异常与恢复」。在手机上先点顶部 **PRD**。
2. 将该项设为「待讨论」，其余项目设为「通过」。先留空说明并点「预览摘要」，观察校验提示。
3. 填上问题，再预览并下载交接单。点开 Markdown 中的检查项链接，验证它是否定位到原型。
4. 试试 [直接定位小屏适配](https://noir-hedgehog.github.io/prd-prototype-review/?page=check&locate=check-mobile) 或 [查看历史备注](https://noir-hedgehog.github.io/prd-prototype-review/?doc=history)。文档栏的导出按钮下载的是整份 PRD，包含标注附录与历史。

示例中的交接单仅保存在当前浏览器标签页内，无需注册，也不会提交审批。下载离线版后用桌面浏览器直接打开 `review.html`。

## 本地使用

需要 Node.js 22.12+ 与 npm。仓库同时是 Codex Skill 和独立 React 模板，不使用 Codex 也可以创建项目。

```sh
git clone https://github.com/noir-hedgehog/prd-prototype-review.git
cd prd-prototype-review
node scripts/create.mjs ../my-review --example
cd ../my-review
npm ci
npm run dev
```

想从空白开始，创建时去掉 `--example`。目标目录必须在仓库外且尚不存在。生成的项目包含完整源码，之后可以独立维护。要安装为 Skill，请按[安装指南](references/使用指南.md)操作。

| 工作方式 | 正文与标注 | 原型操作 |
| --- | --- | --- |
| 本机开发服务 | 可编辑、关联、归档和恢复，写入项目 docs 目录 | 可操作 |
| GitHub Pages | 只读快照，可导出 | 可操作 |
| 单文件 HTML | 内嵌快照，离线可读 | 自带示例支持离线操作 |

## 接入自己的需求

在生成的项目中编辑 `docs/prototype-spec.md`。在 `src/pages.json` 注册页面 ID，在 `src/App.tsx` 挂载 React 组件。以下示例使用 `check` 页面。

```md
[打开自检页](#page-check)

未完成检查时，提示第一个遗漏项。<!-- prototype:check-edge -->
```

```tsx
<section data-prototype="check-edge">异常与恢复</section>
```

也可以在本地编辑器选中段落，点「关联原型」后点选控件，再保存文档。标注保存在 `docs/annotations.json`，旧文件备份在 `.review-history/`。

## 构建与分享

在生成的项目中运行 `npm run check` 检查类型和正文标记，运行 `npm run build` 输出静态站点，`npm run preview` 预览。将 `dist/` 的内容部署到站点根目录或子路径。需要独立文件时运行 `npm run offline`，打开 `dist/review.html`。新增网络资源、动态导入等需要另行验证离线能力。

**发布前请检查正文、模拟数据、标注和归档历史。** 静态只读限制编辑，不提供保密或登录保护。不要将本机可编辑服务直接暴露到公网。

## 仓库结构与验证

- [assets/workspace](assets/workspace) 为共用模板，[example](example) 只保存自带示例的页面、样式、PRD 与标注。创建脚本组合两者。
- [scripts/create.mjs](scripts/create.mjs) 负责生成独立目录。[SKILL.md](SKILL.md) 是 Codex 入口。
- [浏览器测试](tests/smoke.cjs) 覆盖 11 个定位点、跨页、只读请求、校验、设备切换、刷新、标注和两种导出。在本仓库安装测试依赖后执行以下命令。也可将最后一个参数替换为本地静态站点或离线文件 URL。

```sh
npm install --no-save --package-lock=false playwright
npx playwright install chromium
node tests/smoke.cjs https://noir-hedgehog.github.io/prd-prototype-review/
```

线上示例来自 `gh-pages` 分支的静态构建。更新 `main` 源码后需要重新生成示例并发布。
