import { chartPeriods, defaultWatchlist, isInstrumentId, type ChartPeriod, type InstrumentId } from './market-data.ts'

export type Watchlist = { id: string; name: string; codes: InstrumentId[]; pinned: InstrumentId[] }
export type UpdateWatchlists = (update: (lists: Watchlist[]) => Watchlist[], activeId?: string) => void

export type Preferences = {
  watchlists: Watchlist[]
  activeWatchlistId: string
  selected: InstrumentId
  range: ChartPeriod
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object'
}

function readCodes(value: unknown) {
  return Array.isArray(value) ? [...new Set(value.filter(isInstrumentId))] : undefined
}

function pinnedFirst(codes: InstrumentId[], pinned: InstrumentId[]) {
  return [...codes.filter(code => pinned.includes(code)), ...codes.filter(code => !pinned.includes(code))]
}

export function setWatchlistPin(list: Watchlist, code: InstrumentId): Watchlist {
  if (!list.codes.includes(code)) return list
  if (list.pinned.includes(code)) {
    const pinned = list.pinned.filter(value => value !== code)
    return { ...list, pinned, codes: pinnedFirst(list.codes, pinned) }
  }
  return { ...list, pinned: [code, ...list.pinned], codes: [code, ...list.codes.filter(value => value !== code)] }
}

export function removeWatchlistCodes(list: Watchlist, codes: readonly InstrumentId[]): Watchlist {
  return {
    ...list,
    codes: list.codes.filter(code => !codes.includes(code)),
    pinned: list.pinned.filter(code => !codes.includes(code)),
  }
}

export function moveItem<T>(items: T[], from: number, to: number): T[] {
  if (from === to || from < 0 || to < 0 || from >= items.length || to >= items.length) return items
  const updated = [...items]
  const [item] = updated.splice(from, 1)
  updated.splice(to, 0, item)
  return updated
}

export function decodePreferences(value: unknown): Preferences {
  const saved = isRecord(value) ? value : {}
  const watchlists: Watchlist[] = []
  if (Array.isArray(saved.watchlists)) {
    for (const item of saved.watchlists) {
      if (!isRecord(item) || typeof item.id !== 'string' || !item.id || typeof item.name !== 'string') continue
      const name = item.name.trim()
      const codes = readCodes(item.codes)
      if (!name || !codes || watchlists.some(list => list.id === item.id)) continue
      const pinned = readCodes(item.pinned)?.filter(code => codes.includes(code)) ?? []
      watchlists.push({ id: item.id, name, codes: pinnedFirst(codes, pinned), pinned })
    }
  }
  if (!watchlists.length) {
    watchlists.push({ id: 'favorites', name: '自选', codes: readCodes(saved.watching) ?? [...defaultWatchlist], pinned: [] })
  }

  const active = watchlists.find(list => list.id === saved.activeWatchlistId) ?? watchlists[0]
  const range = typeof saved.range === 'string' && Object.hasOwn(chartPeriods, saved.range)
    ? saved.range as ChartPeriod : '1D'
  return {
    watchlists, activeWatchlistId: active.id,
    selected: isInstrumentId(saved.selected) ? saved.selected : 'BTC',
    range,
  }
}
