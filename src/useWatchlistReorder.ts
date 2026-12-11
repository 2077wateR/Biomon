import { useEffect, useLayoutEffect, useRef, useState, type PointerEvent, type RefObject } from 'react'

export type ReorderRow = { id: string; label: string; pinned?: boolean }

type Slot = { index: number; id: string; side: 'before' | 'after' }
type Drag = {
  pointer: number; handle: HTMLElement; row: HTMLElement; from: number; first: number; last: number
  start: number; y: number; scrollStart: number; frame: number; lastTick: number
}

export function useWatchlistReorder({ rows, list, scroll, move, onDragChange, positionOffset = 0 }: {
  rows: ReorderRow[]
  list: RefObject<HTMLElement | null>
  scroll: RefObject<HTMLElement | null>
  move: (from: number, to: number) => void
  onDragChange?: (dragging: boolean) => void
  positionOffset?: number
}) {
  const drag = useRef<Drag | null>(null)
  const animation = useRef<{ before: Map<string, number>; id: string; focus?: HTMLElement } | null>(null)
  const [drop, setDrop] = useState<Slot | null>(null)
  const [message, setMessage] = useState('')
  const firstUnpinned = rows.findIndex(row => !row.pinned)
  const pinnedCount = firstUnpinned === -1 ? rows.length : firstUnpinned

  function rowNodes() {
    return Array.from(list.current?.children ?? []) as HTMLElement[]
  }

  function bounds(index: number) {
    return index < pinnedCount
      ? { first: 0, last: pinnedCount - 1 }
      : { first: pinnedCount, last: rows.length - 1 }
  }

  function commit(from: number, to: number) {
    if (from === to) return
    const nodes = rowNodes()
    const focus = document.activeElement
    animation.current = {
      before: new Map(nodes.map(node => [node.dataset.rowId!, node.getBoundingClientRect().top])),
      id: rows[from].id,
      focus: focus instanceof HTMLElement && nodes[from]?.contains(focus) ? focus : undefined,
    }
    move(from, to)
    setMessage(`${rows[from].label} 已移到第 ${positionOffset + to + 1} 位`)
  }

  function moveBy(index: number, step: number) {
    if (drag.current) return
    const { first, last } = bounds(index)
    commit(index, Math.max(first, Math.min(last, index + step)))
  }

  useLayoutEffect(() => {
    const pending = animation.current
    if (!pending) return
    animation.current = null
    const nodes = rowNodes()
    const moved = nodes.find(node => node.dataset.rowId === pending.id)
    moved?.scrollIntoView({ block: 'nearest' })
    if (pending.focus) {
      const focus = !pending.focus.matches(':disabled') && moved?.contains(pending.focus)
        ? pending.focus : moved?.querySelector<HTMLElement>('.watchlist-grip, .market-coin')
      focus?.focus({ preventScroll: true })
    }
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    for (const row of nodes) {
      const before = pending.before.get(row.dataset.rowId!)
      if (before === undefined) continue
      const offset = before - row.getBoundingClientRect().top
      if (Math.abs(offset) >= 1) row.animate([{ translate: `0 ${offset}px` }, { translate: '0 0' }], 130)
    }
  })

  useEffect(() => () => {
    if (drag.current) cancelAnimationFrame(drag.current.frame)
  }, [])

  function updatePreview(current: Drag): Slot | null {
    const container = scroll.current!
    const peers = rowNodes().slice(current.first, current.last + 1).filter(node => node !== current.row)
    const viewport = container.getBoundingClientRect()
    const y = Math.min(viewport.bottom, Math.max(viewport.top, current.y))
    const origin = list.current!.getBoundingClientRect().top
    const next = peers.findIndex(node => y < origin + node.offsetTop + node.offsetHeight / 2)
    const index = current.first + (next === -1 ? peers.length : next)
    current.row.style.translate = `0 ${y - current.start + container.scrollTop - current.scrollStart}px`
    if (index === current.from) return null
    return next === -1
      ? { index, id: peers[peers.length - 1].dataset.rowId!, side: 'after' }
      : { index, id: peers[next].dataset.rowId!, side: 'before' }
  }

  function canPreview(current: Drag) {
    return list.current && scroll.current && list.current.children.item(current.from) === current.row
      && list.current.children.length > current.last
  }

  function tick(now: number) {
    const current = drag.current
    if (!current) return
    if (!canPreview(current)) {
      finish(current.pointer)
      return
    }
    const viewport = scroll.current!
    const rect = viewport.getBoundingClientRect()
    const band = Math.min(current.row.offsetHeight, rect.height / 3)
    const edge = Math.max(0, current.y - rect.bottom + band) - Math.max(0, rect.top + band - current.y)
    const speed = band ? Math.max(-2, Math.min(2, edge / band)) : 0
    viewport.scrollTop += speed * Math.min(now - current.lastTick, 30) / 2
    current.lastTick = now
    const slot = updatePreview(current)
    setDrop(previous => previous?.id === slot?.id && previous?.side === slot?.side ? previous : slot)
    current.frame = requestAnimationFrame(tick)
  }

  function start(event: PointerEvent<HTMLElement>, from: number) {
    if (event.button !== 0 || !event.isPrimary || drag.current || !scroll.current) return
    const { first, last } = bounds(from)
    const row = list.current?.children.item(from)
    if (first === last || !(row instanceof HTMLElement)) return
    const handle = event.currentTarget
    handle.setPointerCapture(event.pointerId)
    drag.current = {
      pointer: event.pointerId, handle, row, from, first, last,
      start: event.clientY, y: event.clientY, scrollStart: scroll.current.scrollTop, frame: 0, lastTick: 0,
    }
  }

  function follow(event: PointerEvent<HTMLElement>) {
    const current = drag.current
    if (!current || current.pointer !== event.pointerId) return
    current.y = event.clientY
    if (current.frame || Math.abs(current.y - current.start) < 4) return
    const from = rowNodes().indexOf(current.row)
    if (from < 0) {
      finish(current.pointer)
      return
    }
    Object.assign(current, bounds(from), { from })
    current.row.dataset.dragging = 'true'
    list.current!.dataset.dragging = 'true'
    current.lastTick = performance.now()
    current.frame = requestAnimationFrame(tick)
    onDragChange?.(true)
  }

  function finish(pointer: number, y?: number) {
    const current = drag.current
    if (!current || current.pointer !== pointer) return
    drag.current = null
    cancelAnimationFrame(current.frame)
    if (y !== undefined && current.frame && canPreview(current)) {
      current.y = y
      const slot = updatePreview(current)
      if (slot) commit(current.from, slot.index)
    }
    current.row.style.removeProperty('translate')
    delete current.row.dataset.dragging
    if (list.current) delete list.current.dataset.dragging
    setDrop(null)
    if (current.handle.hasPointerCapture(pointer)) current.handle.releasePointerCapture(pointer)
    if (current.frame) onDragChange?.(false)
  }

  function cancel() {
    if (!drag.current) return false
    finish(drag.current.pointer)
    setMessage('已取消拖动')
    return true
  }

  return { drop, message, bounds, commit, moveBy, start, follow, finish, cancel }
}
