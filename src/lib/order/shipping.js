// Shipping times read like '2-3 рабочих дня после оплаты'. The order leaves when its slowest position is ready,
// so the whole order takes the largest of the lower and of the upper bounds.
export function shippingDays(items) {
	const ranges = items.map(item => item.shippingEta?.match(/(\d+)\D+(\d+)/)).filter(Boolean).map(([, low, high]) => [Number(low), Number(high)])
	if (!ranges.length) return null
	return [Math.max(...ranges.map(([low]) => low)), Math.max(...ranges.map(([, high]) => high))]
}

// Days off in Russia that fall on the same date every year. Days moved by the yearly calendar are not counted.
const holidays = new Set(['01-01', '01-02', '01-03', '01-04', '01-05', '01-06', '01-07', '01-08', '02-23', '03-08', '05-01', '05-09', '06-12', '11-04'])
const day = 24 * 60 * 60 * 1000
const moscow = 3 * 60 * 60 * 1000

// The calendar day in Moscow, as UTC midnight, so a day is always 24 hours.
const dayOf = time => Math.floor((new Date(time).getTime() + moscow) / day) * day
const working = time => {
	const date = new Date(time)
	return date.getUTCDay() % 6 !== 0 && !holidays.has(date.toISOString().slice(5, 10))
}

// Counts working days forward, or back for a negative count, from the day of `time`.
export function addWorkdays(time, count) {
	let at = dayOf(time)
	for (let left = Math.abs(count); left > 0;) {
		at += Math.sign(count) * day
		if (working(at)) left--
	}
	return at
}

// The first and last day the order may leave, as ISO dates, counted from the day it was paid.
export const shippingDates = (paidAt, [low, high]) => [low, high].map(count => new Date(addWorkdays(paidAt, count)).toISOString().slice(0, 10))
