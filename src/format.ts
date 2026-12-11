const prices = new Map<number, Intl.NumberFormat>()
const compact = new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 2 })
const timeFormat = new Intl.DateTimeFormat('zh-CN', {
  timeZone: 'Asia/Shanghai', hour: '2-digit', minute: '2-digit', hour12: false,
})
const secondsFormat = new Intl.DateTimeFormat('zh-CN', {
  timeZone: 'Asia/Shanghai', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false,
})
const dateFormat = new Intl.DateTimeFormat('ja-JP', {
  timeZone: 'Asia/Shanghai', month: '2-digit', day: '2-digit',
})
const dateWithYearFormat = new Intl.DateTimeFormat('ja-JP', {
  timeZone: 'Asia/Shanghai', year: '2-digit', month: '2-digit', day: '2-digit',
})

export function price(value?: number, precision?: number) {
  if (value === undefined) return '—'
  const decimals = precision ?? (value >= 1 ? 2 : value >= 0.01 ? 4 : value >= 0.0001 ? 6 : 8)
  if (!prices.has(decimals)) {
    prices.set(decimals, new Intl.NumberFormat('en-US', {
      minimumFractionDigits: decimals > 4 ? 0 : decimals, maximumFractionDigits: decimals,
    }))
  }
  return prices.get(decimals)!.format(value)
}

export function percent(value?: number) {
  if (value === undefined) return '—'
  return (value > 0 ? '+' : value < 0 ? '−' : '') + Math.abs(value).toFixed(2) + '%'
}

export function direction(value?: number) {
  return value === undefined || value === 0 ? 'flat' : value > 0 ? 'up' : 'down'
}

export const volume = (value?: number) => value === undefined ? '—' : compact.format(value)
export const clock = (time: number) => secondsFormat.format(time)
export const timeLabel = (time: number) => timeFormat.format(time)
export const dateLabel = (time: number, withYear = false) => (withYear ? dateWithYearFormat : dateFormat).format(time)
