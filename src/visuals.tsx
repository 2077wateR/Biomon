import { useId, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from 'react'
import { chartPeriods, coins, type Candle, type ChartPeriod, type Instrument, type Market } from './market-data'
import { dateLabel, direction, price, timeLabel, volume } from './format'

const coinMarks: Record<string, React.ReactNode> = {
  BTC: <text x="12" y="17.2" fontSize="18" fontWeight="700" fontFamily="Arial, sans-serif" textAnchor="middle" fill="currentColor">₿</text>,
  ETH: <><path d="M12 2.5 5.9 12l6.1 3.5 6.1-3.5L12 2.5Z"/><path d="m5.9 13.8 6.1 7.7 6.1-7.7-6.1 3.6-6.1-3.6Z" opacity=".7"/></>,
  SOL: <path d="M6.8 5.4h13l-2.7 2.8h-13l2.7-2.8ZM4.1 10.6h13l2.7 2.8h-13l-2.7-2.8Zm2.7 5.2h13l-2.7 2.8h-13l2.7-2.8Z"/>,
  BNB: <path d="m12 3 4.6 4.6-1.9 1.9L12 6.8 9.3 9.5 7.4 7.6 12 3ZM7 12l-1.9 1.9L3.2 12l1.9-1.9L7 12Zm5-1.9 1.9 1.9-1.9 1.9-1.9-1.9 1.9-1.9Zm5 1.9 1.9-1.9 1.9 1.9-1.9 1.9L17 12Zm-2.3 2.5 1.9 1.9L12 21l-4.6-4.6 1.9-1.9 2.7 2.7 2.7-2.7Z"/>,
  XRP: <path d="M4 6h2.8l3.5 3.6a2.4 2.4 0 0 0 3.4 0L17.2 6H20l-4.9 5a4.4 4.4 0 0 1-6.2 0L4 6Zm0 12 4.9-5a4.4 4.4 0 0 1 6.2 0l4.9 5h-2.8l-3.5-3.6a2.4 2.4 0 0 0-3.4 0L6.8 18H4Z"/>,
  DOGE: <text x="12" y="17.3" fontSize="16" fontWeight="750" fontFamily="Arial, sans-serif" textAnchor="middle" fill="currentColor">Ð</text>,
  AVAX: <path d="m10.8 5 4 7.1c.3.5.3 1-.1 1.6l-2.6 4.5c-.2.4-.7.7-1.2.7H5c-.5 0-.7-.5-.5-.9L10 5c.2-.4.6-.4.8 0Zm6.2 9.5 2.5 4.1c.2.4 0 .6-.4.6h-5c-.4 0-.6-.3-.4-.6l2.5-4.1c.2-.4.6-.4.8 0Z"/>,
  LINK: <path d="m12 3 7.8 4.5v9L12 21l-7.8-4.5v-9L12 3Zm0 3.2L7 9v6l5 2.8 5-2.8V9l-5-2.8Z" fillRule="evenodd"/>,
}

const knownCoins = new Map<string, (typeof coins)[number]>(coins.map(coin => [coin.code, coin]))
const stockLogos = import.meta.glob<string>('./stock-logos/*.webp', {
  eager: true, import: 'default', query: '?url&no-inline',
})

export function CoinGlyph({ coin }: { coin: Instrument }) {
  const logo = coin.isStock && stockLogos[`./stock-logos/${coin.code}.webp`]
  if (logo) return <img className="coin-glyph" src={logo} alt="" decoding="async" draggable={false}/>

  const known = coin.isStock ? undefined : knownCoins.get(coin.code)
  const mark = coin.isStock ? undefined : coinMarks[coin.code]
  const style = known && { '--coin-fill': known.color, '--coin-ink': known.ink } as CSSProperties
  return (
    <span className="coin-glyph" style={style} aria-hidden="true">
      {mark ? <svg viewBox="0 0 24 24" fill="currentColor">{mark}</svg> : coin.code[0]}
    </span>
  )
}

export function Sparkline({ values }: { values?: number[] }) {
  if (!values || values.length < 2) return <span className="spark-placeholder" aria-hidden="true">—</span>
  const minimum = Math.min(...values)
  const span = Math.max(...values) - minimum || 1
  const points = values.map((value, index) => [
    1 + index * 54 / (values.length - 1), 19 - (value - minimum) * 16 / span,
  ].join(',')).join(' ')
  return (
    <svg className={'spark ' + direction(values.at(-1)! - values[0])} viewBox="0 0 56 22" aria-hidden="true">
      <polyline points={points} fill="none" stroke="currentColor" strokeWidth="1.35" strokeLinecap="round" strokeLinejoin="round"/>
    </svg>
  )
}

const plotWidth = 300
const plotHeight = 164
const priceHeight = 120
const volumeDivider = priceHeight + 1
const volumeHeight = plotHeight - volumeDivider - 1

export function PriceChart({ candles, period, label, quote, precision, market }: {
  candles: Candle[]; period: ChartPeriod; label: string; quote: string; precision?: number; market: Market
}) {
  const gradientId = useId()
  const readoutId = useId()
  const [cursor, setCursor] = useState<number | null>(null)
  const last = candles.length - 1
  const index = cursor === null ? last : Math.min(cursor, last)
  const candle = candles[index]
  const volumeLabel = market === 'coinm' ? '成交量' : '成交额'
  const volumeUnit = market === 'coinm' ? '张' : quote
  const interval = chartPeriods[period]
  const minutePeriod = interval.endsWith('m')
  const showTime = minutePeriod || interval.endsWith('h')
  const withYear = period === '7D'
  const useTimeAxis = minutePeriod || (showTime && dateLabel(candles[0].time) === dateLabel(candles[last].time))
  const closes = candles.map(bar => bar.close)
  const high = Math.max(...closes)
  const low = Math.min(...closes)
  const padding = (high - low || high * 0.02) * 0.14
  const floor = Math.max(0, low - padding)
  const ceiling = high + padding
  const x = (step: number) => 3 + step / Math.max(last, 1) * (plotWidth - 6)
  const y = (point: number) => 4 + (ceiling - point) / (ceiling - floor) * (priceHeight - 8)
  const levels = [ceiling, (2 * ceiling + floor) / 3, (ceiling + 2 * floor) / 3, floor]
  const marks = [...new Set([0, Math.round(last / 3), Math.round(last * 2 / 3), last])]
  const maxVolume = Math.max(1, ...candles.map(bar => bar.volume))
  const line = closes.map((value, step) => (step ? 'L' : 'M') + x(step).toFixed(2) + ' ' + y(value).toFixed(2)).join(' ')
  const fill = line + ' L ' + x(last) + ' ' + priceHeight + ' L ' + x(0) + ' ' + priceHeight + ' Z'
  const barWidth = Math.max(1, (plotWidth - 6) / candles.length - 1.2)

  function moveCursor(event: PointerEvent<SVGSVGElement>) {
    const bounds = event.currentTarget.getBoundingClientRect()
    const ratio = (event.clientX - bounds.left) / bounds.width
    setCursor(Math.max(0, Math.min(last, Math.round(ratio * last))))
  }

  function moveWithKeyboard(event: KeyboardEvent<HTMLElement>) {
    if (event.key === 'Escape') {
      setCursor(null)
      return
    }
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault()
      setCursor(Math.max(0, Math.min(last, index + (event.key === 'ArrowLeft' ? -1 : 1))))
    }
  }

  return (
    <figure className="price-chart" aria-label={`${label}价格和${volumeLabel}`} aria-describedby={readoutId} tabIndex={0}
      onKeyDown={moveWithKeyboard} onBlur={() => setCursor(null)}>
      <figcaption id={readoutId} className="chart-caption">
        {cursor === null ? <><span>价格走势</span><span>{quote}</span></> :
          <><span><time dateTime={new Date(candle.time).toISOString()}>
            {dateLabel(candle.time, withYear)}{showTime && ' ' + timeLabel(candle.time)}
          </time> · {index === last ? '价' : '收'} {price(candle.close, precision)}</span>
          <span>{volumeLabel} {volume(candle.volume)} {volumeUnit}</span></>}
      </figcaption>
      <div className="plot">
        <svg viewBox={'0 0 ' + plotWidth + ' ' + plotHeight} preserveAspectRatio="none" aria-hidden="true"
          onPointerMove={moveCursor} onPointerLeave={() => setCursor(null)}>
          <defs><linearGradient id={gradientId} x2="0" y2="1">
            <stop offset="0%" stopColor="var(--chart-accent)" stopOpacity=".24"/>
            <stop offset="100%" stopColor="var(--chart-accent)" stopOpacity=".015"/>
          </linearGradient></defs>
          {levels.map(level => <line key={level} x1="0" x2={plotWidth} y1={y(level)} y2={y(level)} className="chart-grid"/>)}
          <line x1="0" x2={plotWidth} y1={volumeDivider} y2={volumeDivider} className="chart-grid"/>
          <path d={fill} fill={'url(#' + gradientId + ')'}/>
          {candles.map((bar, step) => {
            const height = volumeHeight * bar.volume / maxVolume
            return <rect key={bar.time} x={x(step) - barWidth / 2} y={plotHeight - height} width={barWidth} height={height}
              className={'volume-bar ' + direction(bar.close - bar.open)}/>
          })}
          <path d={line} className="chart-line"/>
          {cursor !== null && <line x1={x(index)} x2={x(index)} y1="0" y2={plotHeight} className="chart-crosshair"/>}
          <circle cx={x(index)} cy={y(candle.close)} r={cursor === null ? 2.8 : 3.7} className="chart-marker"/>
        </svg>
        <aside className="chart-axis" aria-hidden="true">
          {levels.map(level => <span key={level}>{price(level, precision)}</span>)}
        </aside>
      </div>
      <div className="chart-times" aria-hidden="true">
        {marks.map(step => {
          const { time } = candles[step]
          return <time key={time} dateTime={new Date(time).toISOString()}>{useTimeAxis ? timeLabel(time) : dateLabel(time, withYear)}</time>
        })}
      </div>
    </figure>
  )
}
