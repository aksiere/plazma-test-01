import { describe, expect, test } from 'bun:test'
import supplied from './order.json'
import { buildOrder, listOrders } from './order.js'
import { orders } from './orders.js'
import { advance, answers, stages, states, transitions } from './states.js'
import { addWorkdays, shippingDates, shippingDays } from './shipping.js'
import { amount, dateRange, moment, money, positions, workdays } from '../format.js'

// Every page a buyer can open: each order as it is, and each answer given to it.
const pages = orders.flatMap(({ number }) => [null, ...answers].map(answer => buildOrder(number, answer)))

describe('supplied order', () => {
	const order = buildOrder('853933')

	test('is shown unchanged', () => {
		expect(order.items).toEqual(supplied.items)
		expect(order.payer).toEqual(supplied.payer)
		expect(order.payment).toBe(supplied.paymentStatus)
		expect([order.readyCount, order.totalCount]).toEqual([supplied.processedCount, supplied.totalCount])
		expect(order.totalKopecks).toBe(supplied.totalKopecks)
		expect(order.totalKopecks).toBe(13178600)
		expect(order.invoice.url).toBe(supplied.invoice.url)
	})
})

describe('every order', () => {
	test('each state has exactly one order', () => {
		expect(listOrders().map(order => order.state).sort()).toEqual(states.map(state => state.id).sort())
		expect(new Set(orders.map(order => order.number)).size).toBe(orders.length)
	})

	test('a priced line is quantity × price, an unpriced one has no price rather than a zero', () => {
		for (const item of pages.flatMap(order => order.items)) {
			if (item.status === 'matched' || item.status === 'replaced') expect(item.lineTotalKopecks).toBe(item.quantity * item.unitPriceKopecks)
			else expect([item.supplierName, item.unitPriceKopecks, item.lineTotalKopecks, item.shippingEta]).toEqual([null, null, null, null])
		}
	})

	test('an order awaiting payment or already paid has nothing left open', () => {
		for (const order of pages.filter(order => ['payment', 'shipping', 'done'].includes(order.state))) expect(order.readyCount).toBe(order.totalCount)
	})

	test('an invoice exists as a file, and only where there is a total', async () => {
		for (const order of pages) {
			expect(order.invoice === null).toBe(order.totalKopecks === null)
			if (order.invoice) expect(await Bun.file('static' + order.invoice.url).exists()).toBe(true)
		}
	})

	test('one invoice never stands for two totals', () => {
		const totals = new Map()
		for (const { invoice, totalKopecks } of pages.filter(order => order.invoice)) {
			expect(totals.get(invoice.url) ?? totalKopecks).toBe(totalKopecks)
			totals.set(invoice.url, totalKopecks)
		}
	})

	test('an unknown number gives nothing', () => expect(buildOrder('000000')).toBeNull())
})

describe('replacement or waiting', () => {
	test('a replacement counts only once the buyer takes it', () => {
		const before = buildOrder('853927')
		const after = buildOrder('853927', 'replace')
		expect([before.state, before.totalKopecks, before.totalWithReplacementKopecks]).toEqual(['choice', 3857000, 6677000])
		expect([after.state, after.totalKopecks, after.readyCount]).toEqual(['payment', 6677000, 5])
	})

	test('waiting keeps the position open and the total as it was', () => {
		const order = buildOrder('853927', 'wait')
		expect([order.state, order.totalKopecks, order.readyCount, order.items.at(-1).status]).toEqual(['waiting', 3857000, 4, 'waiting'])
	})

	test('a saved answer shows in the list too, and can be taken back', () => {
		const row = given => listOrders(given).find(order => order.number === '853927')
		expect([row().state, row({ 853927: 'replace' }).state, row({ 853927: 'wait' }).state]).toEqual(['choice', 'payment', 'waiting'])
		expect(row({ 853927: 'replace' }).totalKopecks).toBe(6677000)
		// Only an order that was answered has an answer to take back.
		expect([buildOrder('853927', 'wait').answer, buildOrder('853927').answer, buildOrder('853902', 'replace').answer]).toEqual(['wait', null, null])
	})

	test('an answer changes nothing where none is expected', () => {
		for (const { number, state } of orders.filter(order => order.state !== 'choice')) {
			for (const answer of answers) expect(buildOrder(number, answer)).toEqual(buildOrder(number))
			expect(advance(state, 'replace', 'buyer')).toBeNull()
		}
	})
})

test('transitions reach every state but the first, and only a changed answer moves back', () => {
	const stageOf = id => states.find(state => state.id === id).stage
	for (const { id, stage } of states) {
		expect(stages[stage]).toBeDefined()
		expect(transitions.some(move => move.to === id)).toBe(id !== 'received')
	}
	for (const { from, to, event, by } of transitions) {
		if (event === 'rethink') expect([to, by]).toEqual(['choice', 'buyer'])
		else expect(stageOf(to)).toBeGreaterThanOrEqual(stageOf(from))
	}
})

describe('online payment', () => {
	const paidAt = '2026-12-21T09:00:00Z'

	test('a payment that went through moves the order to shipping, with dates from the payment', () => {
		const order = buildOrder('853902', null, { status: 'succeeded', paidAt })
		expect([order.state, order.payment, order.turn, order.online]).toEqual(['shipping', 'paid', 'company', 'succeeded'])
		expect(order.shipping).toEqual({ days: [5, 7], dates: ['2026-12-28', '2026-12-30'], paid: true })
	})

	test('an unfinished payment stays the buyer\'s turn, and the decision waits for it', () => {
		const order = buildOrder('853927', 'replace', { status: 'pending' })
		expect([order.state, order.payment, order.turn, order.changeable]).toEqual(['payment', 'started', 'buyer', false])
	})

	test('a cancelled payment can be paid again, and the decision changed', () => {
		const order = buildOrder('853927', 'replace', { status: 'canceled' })
		expect([order.state, order.payment, order.turn, order.online, order.changeable]).toEqual(['payment', 'unpaid', 'buyer', 'canceled', true])
	})

	test('once paid, the decision stays', () => {
		const order = buildOrder('853927', 'replace', { status: 'succeeded', paidAt })
		expect([order.state, order.answer, order.changeable]).toEqual(['shipping', 'replace', false])
	})

	test('a payment counts only where an invoice is due', () => {
		for (const number of ['853933', '853889', '853874']) {
			const order = buildOrder(number, null, { status: 'succeeded', paidAt })
			expect([order.state, order.online, order.changed]).toEqual([buildOrder(number).state, null, false])
		}
	})

	test('an order is changed once answered or paid', () => {
		expect(listOrders().some(order => order.changed)).toBe(false)
		expect(listOrders({ 853927: 'wait' }).find(order => order.number === '853927').changed).toBe(true)
	})

	test('sums go to YooKassa as rubles with kopecks', () => {
		expect([4137000, 13178605, 5].map(amount)).toEqual(['41370.00', '131786.05', '0.05'])
	})
})

describe('shipping estimate', () => {
	test('the order waits for its slowest position', () => {
		expect(shippingDays(buildOrder('853902').items)).toEqual([5, 7])
		expect(shippingDays(buildOrder('853941').items)).toBe(null)
		expect(buildOrder('853941').shipping).toBe(null)
	})

	test('counts working days in Moscow, past weekends and the New Year holidays', () => {
		const day = time => new Date(time).toISOString().slice(0, 10)
		// 23:00 on Friday in Moscow still counts as Friday.
		expect(day(addWorkdays('2026-12-25T20:00:00Z', 1))).toBe('2026-12-28')
		expect(day(addWorkdays('2026-12-31T09:00:00Z', 1))).toBe('2027-01-11')
		expect(day(addWorkdays('2026-12-28T09:00:00Z', -1))).toBe('2026-12-25')
		expect(shippingDates('2026-12-30T09:00:00Z', [2, 3])).toEqual(['2027-01-11', '2027-01-12'])
	})

	test('dates count from today until the invoice is paid', () => {
		const now = Date.parse('2026-12-21T09:00:00Z')
		expect(buildOrder('853902', null, null, now).shipping.dates).toEqual(['2026-12-28', '2026-12-30'])
		expect(buildOrder('853933', null, null, now).shipping).toEqual({ days: [5, 7], dates: null, paid: false })
		expect(buildOrder('853874', null, null, now).shipping.dates).toBe(null)
	})

	test('reads as words', () => {
		expect([[2, 3], [5, 7], [1, 1], [21, 21]].map(workdays)).toEqual(['2–3\u00a0рабочих дня', '5–7\u00a0рабочих дней', '1\u00a0рабочий день', '21\u00a0рабочий день'])
		expect(dateRange(['2026-12-28', '2026-12-30'])).toBe('28–30 декабря')
		expect(dateRange(['2026-12-30', '2027-01-12']).replace(/\s/g, ' ')).toBe('30 декабря 2026 г. – 12 января 2027 г.')
	})
})

describe('history', () => {
	const now = Date.parse('2026-12-21T09:00:00Z')
	const weekday = new Intl.DateTimeFormat('en', { weekday: 'short', timeZone: 'Europe/Moscow' })

	test('every order starts with the request and runs newest first, in the past, on working days for the company', () => {
		for (const { number, items } of orders) {
			const { history } = buildOrder(number, null, null, now)
			expect(history.at(-1).text).toBe(`Получили заявку: ${positions(items.length)}`)
			expect(history.map(event => event.at)).toEqual(history.map(event => event.at).toSorted().reverse())
			expect(history.every(event => Date.parse(event.at) < now)).toBe(true)
			expect(history.filter(event => event.by === 'company').some(event => ['Sat', 'Sun'].includes(weekday.format(new Date(event.at))))).toBe(false)
		}
	})

	test('the supplied order tells what was found and what the invoice is', () => {
		const texts = buildOrder('853933', null, null, now).history.map(event => event.text.replace(/\s/g, ' '))
		expect(texts).toContain('Подобрали 9 из 10')
		expect(texts).toContain('Позицию 10 ещё ищем у поставщиков')
		expect(texts).toContain('Выставили счёт DEMO-853933 на 131 786 ₽')
	})

	test('taking a replacement reissues the invoice and says what was added', () => {
		const at = '2026-12-21T08:30:00Z'
		const order = buildOrder('853927', { answer: 'replace', at }, null, now)
		expect(order.reissue).toEqual({ was: { number: '853927', url: '/materials/invoice-853927.pdf', totalKopecks: 3857000 }, added: [{ id: 5, supplierName: 'Колодец дренажный DN315, 1,5 м, с удлинителем 0,5 м', lineTotalKopecks: 2820000 }] })
		expect(order.totalKopecks - order.reissue.was.totalKopecks).toBe(order.reissue.added[0].lineTotalKopecks)
		expect(order.history.slice(0, 2).map(({ at, text, by }) => [at, text.replace(/\s/g, ' '), by])).toEqual([
			['2026-12-21T08:30:00.000Z', 'Выставили новый счёт 853927-2 на 66 770 ₽ вместо 853927', 'company'],
			['2026-12-21T08:30:00.000Z', 'Вы взяли замену для позиции 5', 'buyer']
		])
	})

	test('nothing is reissued without a replacement taken', () => {
		expect(buildOrder('853927').reissue).toBe(null)
		expect(buildOrder('853927', 'wait').reissue).toBe(null)
		expect(buildOrder('853889').reissue).toBe(null)
	})

	test('an answer saved without its time, by an older version, still counts', () => {
		const old = buildOrder('853927', 'replace', null, now)
		const saved = buildOrder('853927', { answer: 'replace', at: null }, null, now)
		expect(saved.state).toBe(old.state)
		expect(saved.totalKopecks).toBe(old.totalKopecks)
	})

	test('a payment shows in the history', () => {
		const paid = buildOrder('853902', null, { status: 'succeeded', startedAt: '2026-12-21T08:40:00Z', paidAt: '2026-12-21T08:41:00Z' }, now)
		expect(paid.history.slice(0, 2).map(event => event.text.replace(/\s/g, ' '))).toEqual(['Получили оплату 41 370 ₽ через ЮKassa', 'Вы начали оплату через ЮKassa'])
		const failed = buildOrder('853902', null, { status: 'canceled', startedAt: '2026-12-21T08:40:00Z' }, now)
		expect(failed.history[0].text).toBe('Платёж через ЮKassa не прошёл, деньги не списаны')
	})

	test('says when in the buyer\'s words, in Moscow time', () => {
		const now = '2026-12-21T09:00:00Z'
		expect(moment('2026-12-21T07:05:00Z', now)).toBe('сегодня, 10:05')
		expect(moment('2026-12-20T12:30:00Z', now)).toBe('вчера, 15:30')
		expect(moment('2026-12-17T13:10:00Z', now)).toBe('17 декабря, 16:10')
		// 22:00 UTC is already the next day in Moscow.
		expect(moment('2026-12-20T22:00:00Z', now)).toBe('сегодня, 01:00')
	})
})

test('formats rubles and plurals', () => {
	expect(money(13178600).replace(/\s/g, ' ')).toBe('131 786 ₽')
	expect(money(150).replace(/\s/g, ' ')).toBe('1,50 ₽')
	expect([1, 2, 9, 21].map(positions)).toEqual(['1\u00a0позиция', '2\u00a0позиции', '9\u00a0позиций', '21\u00a0позиция'])
})
