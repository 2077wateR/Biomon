import { stockNames } from './stock-names.ts'

export type Ticker = {
  id: InstrumentId
  symbol: string
  price: number
  change: number
  high: number
  low: number
  volume: number
  time: number
}

export type Tickers = Partial<Record<InstrumentId, Ticker>>

export type Candle = {
  time: number
  open: number
  high: number
  low: number
  close: number
  // Quote asset volume for spot and USDⓈ-M, contract count for COIN-M.
  volume: number
}

export const coins = [
  { code: 'BTC', name: 'Bitcoin', color: '#faa13e', ink: '#241302' },
  { code: 'ETH', name: 'Ethereum', color: '#9aaff9', ink: '#151d35' },
  { code: 'SOL', name: 'Solana', color: '#a0efdc', ink: '#122c2a' },
  { code: 'BNB', name: 'BNB', color: '#f8cd56', ink: '#2c210b' },
  { code: 'XRP', name: 'XRP', color: '#dce0e8', ink: '#181d25' },
  { code: 'DOGE', name: 'Dogecoin', color: '#d6b776', ink: '#2d2210' },
  { code: 'ADA', name: 'Cardano', color: '#93bbfc', ink: '#111f35' },
  { code: 'AVAX', name: 'Avalanche', color: '#f49499', ink: '#3a1518' },
  { code: 'LINK', name: 'Chainlink', color: '#9cb3ff', ink: '#152449' },
  { code: 'TRX', name: 'TRON', color: '#ff9a9d', ink: '#411c1c' },
  { code: 'TON', name: 'Toncoin', color: '#84d4fb', ink: '#102839' },
  { code: 'SUI', name: 'Sui', color: '#90d1ff', ink: '#14293c' },
  { code: 'LTC', name: 'Litecoin', color: '#cad7e9', ink: '#213048' },
  { code: 'PEPE', name: 'Pepe', color: '#a5dfa2', ink: '#192c19' },
  { code: 'HYPE', name: 'Hyperliquid', color: '#a6f1db', ink: '#142c29' },
] as const

export type Coin = (typeof coins)[number]
export type CoinCode = Coin['code']
export const futuresMarkets = ['usdm', 'coinm'] as const
export type FuturesMarket = (typeof futuresMarkets)[number]
export type Market = 'spot' | FuturesMarket
export type InstrumentId = CoinCode | `${FuturesMarket}:${string}`
export type Instrument = {
  id: InstrumentId
  market: Market
  symbol: string
  code: string
  name: string
  quote: string
  isStock?: true
  contractSize?: number
  priceDecimals?: number
}

export const marketLabels = { spot: '现货', usdm: 'U本位永续', coinm: '币本位永续' } as const
export const defaultWatchlist: CoinCode[] = ['BTC', 'ETH', 'SOL', 'BNB', 'XRP', 'DOGE']
export const spotInstruments: Instrument[] = coins.map(({ code, name }) => ({
  id: code, market: 'spot', symbol: `${code}USDT`, code, name, quote: 'USDT',
}))
const spotBySymbol = new Map(spotInstruments.map(item => [item.symbol, item]))
const spotById = new Map(spotInstruments.map(item => [item.id, item]))
const symbolPattern = /^[\p{L}\p{N}_.-]+$/u
const instrumentPattern = /^(usdm|coinm):[\p{L}\p{N}_.-]+$/u
const coinNames = new Map<string, string>(coins.map(({ code, name }) => [code, name]))
const stockUnderlyingTypes = new Set(['EQUITY', 'CN_EQUITY', 'HK_EQUITY', 'KR_EQUITY', 'TW_EQUITY', 'PREMARKET'])

export function isInstrumentId(value: unknown): value is InstrumentId {
  return typeof value === 'string' && (spotById.has(value as InstrumentId) || instrumentPattern.test(value))
}

export function marketPair(id: InstrumentId): { market: Market; symbol: string } {
  const spot = spotById.get(id)
  if (spot) return spot
  const [market, symbol] = id.split(':') as [FuturesMarket, string]
  return { market, symbol }
}

const collator = new Intl.Collator('en', { numeric: true, sensitivity: 'base' })
export const compareInstruments = (a: Instrument, b: Instrument) => collator.compare(a.symbol, b.symbol)
export const instrumentLabel = (item: Instrument) => `${item.symbol} · ${marketLabels[item.market]}`

export function searchInstruments(instruments: Instrument[], query: string) {
  const normalize = (text: string) => text.toUpperCase().replace(/[\s/]/g, '')
  const match = normalize(query)
  if (!match) return instruments.filter(item => item.market === 'spot')
  const exact: Instrument[] = []
  const other: Instrument[] = []
  for (const item of instruments) {
    const symbol = normalize(item.symbol)
    const name = normalize(item.name)
    if (symbol === match || normalize(item.code) === match || name === match) exact.push(item)
    else if (symbol.includes(match) || name.includes(match) || normalize(marketLabels[item.market]).includes(match)) other.push(item)
  }
  return [...exact, ...other]
}
export const chartPeriods = {
  '1m': '1m',
  '5m': '5m',
  '15m': '15m',
  '1H': '1h',
  '4H': '4h',
  '1D': '1d',
  '7D': '1w',
} as const
export type ChartPeriod = keyof typeof chartPeriods

const api = {
  spot: 'https://data-api.binance.vision/api/v3',
  usdm: 'https://fapi.binance.com/fapi/v1',
  coinm: 'https://dapi.binance.com/dapi/v1',
}
const spotStream = 'wss://data-stream.binance.vision/stream'
export const futuresTickerUrl = 'wss://fstream.binance.com/market/stream?streams=!ticker@arr'
const futuresStream = {
  usdm: 'wss://fstream.binance.com/market/stream',
  coinm: 'wss://dstream.binance.com/stream',
}

function number(value: unknown) {
  if (typeof value === 'number') return value
  if (typeof value === 'string' && value.trim() !== '') return Number(value)
  return NaN
}

export function decodeTicker(value: unknown, stream = false, market: Market = 'spot'): Ticker | undefined {
  if (!value || typeof value !== 'object') return
  const row = value as Record<string, unknown>
  const symbol = row[stream ? 's' : 'symbol']
  if (typeof symbol !== 'string' || !symbolPattern.test(symbol)) return
  const id = market === 'spot' ? spotBySymbol.get(symbol)?.id : `${market}:${symbol}` as const
  if (!id) return
  const price = number(row[stream ? 'c' : 'lastPrice'])
  const change = number(row[stream ? 'P' : 'priceChangePercent'])
  const high = number(row[stream ? 'h' : 'highPrice'])
  const low = number(row[stream ? 'l' : 'lowPrice'])
  const volume = number(row[market === 'coinm' ? (stream ? 'v' : 'volume') : (stream ? 'q' : 'quoteVolume')])
  const time = number(row[stream ? 'C' : 'closeTime'])
  if (![price, change, high, low, volume, time].every(Number.isFinite) || price <= 0) return
  return { id, symbol, price, change, high, low, volume, time }
}

export function decodeFuturesTicker(value: unknown) {
  if (!value || typeof value !== 'object' || !('st' in value)) return
  const market: FuturesMarket | undefined = value.st === 1 ? 'usdm' : value.st === 2 ? 'coinm' : undefined
  if (!market) return
  const ticker = decodeTicker(value, true, market)
  if (ticker) return { market, ticker }
}

export function mergeTickers(previous: Tickers, updates: Ticker[]): Tickers {
  const next = { ...previous }
  for (const ticker of updates) {
    const existing = next[ticker.id]
    if (!existing || ticker.time >= existing.time) next[ticker.id] = ticker
  }
  return next
}

function decodeCandle(values: unknown[]): Candle | undefined {
  const [time, open, high, low, close, volume] = values.map(number)
  if (![time, open, high, low, close, volume].every(Number.isFinite) || close <= 0) return
  return { time, open, high, low, close, volume }
}

export function mergeCandles(previous: Candle[], updates: Candle[], limit: number): Candle[] {
  const values = new Map<number, Candle>()
  for (const candle of [...previous, ...updates]) values.set(candle.time, candle)
  return [...values.values()].sort((a, b) => a.time - b.time).slice(-limit)
}

async function marketRequest(market: Market, resource: string, params: Record<string, string>, signal: AbortSignal): Promise<unknown> {
  const query = new URLSearchParams(params).toString()
  const response = await fetch(`${api[market]}/${resource}${query ? '?' + query : ''}`, {
    signal: AbortSignal.any([signal, AbortSignal.timeout(8000)]),
  })
  if (!response.ok) throw new Error(`Binance HTTP ${response.status}`)
  return await response.json()
}

export function decodeContracts(market: FuturesMarket, value: unknown): Instrument[] {
  if (!value || typeof value !== 'object' || !('symbols' in value) || !Array.isArray(value.symbols)) {
    throw new Error('Invalid Binance contract catalogue')
  }
  const instruments: Instrument[] = []
  for (const entry of value.symbols as unknown[]) {
    if (!entry || typeof entry !== 'object') continue
    const row = entry as Record<string, unknown>
    const { symbol, baseAsset: code, quoteAsset: quote, contractType, underlyingType } = row
    const status = market === 'coinm' ? row.contractStatus : row.status
    if (status !== 'TRADING' || (contractType !== 'PERPETUAL' && contractType !== 'TRADIFI_PERPETUAL')) continue
    if (typeof symbol !== 'string' || !symbolPattern.test(symbol) || typeof code !== 'string' || typeof quote !== 'string') continue
    const size = number(row.contractSize)
    const tickSize = Array.isArray(row.filters)
      ? row.filters.find((filter: { filterType?: unknown } | null) => filter?.filterType === 'PRICE_FILTER')?.tickSize
      : undefined
    const priceDecimals = typeof tickSize === 'string' && /^\d+(\.\d{1,20})?$/.test(tickSize) && Number(tickSize) > 0
      ? (tickSize.split('.')[1] ?? '').replace(/0+$/, '').length : undefined
    const isStock = market === 'usdm' && contractType === 'TRADIFI_PERPETUAL'
      && typeof underlyingType === 'string' && stockUnderlyingTypes.has(underlyingType)
    instruments.push({
      id: `${market}:${symbol}`, market, symbol, code, quote,
      name: (isStock ? stockNames.get(`${underlyingType}:${code}`) : coinNames.get(code)) ?? code,
      ...(isStock && { isStock: true }),
      contractSize: market === 'coinm' && Number.isFinite(size) && size > 0 ? size : undefined,
      priceDecimals,
    })
  }
  return instruments
}

export async function getContracts(market: FuturesMarket, signal: AbortSignal) {
  return decodeContracts(market, await marketRequest(market, 'exchangeInfo', {}, signal)).sort(compareInstruments)
}

export async function getTickers(market: Market, signal: AbortSignal): Promise<Ticker[]> {
  const params: Record<string, string> = market === 'spot' ? { symbols: JSON.stringify([...spotBySymbol.keys()]) } : {}
  const result = await marketRequest(market, 'ticker/24hr', params, signal)
  if (!Array.isArray(result)) throw new Error('Invalid Binance ticker response')
  const tickers = result.flatMap(value => decodeTicker(value, false, market) ?? [])
  if (!tickers.length) throw new Error('Empty Binance ticker response')
  return tickers
}

export async function getCandles(id: InstrumentId, interval: string, count: number, signal: AbortSignal) {
  const { market, symbol } = marketPair(id)
  const result = await marketRequest(market, 'klines', { symbol, interval, limit: String(count) }, signal)
  if (!Array.isArray(result)) throw new Error('Invalid Binance candle response')
  const volumeIndex = market === 'coinm' ? 5 : 7
  const candles = result.flatMap(row => (Array.isArray(row)
    ? decodeCandle([...row.slice(0, 5), row[volumeIndex]]) : undefined) ?? [])
  if (!candles.length) throw new Error('Empty Binance candle response')
  return candles
}

export function decodeLiveCandle(value: unknown, market: Market) {
  if (!value || typeof value !== 'object') return
  const row = value as Record<string, unknown>
  if (row.e !== 'kline' || !row.k || typeof row.k !== 'object') return
  const { t, o, h, l, c, v, q } = row.k as Record<string, unknown>
  return decodeCandle([t, o, h, l, c, market === 'coinm' ? v : q])
}

export function spotTickerUrl() {
  return `${spotStream}?streams=${[...spotBySymbol.keys()].map(symbol => `${symbol.toLowerCase()}@ticker`).join('/')}`
}

export function chartStreamUrl(id: InstrumentId, interval: string) {
  const { market, symbol } = marketPair(id)
  const base = market === 'spot' ? spotStream : futuresStream[market]
  return `${base}?streams=${encodeURIComponent(symbol.toLowerCase())}@kline_${interval}`
}

export function subscribe(
  url: string,
  receive: (payload: unknown) => boolean,
  { onDisconnect, onConnect, watchMessages = true }: {
    onDisconnect?: () => void; onConnect?: () => void; watchMessages?: boolean
  } = {},
) {
  let active = true
  let socket: WebSocket
  let retry: number | undefined
  let watchdog: number | undefined
  let attempts = 0

  function connect() {
    if (!active) return
    const connection = new WebSocket(url)
    socket = connection
    const watch = () => {
      window.clearTimeout(watchdog)
      watchdog = window.setTimeout(() => connection.close(), 14_000)
    }
    watch()
    connection.onopen = () => {
      if (!watchMessages) window.clearTimeout(watchdog)
      onConnect?.()
    }
    connection.onmessage = event => {
      if (!active || socket !== connection || typeof event.data !== 'string') return
      let message
      try {
        message = JSON.parse(event.data)
      } catch {
        return
      }
      const payload = message?.data
      if (payload && typeof payload === 'object' && receive(payload)) {
        attempts = 0
        if (watchMessages) watch()
      }
    }
    connection.onclose = () => {
      window.clearTimeout(watchdog)
      if (active) {
        const delay = Math.min(30_000, 1000 * 2 ** attempts++)
        retry = window.setTimeout(connect, delay)
        onDisconnect?.()
      }
    }
  }

  connect()
  return () => {
    active = false
    window.clearTimeout(retry)
    window.clearTimeout(watchdog)
    socket.onclose = null
    socket.onopen = null
    socket.onmessage = null
    socket.close()
  }
}
