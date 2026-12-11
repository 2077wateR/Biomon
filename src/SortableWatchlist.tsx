import { useRef, type ReactNode, type RefObject } from 'react'
import { IconButton } from '@astryxdesign/core/IconButton'
import { Item } from '@astryxdesign/core/Item'
import { HStack } from '@astryxdesign/core/Layout'
import { ChevronUp, GripHorizontal } from 'lucide-react'

import { useWatchlistReorder, type ReorderRow } from './useWatchlistReorder'

export type WatchlistRow = ReorderRow & { leading?: ReactNode; actions?: ReactNode }

export function SortableWatchlist({ rows, label, scroll, move }: {
  rows: WatchlistRow[]
  label: string
  scroll: RefObject<HTMLDivElement | null>
  move: (from: number, to: number) => void
}) {
  const list = useRef<HTMLOListElement>(null)
  const { drop, message, bounds, commit, moveBy, start, follow, finish, cancel } =
    useWatchlistReorder({ rows, list, scroll, move })

  return (
    <>
      <ol ref={list} className="watchlist-order" aria-label={label}>
        {rows.map((row, index) => {
          const { first, last } = bounds(index)
          return (
            <li key={row.id} data-row-id={row.id} data-drop={drop?.id === row.id ? drop.side : undefined}>
              <Item label={row.label} labelLines={1} density="compact" startContent={row.leading}
                endContent={<HStack gap={0.5} vAlign="center">
                  {row.actions}
                  <IconButton label={`移到顶部 ${row.label}`} tooltip="移到顶部" variant="ghost" size="sm"
                    icon={<ChevronUp size={16} aria-hidden="true"/>} isDisabled={index === first}
                    onClick={() => commit(index, first)}/>
                  <button type="button" className="icon-button watchlist-grip" aria-label={`拖动 ${row.label}`}
                    aria-description="可用上下方向键调整位置" title="按住拖动，或用上下方向键调整"
                    disabled={first === last}
                    onPointerDown={event => start(event, index)} onPointerMove={follow}
                    onPointerUp={event => finish(event.pointerId, event.clientY)}
                    onPointerCancel={event => finish(event.pointerId)}
                    onLostPointerCapture={event => finish(event.pointerId)}
                    onKeyDown={event => {
                      if (event.key === 'Escape' && cancel()) {
                        event.preventDefault()
                        event.stopPropagation()
                      }
                      if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return
                      event.preventDefault()
                      moveBy(index, event.key === 'ArrowUp' ? -1 : 1)
                    }}><GripHorizontal size={17} aria-hidden="true"/></button>
                </HStack>}/>
            </li>
          )
        })}
      </ol>
      <p className="visually-hidden" role="status">{message}</p>
    </>
  )
}
