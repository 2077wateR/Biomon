import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as market from '../src/market-data.ts'
import { chartPeriods, decodeTicker, mergeCandles, mergeTickers, type Candle } from '../src/market-data.ts'

test('chart period labels select the duration of each Binance candle', () => {
  assert.deepEqual(chartPeriods, {
    '1m': '1m',
    '5m': '5m',
    '15m': '15m',
    '1H': '1h',
    '4H': '4h',
    '1D': '1d',
    '7D': '1w',
  })
})

test('the ticker stream uses rolling 24-hour figures and rejects malformed prices', () => {
  const payload = { s: 'BTCUSDT', c: '81000.04', P: '-1.26', h: '82000', l: '79000', q: '2000000', C: 1000 }
  assert.deepEqual(decodeTicker(payload, true), {
    id: 'BTC', symbol: 'BTCUSDT', price: 81000.04, change: -1.26, high: 82000, low: 79000, volume: 2000000, time: 1000,
  })
  assert.equal(decodeTicker({ ...payload, c: '' }, true), undefined)
})

test('an older REST snapshot cannot overwrite a newer stream tick', () => {
  const newer = decodeTicker({ symbol: 'ETHUSDT', lastPrice: '3000', priceChangePercent: '2', highPrice: '3150', lowPrice: '2750', quoteVolume: '3000', closeTime: 2000 })!
  const older = { ...newer, time: 1000, price: 2900 }
  assert.equal(mergeTickers({ ETH: newer }, [older]).ETH!.price, 3000)
})

test('a stream candle replaces an open candle and extends a bounded chart in time order', () => {
  const candle: Candle = { time: 100, open: 10, high: 13, low: 9, close: 12, volume: 2 }
  const earlier = { ...candle, time: 50 }
  const later = { ...candle, time: 150 }
  const updated = { ...candle, close: 13 }
  assert.deepEqual(mergeCandles([earlier, candle], [later, updated], 2), [updated, later])
})

test('chart history uses quote asset volume for spot and linear markets and contract count for inverse markets', async t => {
  const row = [100, '124.47', '124.59', '124.46', '124.57', '2904.84', 159, '361729.1972']
  t.mock.method(globalThis, 'fetch', async () => Response.json([row]))
  const signal = new AbortController().signal
  assert.equal((await market.getCandles('usdm:NVDAUSDT', '1m', 60, signal))[0].volume, 361729.1972)
  assert.equal((await market.getCandles('BTC', '1m', 60, signal))[0].volume, 361729.1972)
  assert.equal((await market.getCandles('coinm:BTCUSD_PERP', '1m', 60, signal))[0].volume, 2904.84)
})

test('live chart updates use the same volume units as history', () => {
  const k = { t: 100, o: '124.47', h: '124.59', l: '124.46', c: '124.57', v: '2904.84', q: '361729.1972' }
  const event = { e: 'kline', k }
  assert.equal(market.decodeLiveCandle(event, 'usdm')?.volume, 361729.1972)
  assert.equal(market.decodeLiveCandle(event, 'spot')?.volume, 361729.1972)
  assert.equal(market.decodeLiveCandle(event, 'coinm')?.volume, 2904.84)
  assert.equal(market.decodeLiveCandle({ ...event, k: { ...k, v: '0', q: '0' } }, 'usdm')?.volume, 0)
  assert.equal(market.decodeLiveCandle({ ...event, k: { ...k, q: undefined } }, 'usdm'), undefined)
})

test('the contract catalogue includes active linear, TradFi and inverse perpetuals', () => {
  const usd = { symbol: 'BTCUSDC', baseAsset: 'BTC', quoteAsset: 'USDC', status: 'TRADING', contractType: 'PERPETUAL' }
  const tradFi = { ...usd, symbol: 'XAUUSDT', baseAsset: 'XAU', quoteAsset: 'USDT', contractType: 'TRADIFI_PERPETUAL' }
  const unicode = { ...usd, symbol: '币安人生USDT', baseAsset: '币安人生', quoteAsset: 'USDT' }
  const inverse = { symbol: 'BTCUSD_PERP', baseAsset: 'BTC', quoteAsset: 'USD', contractStatus: 'TRADING', contractType: 'PERPETUAL', contractSize: 100 }
  assert.deepEqual(market.decodeContracts('usdm', { symbols: [
    usd, tradFi, unicode, { ...usd, symbol: 'BTCUSDC_271231', contractType: 'CURRENT_QUARTER' },
    { ...usd, symbol: 'OLDUSDT', status: 'SETTLING' },
  ] }).map(item => [item.id, item.quote]), [
    ['usdm:BTCUSDC', 'USDC'], ['usdm:XAUUSDT', 'USDT'], ['usdm:币安人生USDT', 'USDT'],
  ])
  assert.equal(market.decodeContracts('coinm', { symbols: [inverse] })[0].contractSize, 100)
})

test('merged futures ticker events keep spot and the two futures markets distinct', () => {
  const payload = { s: 'BTCUSDT', c: '81000.04', P: '-1.26', h: '82000', l: '79000', q: '2000000', C: 1000 }
  const spot = decodeTicker(payload, true)!
  const linear = market.decodeFuturesTicker({ ...payload, st: 1 })!.ticker
  const inverse = market.decodeFuturesTicker({ ...payload, st: 2, s: 'BTCUSD_PERP', v: '17', q: '0.02' })!.ticker
  const tickers = mergeTickers({}, [spot, linear, inverse])
  assert.equal(tickers.BTC!.price, 81000.04)
  assert.equal(tickers['usdm:BTCUSDT']!.volume, 2000000)
  assert.equal(tickers['coinm:BTCUSD_PERP']!.volume, 17)
  assert.equal(market.decodeFuturesTicker({ ...payload, st: 3 }), undefined)
})

test('empty search shows the existing spot choices while searching reaches every perpetual type', () => {
  const usd = { symbol: 'BTCUSDC', baseAsset: 'BTC', quoteAsset: 'USDC', status: 'TRADING', contractType: 'PERPETUAL' }
  const tradFi = { ...usd, symbol: 'XAUUSDT', baseAsset: 'XAU', quoteAsset: 'USDT', contractType: 'TRADIFI_PERPETUAL' }
  const inverse = { symbol: 'BTCUSD_PERP', baseAsset: 'BTC', quoteAsset: 'USD', contractStatus: 'TRADING', contractType: 'PERPETUAL' }
  const instruments = [
    ...market.spotInstruments,
    ...market.decodeContracts('usdm', { symbols: [usd, tradFi] }),
    ...market.decodeContracts('coinm', { symbols: [inverse] }),
  ]
  assert.deepEqual(market.searchInstruments(instruments, '  '), market.spotInstruments)
  assert.deepEqual(market.searchInstruments(instruments, '永续').map(item => item.id), [
    'usdm:BTCUSDC', 'usdm:XAUUSDT', 'coinm:BTCUSD_PERP',
  ])
  assert.equal(market.searchInstruments(instruments, 'btc/usdc')[0].id, 'usdm:BTCUSDC')
})

test('stock perpetuals use Chinese names from their underlying market and can be found by name', () => {
  const listed = { quoteAsset: 'USDT', status: 'TRADING', contractType: 'TRADIFI_PERPETUAL' }
  const instruments = market.decodeContracts('usdm', { symbols: [
    { ...listed, symbol: 'BYDUSDT', baseAsset: 'BYD', underlyingType: 'HK_EQUITY' },
    { ...listed, symbol: 'NVDAUSDT', baseAsset: 'NVDA', underlyingType: 'EQUITY' },
    { ...listed, symbol: 'SAMSUNGUSDT', baseAsset: 'SAMSUNG', underlyingType: 'KR_EQUITY' },
    { ...listed, symbol: 'BYDUSDC', baseAsset: 'BYD', contractType: 'PERPETUAL', underlyingType: 'COIN' },
    { ...listed, symbol: 'NEWSTOCKUSDT', baseAsset: 'NEWSTOCK', underlyingType: 'EQUITY' },
  ] })
  assert.deepEqual(instruments.map(({ name, isStock }) => [name, isStock]), [
    ['比亚迪', true], ['英伟达', true], ['三星电子', true], ['BYD', undefined], ['NEWSTOCK', true],
  ])
  assert.equal(market.searchInstruments(instruments, '比亚迪')[0]?.symbol, 'BYDUSDT')
})

test('an exact Chinese stock name ranks before funds containing that name', () => {
  const listed = { quoteAsset: 'USDT', status: 'TRADING', contractType: 'TRADIFI_PERPETUAL' }
  const instruments = market.decodeContracts('usdm', { symbols: [
    { ...listed, symbol: 'CSOPSAMSUNG2LUSDT', baseAsset: 'CSOPSAMSUNG2L', underlyingType: 'HK_EQUITY' },
    { ...listed, symbol: 'SAMSUNGUSDT', baseAsset: 'SAMSUNG', underlyingType: 'KR_EQUITY' },
  ] })
  assert.deepEqual(market.searchInstruments(instruments, ' 三星电子 ').map(item => item.symbol), [
    'SAMSUNGUSDT', 'CSOPSAMSUNG2LUSDT',
  ])
})
