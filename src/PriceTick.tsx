import { useLayoutEffect, useRef } from 'react'
import { price } from './format'

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')

export function PriceTick({ value, precision }: { value?: number; precision?: number }) {
  const ref = useRef<HTMLSpanElement>(null)
  const previous = useRef(value)

  useLayoutEffect(() => {
    const before = previous.current
    previous.current = value
    if (before === undefined || value === undefined || price(before, precision) === price(value, precision) || reducedMotion.matches) return

    const highlight = value > before ? 'var(--positive-bg)' : 'var(--negative-bg)'
    const pulse = ref.current?.animate([{ backgroundColor: highlight }, { backgroundColor: 'transparent' }], 480)
    return () => pulse?.cancel()
  }, [value, precision])

  return <span ref={ref} className="price-tick">{price(value, precision)}</span>
}
