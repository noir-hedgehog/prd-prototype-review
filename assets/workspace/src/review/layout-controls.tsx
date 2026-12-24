import { useEffect, useRef, type PointerEvent } from 'react'
import { Monitor, Smartphone } from 'lucide-react'
import { Button } from '@/components/ui/button'

export function Divider({
  side,
  size,
  min,
  max,
  move,
  reset,
}: {
  side: 'nav' | 'doc'
  size: number
  min: number
  max: number
  move: (v: number) => void
  reset: () => void
}) {
  const drag = useRef<{ start: number; size: number } | null>(null)
  function begin(e: PointerEvent<HTMLDivElement>) {
    if (e.button !== 0) return
    e.currentTarget.setPointerCapture(e.pointerId)
    drag.current = { start: e.clientX, size }
    document.body.classList.add('resizing')
  }
  function end() {
    drag.current = null
    document.body.classList.remove('resizing')
  }
  useEffect(() => end, [])
  return (
    <div
      className={'splitter splitter-' + side}
      role="separator"
      tabIndex={0}
      aria-label={side === 'nav' ? '调节导航栏宽度' : '调节文档与原型宽度'}
      aria-orientation="vertical"
      aria-valuemin={min}
      aria-valuemax={max}
      aria-valuenow={size}
      aria-valuetext={size + ' 像素'}
      title="拖动调整宽度，双击恢复默认布局"
      onPointerDown={begin}
      onPointerMove={(e) => {
        if (drag.current) move(drag.current.size + e.clientX - drag.current.start)
      }}
      onLostPointerCapture={end}
      onPointerCancel={end}
      onDoubleClick={reset}
      onKeyDown={(e) => {
        const step = e.shiftKey ? 32 : 8
        const actions: Record<string, number> = {
          ArrowLeft: size - step,
          ArrowRight: size + step,
          Home: min,
          End: max,
        }
        if (e.key === 'Enter') {
          e.preventDefault()
          reset()
        } else if (Object.hasOwn(actions, e.key)) {
          e.preventDefault()
          move(actions[e.key])
        }
      }}
    >
      <span />
    </div>
  )
}

export function DeviceSwitch({ phone, setPhone }: { phone: boolean; setPhone: (v: boolean) => void }) {
  return (
    <div className="device-switch" role="group" aria-label="原型显示方式">
      <Button
        size="sm"
        variant="ghost"
        aria-label="桌面原型"
        title="桌面原型"
        aria-pressed={!phone}
        onClick={() => setPhone(false)}
      >
        <Monitor />
        <span>桌面</span>
      </Button>
      <Button
        size="sm"
        variant="ghost"
        aria-label="手机原型"
        title="手机原型 · 390 px"
        aria-pressed={phone}
        onClick={() => setPhone(true)}
      >
        <Smartphone />
        <span>手机</span>
      </Button>
    </div>
  )
}
