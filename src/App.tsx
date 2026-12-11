import { useEffect, useMemo, useRef, useState, type RefObject } from 'react'
import { Card } from '@astryxdesign/core/Card'
import { HStack, VStack } from '@astryxdesign/core/Layout'
import { Pagination } from '@astryxdesign/core/Pagination'
import { Text } from '@astryxdesign/core/Text'
import { ArrowDownUp, ChevronDown, ChevronUp, CircleDot, Minus, Pin, Plus, RefreshCw, Search, Star, X } from 'lucide-react'
import { clock, direction, percent, price, volume } from './format'
import {
  chartPeriods, compareInstruments, instrumentLabel, marketPair, searchInstruments,
  type ChartPeriod, type Instrument, type InstrumentId, type Tickers,
} from './market-data'
import { useCatalogue, useChart, useSparklines, useTickers } from './market-feed'
import { decodePreferences, moveItem, removeWatchlistCodes, type Preferences, type UpdateWatchlists, type Watchlist } from './preferences'
import { PriceTick } from './PriceTick'
import { CoinGlyph, PriceChart, Sparkline } from './visuals'
import { WatchlistControls, WatchlistGroupStrip } from './WatchlistControls'
import { useWatchlistReorder } from './useWatchlistReorder'

declare global {
  interface Window {
    biomonDesktop?: {
      isPinned: () => Promise<boolean>
      togglePin: () => Promise<boolean>
      minimize: () => Promise<void>
      close: () => Promise<void>
    }
  }
}

const desktop = window.biomonDesktop
const preferencesKey = 'biomon.preferences.v2'
const legacyPreferencesKey = 'biomon.preferences.v1'
const periodKeys = Object.keys(chartPeriods) as ChartPeriod[]
const pageSize = 18
type SortColumn = 'code' | 'price' | 'change'
type SortDirection = 'ascending' | 'descending'
type Sort = { column: SortColumn; direction: SortDirection }

function loadPreferences(): Preferences {
  try {
    const saved = localStorage.getItem(preferencesKey) ?? localStorage.getItem(legacyPreferencesKey)
    return decodePreferences(JSON.parse(saved ?? 'null'))
  } catch {
    return decodePreferences(null)
  }
}

function WindowBar({ openSearch }: { openSearch: () => void }) {
  const [pinned, setPinned] = useState(false)
  useEffect(() => { void desktop?.isPinned().then(setPinned) }, [])
  return (
    <header className={'window-bar' + (desktop ? ' is-native' : '')}>
      <h1 className="wordmark">
        <img src="./biomon.svg" width="25" height="25" alt="" draggable={false}/>
        Biomon
      </h1>
      <HStack className="window-actions" gap={0.5} vAlign="center">
        <button type="button" className="icon-button" title="搜索币种 (Ctrl+K)" aria-label="搜索币种"
          aria-haspopup="dialog" onClick={openSearch}><Search size={16} aria-hidden="true"/></button>
        {desktop && <>
          <button type="button" className="icon-button pin-button" title="窗口置顶" aria-label="窗口置顶" aria-pressed={pinned}
            onClick={() => { void desktop.togglePin().then(setPinned) }}><Pin size={15} aria-hidden="true"/></button>
          <button type="button" className="icon-button" title="最小化窗口" aria-label="最小化窗口"
            onClick={() => { void desktop.minimize() }}><Minus size={16} aria-hidden="true"/></button>
          <button type="button" className="icon-button close-window" title="关闭窗口" aria-label="关闭窗口"
            onClick={() => { void desktop.close() }}><X size={16} aria-hidden="true"/></button>
        </>}
      </HStack>
    </header>
  )
}

function FavoriteButton({ coin, watching, toggle }: {
  coin: Instrument; watching: boolean; toggle: (id: InstrumentId) => void
}) {
  const label = `${coin.market === 'spot' ? coin.code : instrumentLabel(coin)} 自选`
  return (
    <button type="button" className="icon-button favorite" aria-label={label}
      aria-pressed={watching} title={watching ? '移出自选' : '加入自选'} onClick={() => toggle(coin.id)}>
      <Star size={16} aria-hidden="true"/>
    </button>
  )
}

function InstrumentName({ coin, showSpotPair = false }: { coin: Instrument; showSpotPair?: boolean }) {
  const spot = coin.market === 'spot'
  return (
    <VStack className="instrument-name" gap={0}>
      <strong>
        {spot && !showSpotPair ? coin.code : coin.symbol}
        {!spot && <>{' '}<Text type="inherit" size="xsm" color="inherit">永续</Text></>}
      </strong>
      <small>{coin.isStock || spot ? coin.name : coin.code}</small>
    </VStack>
  )
}

function SeriesPanel({ coin, period, setPeriod }: { coin: Instrument; period: ChartPeriod; setPeriod: (period: ChartPeriod) => void }) {
  const [retry, setRetry] = useState(0)
  const result = useChart(coin.id, period, retry)
  const candles = result.data
  const showChart = candles && candles.length >= 2
  return (
    <>
      <section className="range-controls" role="group" aria-label="走势周期">
        {periodKeys.map(value => <button key={value} type="button" className="range-button"
          aria-pressed={period === value} onClick={() => setPeriod(value)}>{value}</button>)}
        <output className="panel-note">{result.stale && showChart ? '走势更新中断' : ''}</output>
      </section>
      {showChart ? (
        <PriceChart key={coin.id + period} candles={candles} period={period}
          quote={coin.quote} precision={coin.priceDecimals} market={coin.market}
          label={`${instrumentLabel(coin)} ${period} 周期`}/>
      ) : (
        <section className="chart-empty" role="status">
          {result.pending ? '正在获取走势…' : '暂时无法获取走势'}
          {!result.pending && <button type="button" className="text-button" onClick={() => setRetry(value => value + 1)}>重试</button>}
        </section>
      )}
    </>
  )
}

type FeaturedProps = {
  coin: Instrument; tickers: Tickers; watching: boolean; toggle: (code: InstrumentId) => void;
  period: ChartPeriod; setPeriod: (period: ChartPeriod) => void
}

function Featured({ coin, tickers, watching, toggle, period, setPeriod }: FeaturedProps) {
  const ticker = tickers[coin.id]
  const quoteVolume = ticker && (coin.market !== 'coinm' ? ticker.volume
    : coin.contractSize === undefined ? undefined : ticker.volume * coin.contractSize)
  const stockTitle = coin.isStock ? `${coin.symbol} 永续` : undefined
  const subtitle = coin.isStock || coin.market === 'spot' ? coin.name : `${coin.symbol}永续`
  return (
    <section aria-label="选中币种行情">
      <Card padding={0}>
        <div className="quote-card">
          <div className="quote-head">
            <CoinGlyph coin={coin}/>
            <div className="quote-name">
              <h2 title={stockTitle}>{stockTitle ?? <>{coin.code}<small>/ {coin.quote}</small></>}</h2>
              <p title={subtitle}>{subtitle}</p>
            </div>
            <FavoriteButton coin={coin} watching={watching} toggle={toggle}/>
          </div>
          <div className="quote-value">
            <strong><PriceTick key={coin.id} value={ticker?.price} precision={coin.priceDecimals}/></strong>
            <span className={'change-chip ' + direction(ticker?.change)}>{percent(ticker?.change)}</span>
            <span className="quote-period">24h</span>
          </div>
          <section className="quote-view" aria-label="走势图">
            <SeriesPanel coin={coin} period={period} setPeriod={setPeriod}/>
          </section>
          <dl className="quote-stats">
            <div><dt>24h 最高</dt><dd>{price(ticker?.high, coin.priceDecimals)}</dd></div>
            <div><dt>24h 最低</dt><dd>{price(ticker?.low, coin.priceDecimals)}</dd></div>
            <div><dt>24h 额 ({coin.quote})</dt><dd>{volume(quoteVolume)}</dd></div>
          </dl>
        </div>
      </Card>
    </section>
  )
}

type MarketsProps = {
  selected: InstrumentId; watchlists: Watchlist[]; activeList: Watchlist; tickers: Tickers;
  catalogue: ReturnType<typeof useCatalogue>; attempt: number;
  select: (code: InstrumentId) => void; openSearch: () => void;
  selectWatchlist: (id: string) => void; updateWatchlists: UpdateWatchlists; scroll: RefObject<HTMLElement | null>
}

const sortLabels = { code: '币种', price: '现价', change: '涨跌幅' }

function MarketSortHeader({ column, sort, changeSort }: {
  column: SortColumn; sort: Sort | null; changeSort: (column: SortColumn) => void
}) {
  const direction = sort?.column === column ? sort.direction : undefined
  const Icon = direction === 'ascending' ? ChevronUp : direction === 'descending' ? ChevronDown : ArrowDownUp
  const name = column === 'change' ? '24h 涨跌幅' : sortLabels[column]
  return (
    <th scope="col" aria-sort={direction}>
      <button type="button" className="sort-button" aria-label={'按 ' + name + '排序'}
        title={'按 ' + name + '排序'} onClick={() => changeSort(column)}>
        {sortLabels[column]} <Icon size={11} aria-hidden="true"/>
      </button>
    </th>
  )
}

function Markets({ selected, watchlists, activeList, tickers, catalogue, attempt, select, openSearch,
  selectWatchlist, updateWatchlists, scroll }: MarketsProps) {
  const [sort, setSort] = useState<Sort | null>(null)
  const [page, setPage] = useState(1)
  const [frozenOrder, setFrozenOrder] = useState<InstrumentId[] | null>(null)
  const tableBody = useRef<HTMLTableSectionElement>(null)
  const swallowRowClick = useRef(false)
  const watching = activeList.codes
  const rows = (frozenOrder ?? watching).flatMap(id => catalogue.byId.get(id) ?? [])
  const pinned = new Set(activeList.pinned)
  if (sort && !frozenOrder) {
    const { column, direction } = sort
    const factor = direction === 'ascending' ? 1 : -1
    rows.sort((a, b) => {
      if (pinned.has(a.id) || pinned.has(b.id)) return Number(pinned.has(b.id)) - Number(pinned.has(a.id))
      if (column === 'code') return factor * compareInstruments(a, b)
      const x = tickers[a.id]?.[column]
      const y = tickers[b.id]?.[column]
      if (x === undefined) return y === undefined ? 0 : 1
      if (y === undefined) return -1
      return factor * (x - y)
    })
  }

  const currentPage = Math.min(page, Math.max(1, Math.ceil(rows.length / pageSize)))
  const pageOffset = (currentPage - 1) * pageSize
  const visible = rows.slice(pageOffset, pageOffset + pageSize)
  const sparks = useSparklines(visible, attempt)
  const drag = useWatchlistReorder({
    rows: visible.map(coin => ({ id: coin.id, label: coin.code, pinned: pinned.has(coin.id) })),
    list: tableBody, scroll, positionOffset: pageOffset, move: reorderRows,
    onDragChange: dragging => {
      if (dragging) {
        swallowRowClick.current = true
        tableBody.current?.querySelector<HTMLElement>('[data-dragging] .market-coin')?.focus({ preventScroll: true })
        if (sort) setFrozenOrder(rows.map(coin => coin.id))
      } else {
        setFrozenOrder(null)
      }
    },
  })

  function reorderRows(from: number, to: number) {
    const order = moveItem(rows.map(coin => coin.id), pageOffset + from, pageOffset + to)
    const available = new Set(order)
    updateWatchlists(lists => lists.map(list => {
      if (list.id !== activeList.id) return list
      const members = new Set(list.codes)
      const currentOrder = order.filter(id => members.has(id))
      let index = 0
      return { ...list, codes: list.codes.map(id => available.has(id) ? currentOrder[index++] : id) }
    }))
    setSort(null)
  }

  function resetPage() {
    setFrozenOrder(null)
    setPage(1)
  }

  function changeSort(column: SortColumn) {
    setPage(1)
    const first = column === 'code' ? 'ascending' : 'descending'
    setSort(previous => {
      if (previous?.column !== column) return { column, direction: first }
      if (previous.direction === first) return { column, direction: first === 'ascending' ? 'descending' : 'ascending' }
      return null
    })
  }

  function chooseWatchlist(id: string) {
    if (activeList.id !== id) setSort(null)
    selectWatchlist(id)
    resetPage()
  }

  return (
    <section className="markets" aria-labelledby="watch-heading">
      <header className="markets-head">
        <h2 id="watch-heading">关注列表</h2>
        <HStack gap={1} vAlign="center">
          <button type="button" className="add-button" onClick={openSearch}><Plus size={14} aria-hidden="true"/>添加币种</button>
          <WatchlistControls watchlists={watchlists} active={activeList}
            choose={chooseWatchlist}
            update={(apply, id) => { updateWatchlists(apply, id); resetPage(); setSort(null) }}/>
        </HStack>
      </header>
      <WatchlistGroupStrip watchlists={watchlists} activeId={activeList.id} choose={chooseWatchlist}/>
      {visible.length > 0 && <table className="market-table">
        <caption className="visually-hidden">行情及各交易对的报价币种</caption>
        <thead><tr>
          <MarketSortHeader column="code" sort={sort} changeSort={changeSort}/>
          <th scope="col">24h 趋势</th>
          <MarketSortHeader column="price" sort={sort} changeSort={changeSort}/>
          <MarketSortHeader column="change" sort={sort} changeSort={changeSort}/>
        </tr></thead>
        <tbody ref={tableBody} className="watchlist-order"
          onPointerMove={drag.follow} onPointerUp={event => drag.finish(event.pointerId, event.clientY)}
          onPointerCancel={event => drag.finish(event.pointerId)}
          onLostPointerCapture={event => drag.finish(event.pointerId)}
          onKeyDown={event => {
            if (event.key === 'Escape' && drag.cancel()) {
              event.preventDefault()
              event.stopPropagation()
            }
          }}>
        {visible.map((coin, index) => {
          const tick = tickers[coin.id]
          const { first, last } = drag.bounds(index)
          const canDrag = first < last
          return <tr key={coin.id} data-selected={coin.id === selected} data-row-id={coin.id}
            data-reorderable={canDrag || undefined} data-drop={drag.drop?.id === coin.id ? drag.drop.side : undefined}
            onPointerDown={event => {
              if (!event.isPrimary || event.button !== 0) return
              swallowRowClick.current = false
              if (!canDrag || !(event.target instanceof Element) || event.target.closest('button:not(.market-coin)')) return
              if (event.pointerType === 'touch' && !event.target.closest('.market-coin')) return
              drag.start(event, index)
            }}
            onClick={event => {
              if (event.detail > 0 && swallowRowClick.current) {
                swallowRowClick.current = false
                return
              }
              select(coin.id)
            }}>
            <th scope="row">
              <button type="button" className="market-coin" aria-label={`查看 ${coin.market === 'spot' ? coin.code : instrumentLabel(coin)} 行情`}
                aria-description={coin.isStock ? coin.name : undefined}
                aria-pressed={coin.id === selected} title={instrumentLabel(coin)}
                aria-keyshortcuts={canDrag ? 'Alt+ArrowUp Alt+ArrowDown' : undefined}
                onKeyDown={event => {
                  if (!canDrag || !event.altKey || (event.key !== 'ArrowUp' && event.key !== 'ArrowDown')) return
                  event.preventDefault()
                  drag.moveBy(index, event.key === 'ArrowUp' ? -1 : 1)
                }}>
                <CoinGlyph coin={coin}/>
                <InstrumentName coin={coin}/>
              </button>
            </th>
            <td><Sparkline values={sparks[coin.id]}/></td>
            <td className="market-price"><PriceTick value={tick?.price} precision={coin.priceDecimals}/></td>
            <td className={'market-change ' + direction(tick?.change)}>{percent(tick?.change)}</td>
          </tr>
        })}</tbody>
      </table>}
      <p className="visually-hidden" role="status">{drag.message}</p>
      {rows.length > pageSize && <HStack hAlign="center" padding={1}>
        <Pagination page={currentPage} totalItems={rows.length} pageSize={pageSize} size="sm" variant="compact"
          label="行情翻页" onChange={setPage}/>
      </HStack>}
      {!rows.length && <section className="watch-empty">
        <Star size={22} aria-hidden="true"/>
        <p>{watching.length ? (catalogue.pending ? '正在获取自选合约…' : '自选合约暂不可用') : '自选列表为空'}</p>
        <button type="button" className="text-button" onClick={openSearch}>添加币种</button>
      </section>}
    </section>
  )
}

function showCoinSearch(dialog: HTMLDialogElement | null) {
  if (!dialog || dialog.open) return
  dialog.showModal()
  dialog.querySelector('input')?.focus()
}

function CoinSearch({ dialog, catalogue, watching, select, toggle }: {
  dialog: React.RefObject<HTMLDialogElement | null>; catalogue: ReturnType<typeof useCatalogue>; watching: InstrumentId[];
  select: (id: InstrumentId) => void; toggle: (id: InstrumentId) => void
}) {
  const [query, setQuery] = useState('')
  const [page, setPage] = useState(1)
  const list = useRef<HTMLUListElement>(null)
  const results = useMemo(() => searchInstruments(catalogue.instruments, query), [catalogue.instruments, query])
  const currentPage = Math.min(page, Math.max(1, Math.ceil(results.length / pageSize)))

  function changePage(next: number) {
    setPage(next)
    list.current?.scrollTo({ top: 0 })
  }

  return (
    <dialog ref={dialog} className="coin-dialog" aria-labelledby="search-heading"
      onClose={() => { setQuery(''); changePage(1) }}>
      <header className="dialog-header"><h1 id="search-heading">查找币种和合约</h1>
        <form method="dialog">
          <button type="submit" className="icon-button" aria-label="关闭搜索"><X size={18} aria-hidden="true"/></button>
        </form>
      </header>
      <label className="search-input">
        <Search size={17} aria-hidden="true"/>
        <span className="visually-hidden">搜索交易对或中文名称</span>
        <input type="search" placeholder="搜索交易对或中文名称" value={query}
          onChange={event => { setQuery(event.target.value); changePage(1) }}
          onKeyDown={event => {
            if (event.key === 'Escape' && event.currentTarget.value) {
              event.preventDefault()
              dialog.current?.close()
            }
          }}/>
      </label>
      <ul ref={list} className="search-results">
        {results.slice((currentPage - 1) * pageSize, currentPage * pageSize).map(coin => <li key={coin.id}>
          <button type="button" className="search-result" onClick={() => { select(coin.id); dialog.current?.close() }}>
            <CoinGlyph coin={coin}/>
            <InstrumentName coin={coin} showSpotPair/>
          </button>
          <FavoriteButton coin={coin} watching={watching.includes(coin.id)} toggle={toggle}/>
        </li>)}
      </ul>
      {!results.length && <p className="search-empty" role="status">
        {catalogue.pending ? '正在获取永续合约…' : catalogue.failed ? '部分永续合约目录暂时无法获取' : '没有找到匹配的交易对'}
      </p>}
      {results.length > pageSize && <HStack hAlign="center">
        <Pagination page={currentPage} totalItems={results.length} pageSize={pageSize} size="sm" variant="compact"
          label="搜索结果翻页" onChange={changePage}/>
      </HStack>}
    </dialog>
  )
}

const statuses = { connecting: '连接中', live: '实时', polling: '轮询', stale: '行情延迟' } as const

export function App() {
  const [preferences, setPreferences] = useState(loadPreferences)
  const [attempt, setAttempt] = useState(0)
  const { tickers, markets } = useTickers(attempt)
  const catalogue = useCatalogue(attempt)
  const { status, updated } = markets[marketPair(preferences.selected).market]
  const dialog = useRef<HTMLDialogElement>(null)
  const content = useRef<HTMLElement>(null)
  const selectedCoin = catalogue.byId.get(preferences.selected)
  const activeList = preferences.watchlists.find(list => list.id === preferences.activeWatchlistId) ?? preferences.watchlists[0]

  useEffect(() => {
    try { localStorage.setItem(preferencesKey, JSON.stringify(preferences)) } catch { /* Keep preferences for this session. */ }
  }, [preferences])

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        if (!document.querySelector('dialog[open]')) showCoinSearch(dialog.current)
      }
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [])

  function select(selected: InstrumentId) {
    setPreferences(previous => previous.selected === selected ? previous : { ...previous, selected })
  }
  function toggle(code: InstrumentId) {
    setPreferences(previous => ({
      ...previous,
      watchlists: previous.watchlists.map(list => {
        if (list.id !== previous.activeWatchlistId) return list
        return list.codes.includes(code) ? removeWatchlistCodes(list, [code]) : { ...list, codes: [...list.codes, code] }
      }),
    }))
  }
  function selectWatchlist(activeWatchlistId: string) {
    setPreferences(previous => ({ ...previous, activeWatchlistId }))
  }
  const updateWatchlists: UpdateWatchlists = (update, activeId) => {
    setPreferences(previous => {
      const watchlists = update(previous.watchlists)
      const preferredId = activeId ?? previous.activeWatchlistId
      const active = watchlists.find(list => list.id === preferredId) ?? watchlists[0]
      return active ? { ...previous, watchlists, activeWatchlistId: active.id } : previous
    })
  }
  function openSearch() {
    showCoinSearch(dialog.current)
  }

  return (
    <div className="app-shell">
      <WindowBar openSearch={openSearch}/>
      <main ref={content} className="app-content">
        {selectedCoin ? <Featured coin={selectedCoin} tickers={tickers} watching={activeList.codes.includes(selectedCoin.id)}
          toggle={toggle} period={preferences.range} setPeriod={range => setPreferences(previous => ({ ...previous, range }))}/>
          : <section className="chart-empty" role="status">
              {catalogue.pending ? '正在获取已选合约…' : `${marketPair(preferences.selected).symbol} 暂无合约资料`}
              <button type="button" className="text-button" onClick={openSearch}>选择交易对</button>
            </section>}
        <Markets selected={preferences.selected} watchlists={preferences.watchlists} activeList={activeList} tickers={tickers}
          catalogue={catalogue} attempt={attempt} select={select} openSearch={openSearch}
          selectWatchlist={selectWatchlist} updateWatchlists={updateWatchlists} scroll={content}/>
      </main>
      <footer className="status-bar">
        <span className={'feed-status ' + status} role="status"><CircleDot size={12} aria-hidden="true"/>{statuses[status]}</span>
        <span className="status-time">{updated ? <><span>更新</span> <time dateTime={new Date(updated).toISOString()}>{clock(updated)}</time></> : '等待行情'}</span>
        <button type="button" className="icon-button reconnect" title="重新连接行情" aria-label="重新连接行情"
          onClick={() => setAttempt(value => value + 1)}><RefreshCw size={13} aria-hidden="true"/></button>
      </footer>
      <CoinSearch dialog={dialog} catalogue={catalogue} watching={activeList.codes} select={select} toggle={toggle}/>
    </div>
  )
}
