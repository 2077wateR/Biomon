import { useEffect, useMemo, useRef, useState } from 'react'
import {
  chartPeriods, chartStreamUrl, compareInstruments, decodeFuturesTicker, decodeLiveCandle, decodeTicker,
  futuresMarkets, futuresTickerUrl, getCandles, getContracts, getTickers, marketPair, mergeCandles, mergeTickers,
  spotInstruments, spotTickerUrl, subscribe,
  type Candle, type ChartPeriod, type FuturesMarket, type Instrument, type InstrumentId, type Market, type Ticker, type Tickers,
} from './market-data'

type FeedStatus = 'connecting' | 'live' | 'polling' | 'stale'
type MarketStatus = { updated: number; status: FeedStatus }
type Feed = { tickers: Tickers; markets: Record<Market, MarketStatus> }
type Result<T> = { data?: T; pending: boolean; stale?: boolean }
type Catalogue = Partial<Record<FuturesMarket, { instruments: Instrument[]; failed: boolean }>>
const streamFreshMs = 6_000
const chartPointCount = 60
const sparkRefreshMs = 180_000
const markets = ['spot', ...futuresMarkets] as const
const connecting: MarketStatus = { updated: 0, status: 'connecting' }

function poll(controller: AbortController, delay: number, run: () => Promise<void>) {
  let timer: number | undefined
  async function next() {
    await run()
    if (!controller.signal.aborted) timer = window.setTimeout(next, delay)
  }
  void next()
  return () => {
    controller.abort()
    window.clearTimeout(timer)
  }
}

export function useCatalogue(attempt: number) {
  const [catalogue, setCatalogue] = useState<Catalogue>({})
  useEffect(() => {
    const stop = futuresMarkets.map(market => {
      const controller = new AbortController()
      return poll(controller, 60_000, async () => {
        try {
          const instruments = await getContracts(market, controller.signal)
          if (!controller.signal.aborted) setCatalogue(previous => ({ ...previous, [market]: { instruments, failed: false } }))
        } catch {
          if (!controller.signal.aborted) setCatalogue(previous => ({
            ...previous, [market]: { instruments: previous[market]?.instruments ?? [], failed: true },
          }))
        }
      })
    })
    return () => stop.forEach(cancel => cancel())
  }, [attempt])

  return useMemo(() => {
    const perpetuals = futuresMarkets.flatMap(market => catalogue[market]?.instruments ?? []).sort(compareInstruments)
    const instruments = [...spotInstruments, ...perpetuals]
    return {
      instruments,
      byId: new Map(instruments.map(item => [item.id, item])),
      pending: futuresMarkets.some(market => !catalogue[market]),
      failed: futuresMarkets.some(market => catalogue[market]?.failed),
    }
  }, [catalogue])
}

export function useTickers(attempt: number): Feed {
  const [feed, setFeed] = useState<Feed>({
    tickers: {}, markets: { spot: connecting, usdm: connecting, coinm: connecting },
  })

  useEffect(() => {
    const lastStream: Record<Market, number> = { spot: 0, usdm: 0, coinm: 0 }
    const pending = new Map<InstrumentId, Ticker>()
    const activeMarkets = new Set<Market>()
    let flushTimer: number | undefined

    function publish(tickers: Ticker[], sources: Iterable<Market>, status: FeedStatus) {
      const updated = Date.now()
      const updates = Object.fromEntries(Array.from(sources, market => [market, { updated, status }]))
      setFeed(previous => ({
        tickers: mergeTickers(previous.tickers, tickers), markets: { ...previous.markets, ...updates },
      }))
    }

    function queue(market: Market, ticker: Ticker) {
      lastStream[market] = Date.now()
      activeMarkets.add(market)
      const existing = pending.get(ticker.id)
      if (!existing || ticker.time >= existing.time) pending.set(ticker.id, ticker)
      flushTimer ??= window.setTimeout(() => {
        publish([...pending.values()], activeMarkets, 'live')
        pending.clear()
        activeMarkets.clear()
        flushTimer = undefined
      }, 180)
    }

    const stopSpot = subscribe(spotTickerUrl(), payload => {
      const tick = decodeTicker(payload, true)
      if (!tick) return false
      queue('spot', tick)
      return true
    })
    const stopFutures = subscribe(futuresTickerUrl, payload => {
      if (!Array.isArray(payload)) return false
      let hasTicks = false
      for (const event of payload) {
        const tick = decodeFuturesTicker(event)
        if (!tick) continue
        queue(tick.market, tick.ticker)
        hasTicks = true
      }
      return hasTicks
    })

    const stopPolling = markets.map(market => {
      const controller = new AbortController()
      const isLive = () => Date.now() - lastStream[market] < streamFreshMs
      let needsSnapshot = true
      return poll(controller, 8_000, async () => {
        if (!needsSnapshot && isLive()) return
        try {
          const tickers = await getTickers(market, controller.signal)
          needsSnapshot = false
          if (!controller.signal.aborted) publish(tickers, [market], isLive() ? 'live' : 'polling')
        } catch {
          if (!controller.signal.aborted && !isLive()) {
            setFeed(previous => ({ ...previous, markets: {
              ...previous.markets, [market]: { ...previous.markets[market], status: 'stale' },
            } }))
          }
        }
      })
    })

    return () => {
      stopSpot()
      stopFutures()
      stopPolling.forEach(cancel => cancel())
      window.clearTimeout(flushTimer)
    }
  }, [attempt])

  return feed
}

export function useSparklines(visible: Instrument[], attempt: number) {
  const cached = useRef(new Map<InstrumentId, number>())
  const [sparks, setSparks] = useState<Partial<Record<InstrumentId, number[]>>>({})
  // A price sort can move rows within a page on every tick.
  const key = JSON.stringify(visible.map(item => item.id).sort())
  useEffect(() => {
    const controller = new AbortController()
    const ids = JSON.parse(key) as InstrumentId[]
    if (!ids.length) return
    return poll(controller, sparkRefreshMs, async () => {
      const due = ids.filter(id => Date.now() - (cached.current.get(id) ?? 0) >= sparkRefreshMs)
      for (let offset = 0; offset < due.length && !controller.signal.aborted; offset += 4) {
        const batch = await Promise.allSettled(due.slice(offset, offset + 4).map(async id => {
          const candles = await getCandles(id, '1h', 24, controller.signal)
          return { id, closes: candles.map(candle => candle.close) }
        }))
        if (controller.signal.aborted) return
        const updates = batch.flatMap(result => result.status === 'fulfilled' ? [result.value] : [])
        for (const { id } of updates) cached.current.set(id, Date.now())
        if (updates.length) setSparks(previous => ({
          ...previous, ...Object.fromEntries(updates.map(({ id, closes }) => [id, closes])),
        }))
      }
    })
  }, [key, attempt])
  return sparks
}

export function useChart(id: InstrumentId, period: ChartPeriod, retry: number): Result<Candle[]> {
  const key = `${id}:${period}`
  const [result, setResult] = useState<Result<Candle[]> & { key: string }>({ key, pending: true })

  useEffect(() => {
    const interval = chartPeriods[period]
    const { market } = marketPair(id)
    let waitingForStream = false
    let retryTimer: number | undefined
    let snapshot: { controller: AbortController; liveCandles: Map<number, Candle> } | undefined

    async function loadSnapshot() {
      window.clearTimeout(retryTimer)
      snapshot?.controller.abort()
      const controller = new AbortController()
      const liveCandles = new Map<number, Candle>()
      snapshot = { controller, liveCandles }
      try {
        const candles = await getCandles(id, interval, chartPointCount, controller.signal)
        if (controller.signal.aborted) return
        setResult({
          key, pending: false, stale: waitingForStream,
          data: mergeCandles(candles, [...liveCandles.values()], chartPointCount),
        })
      } catch {
        if (controller.signal.aborted) return
        setResult(previous => ({
          key, data: previous.key === key ? previous.data : undefined, pending: false, stale: true,
        }))
        retryTimer = window.setTimeout(loadSnapshot, 24_000)
      } finally {
        if (snapshot?.controller === controller) snapshot = undefined
      }
    }

    const stopStream = subscribe(chartStreamUrl(id, interval), payload => {
      const candle = decodeLiveCandle(payload, market)
      if (!candle) return false
      snapshot?.liveCandles.set(candle.time, candle)
      setResult(previous => previous.key === key && previous.data?.length
        ? { ...previous, data: mergeCandles(previous.data, [candle], chartPointCount) }
        : previous)
      return true
    }, {
      watchMessages: false,
      onConnect: () => {
        if (waitingForStream) {
          waitingForStream = false
          void loadSnapshot()
        }
      },
      onDisconnect: () => {
        waitingForStream = true
        setResult(previous => previous.key === key && previous.data
          ? { ...previous, stale: true }
          : previous)
      },
    })

    void loadSnapshot()
    return () => {
      stopStream()
      snapshot?.controller.abort()
      window.clearTimeout(retryTimer)
    }
  }, [id, key, period, retry])

  return result.key === key ? result : { pending: true }
}
