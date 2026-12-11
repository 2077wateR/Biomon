import assert from 'node:assert/strict'
import { test } from 'node:test'
import { decodePreferences, moveItem, setWatchlistPin } from '../src/preferences.ts'

test('the existing favorites, selected pair and chart period survive migration', () => {
  const before = { watching: ['SOL', 'BTC', 'SOL', 'UNKNOWN'], selected: 'ETH', range: '4H' }
  const current = decodePreferences(before)
  assert.equal(current.selected, 'ETH')
  assert.equal(current.range, '4H')
  assert.deepEqual(current.watchlists, [
    { id: current.activeWatchlistId, name: '自选', codes: ['SOL', 'BTC'], pinned: [] },
  ])
  assert.deepEqual(decodePreferences({ watching: [] }).watchlists[0].codes, [])
})

test('saved groups stay independent and a missing active group falls back to the first one', () => {
  const watchlists = [
    { id: 'first', name: '长线', codes: ['SOL'], pinned: [] },
    { id: 'second', name: '短线', codes: ['ETH', 'BTC'], pinned: [] },
  ]
  const saved = decodePreferences({ watchlists, activeWatchlistId: 'second' })
  assert.equal(saved.activeWatchlistId, 'second')
  assert.deepEqual(saved.watchlists, watchlists)
  const invalid = decodePreferences({ watchlists, activeWatchlistId: 'removed' })
  assert.equal(invalid.activeWatchlistId, 'first')
})

test('pins are saved only for members and restored above ordinary symbols', () => {
  const watchlists = [{ id: 'first', name: '长线', codes: ['BTC', 'ETH', 'SOL'], pinned: ['SOL', 'XRP', 'SOL'] }]
  const saved = decodePreferences({ watchlists }).watchlists[0]
  assert.deepEqual(saved.codes, ['SOL', 'BTC', 'ETH'])
  assert.deepEqual(saved.pinned, ['SOL'])
  const pinned = setWatchlistPin(saved, 'ETH')
  assert.deepEqual(pinned.codes, ['ETH', 'SOL', 'BTC'])
  const unpinned = setWatchlistPin(pinned, 'ETH')
  assert.deepEqual(unpinned.codes, ['SOL', 'ETH', 'BTC'])
  assert.deepEqual(unpinned.pinned, ['SOL'])
})

test('moving a row inserts it at its destination and preserves the other rows', () => {
  const items = ['A', 'B', 'C', 'D']
  assert.deepEqual(moveItem(items, 0, 2), ['B', 'C', 'A', 'D'])
  assert.deepEqual(moveItem(items, 3, 0), ['D', 'A', 'B', 'C'])
  assert.deepEqual(items, ['A', 'B', 'C', 'D'])
})

test('a spot favorite and perpetuals sharing its underlying survive a reload separately', () => {
  const codes = ['BTC', 'usdm:BTCUSDT', 'coinm:BTCUSD_PERP', 'usdm:币安人生USDT']
  const saved = decodePreferences({ watching: [...codes, 'usdm:a/b'], selected: codes[2], range: '5m' })
  assert.deepEqual(saved.watchlists[0].codes, codes)
  assert.equal(saved.selected, codes[2])
  assert.deepEqual(decodePreferences(JSON.parse(JSON.stringify(saved))), saved)
})
