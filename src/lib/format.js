const rubles = new Intl.NumberFormat('ru-RU', { style: 'currency', currency: 'RUB', minimumFractionDigits: 0, maximumFractionDigits: 0 })
const exact = new Intl.NumberFormat('ru-RU', { style: 'currency', currency: 'RUB', minimumFractionDigits: 2 })
const rules = new Intl.PluralRules('ru-RU')

// Amounts stay integers in kopecks until this point. Kopecks show only when there are any.
const days = new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'long', timeZone: 'UTC' })
// ['2026-12-24', '2026-12-29'] → '24–29 декабря'. The year shows only when the range crosses one.
export const dateRange = ([from, to]) => days.formatRange(new Date(from), new Date(to))

// [5, 7] → '5–7 рабочих дней'
export const workdays = ([low, high]) => `${low === high ? low : `${low}–${high}`}\u00a0${plural(high, 'рабочий день', 'рабочих дня', 'рабочих дней')}`

// 4137000 → '41370.00', the way YooKassa takes a sum.
export const amount = kopecks => `${Math.trunc(kopecks / 100)}.${String(kopecks % 100).padStart(2, '0')}`

const clock = new Intl.DateTimeFormat('ru-RU', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Moscow' })
const date = new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'long', timeZone: 'Europe/Moscow' })
const moscowDay = time => Math.floor((Date.parse(time) + 3 * 60 * 60 * 1000) / (24 * 60 * 60 * 1000))
// When something happened, as a buyer says it: «сегодня, 10:05», «вчера, 15:30», «17 декабря, 16:10».
export function moment(at, now) {
	const days = moscowDay(now) - moscowDay(at)
	return `${days === 0 ? 'сегодня' : days === 1 ? 'вчера' : date.format(new Date(at))}, ${clock.format(new Date(at))}`
}

export const money = kopecks => (kopecks % 100 ? exact : rubles).format(kopecks / 100)

// plural(9, 'позиция', 'позиции', 'позиций') → 'позиций'
export const plural = (count, one, few, many) => ({ one, few })[rules.select(count)] ?? many
export const positions = count => `${count}\u00a0${plural(count, 'позиция', 'позиции', 'позиций')}`
// After «по».
export const perPositions = count => `${count}\u00a0${plural(count, 'позиции', 'позициям', 'позициям')}`

// Keeps a number and its unit on one line: «3000 мм», «2-3 рабочих».
export const glue = text => text.replace(/(\d) (?=[а-яё])/gi, '$1\u00a0')
