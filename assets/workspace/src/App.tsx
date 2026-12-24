import { PanelsTopLeft } from 'lucide-react'
import { page, titles } from './review/pages'
import { usePage } from './review/use-page'
import type { ComponentType } from 'react'

// Register your page components here. Unimplemented pages show an empty canvas.
const screens: Record<string, ComponentType> = {}

function Canvas() {
  return (
    <main className="blank-page">
      <header>{titles[page]}</header>
      <section data-prototype={page + '-canvas'}>
        <PanelsTopLeft size={30} strokeWidth={1.4} aria-hidden="true" />
        <h1>空白画布</h1>
        <p>在 src/App.tsx 中接入页面组件</p>
      </section>
    </main>
  )
}
export default function App() {
  usePage(page)
  const Screen = Object.hasOwn(screens, page) ? screens[page] : Canvas
  return <Screen />
}
