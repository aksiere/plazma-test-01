import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { describe, test } from 'node:test'
import supplied from './order.json' with { type: 'json' }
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
		assert.deepEqual(order.items, supplied.items)
		assert.deepEqual(order.payer, supplied.payer)
		assert.equal(order.payment, supplied.paymentStatus)
		assert.deepEqual([order.readyCount, order.totalCount], [supplied.processedCount, supplied.totalCount])
		assert.equal(order.totalKopecks, supplied.totalKopecks)
		assert.equal(order.totalKopecks, 13178600)
		assert.equal(order.invoice.url, supplied.invoice.url)
	})
})

describe('every order', () => {
	test('each state has exactly one order', () => {
		assert.deepEqual(listOrders().map(order => order.state).sort(), states.map(state => state.id).sort())
		assert.equal(new Set(orders.map(order => order.number)).size, orders.length)
	})

	test('a priced line is quantity × price, an unpriced one has no price rather than a zero', () => {
		for (const item of pages.flatMap(order => order.items)) {
			if (item.status === 'matched' || item.status === 'replaced') assert.equal(item.lineTotalKopecks, item.quantity * item.unitPriceKopecks)
			else assert.deepEqual([item.supplierName, item.unitPriceKopecks, item.lineTotalKopecks, item.shippingEta], [null, null, null, null])
		}
	})

	test('an order awaiting payment or already paid has nothing left open', () => {
		for (const order of pages.filter(order => ['payment', 'shipping', 'done'].includes(order.state))) assert.equal(order.readyCount, order.totalCount)
	})

	test('an invoice exists as a file, and only where there is a total', async () => {
		for (const order of pages) {
			assert.equal(order.invoice === null, order.totalKopecks === null)
			if (order.invoice) assert.ok(existsSync('static' + order.invoice.url))
		}
	})

	test('one invoice never stands for two totals', () => {
		const totals = new Map()
		for (const { invoice, totalKopecks } of pages.filter(order => order.invoice)) {
			assert.equal(totals.get(invoice.url) ?? totalKopecks, totalKopecks)
			totals.set(invoice.url, totalKopecks)
		}
	})

	test('an unknown number gives nothing', () => assert.equal(buildOrder('000000'), null))
})

describe('replacement or waiting', () => {
	test('a replacement counts only once the buyer takes it', () => {
		const before = buildOrder('853927')
		const after = buildOrder('853927', 'replace')
		assert.deepEqual([before.state, before.totalKopecks, before.totalWithReplacementKopecks], ['choice', 3857000, 6677000])
		assert.deepEqual([after.state, after.totalKopecks, after.readyCount], ['payment', 6677000, 5])
	})

	test('waiting keeps the position open and the total as it was', () => {
		const order = buildOrder('853927', 'wait')
		assert.deepEqual([order.state, order.totalKopecks, order.readyCount, order.items.at(-1).status], ['waiting', 3857000, 4, 'waiting'])
	})

	test('a saved answer shows in the list too, and can be taken back', () => {
		const row = given => listOrders(given).find(order => order.number === '853927')
		assert.deepEqual([row().state, row({ 853927: 'replace' }).state, row({ 853927: 'wait' }).state], ['choice', 'payment', 'waiting'])
		assert.equal(row({ 853927: 'replace' }).totalKopecks, 6677000)
		// Only an order that was answered has an answer to take back.
		assert.deepEqual([buildOrder('853927', 'wait').answer, buildOrder('853927').answer, buildOrder('853902', 'replace').answer], ['wait', null, null])
	})

	test('an answer changes nothing where none is expected', () => {
		// One moment for both, or a millisecond between them would make the two orders differ.
		const now = Date.now()
		for (const { number, state } of orders.filter(order => order.state !== 'choice')) {
			for (const answer of answers) assert.deepEqual(buildOrder(number, answer, null, now), buildOrder(number, null, null, now))
			assert.equal(advance(state, 'replace', 'buyer'), null)
		}
	})
})

test('transitions reach every state but the first, and only a changed answer moves back', () => {
	const stageOf = id => states.find(state => state.id === id).stage
	for (const { id, stage } of states) {
		assert.notEqual(stages[stage], undefined)
		assert.equal(transitions.some(move => move.to === id), id !== 'received')
	}
	for (const { from, to, event, by } of transitions) {
		if (event === 'rethink') assert.deepEqual([to, by], ['choice', 'buyer'])
		else assert.ok(stageOf(to) >= stageOf(from))
	}
})

describe('online payment', () => {
	const paidAt = '2026-12-21T09:00:00Z'

	test('a payment that went through moves the order to shipping, with dates from the payment', () => {
		const order = buildOrder('853902', null, { status: 'succeeded', paidAt })
		assert.deepEqual([order.state, order.payment, order.turn, order.online], ['shipping', 'paid', 'company', 'succeeded'])
		assert.deepEqual(order.shipping, { days: [5, 7], dates: ['2026-12-28', '2026-12-30'], paid: true })
	})

	test('an unfinished payment stays the buyer\'s turn, and the decision waits for it', () => {
		const order = buildOrder('853927', 'replace', { status: 'pending' })
		assert.deepEqual([order.state, order.payment, order.turn, order.changeable], ['payment', 'started', 'buyer', false])
	})

	test('a cancelled payment can be paid again, and the decision changed', () => {
		const order = buildOrder('853927', 'replace', { status: 'canceled' })
		assert.deepEqual([order.state, order.payment, order.turn, order.online, order.changeable], ['payment', 'unpaid', 'buyer', 'canceled', true])
	})

	test('once paid, the decision stays', () => {
		const order = buildOrder('853927', 'replace', { status: 'succeeded', paidAt })
		assert.deepEqual([order.state, order.answer, order.changeable], ['shipping', 'replace', false])
	})

	test('a payment counts only where an invoice is due', () => {
		for (const number of ['853933', '853889', '853874']) {
			const order = buildOrder(number, null, { status: 'succeeded', paidAt })
			assert.deepEqual([order.state, order.online, order.changed], [buildOrder(number).state, null, false])
		}
	})

	test('an order is changed once answered or paid', () => {
		assert.equal(listOrders().some(order => order.changed), false)
		assert.equal(listOrders({ 853927: 'wait' }).find(order => order.number === '853927').changed, true)
	})

	test('sums go to YooKassa as rubles with kopecks', () => {
		assert.deepEqual([4137000, 13178605, 5].map(amount), ['41370.00', '131786.05', '0.05'])
	})
})

describe('shipping estimate', () => {
	test('the order waits for its slowest position', () => {
		assert.deepEqual(shippingDays(buildOrder('853902').items), [5, 7])
		assert.equal(shippingDays(buildOrder('853941').items), null)
		assert.equal(buildOrder('853941').shipping, null)
	})

	test('counts working days in Moscow, past weekends and the New Year holidays', () => {
		const day = time => new Date(time).toISOString().slice(0, 10)
		// 23:00 on Friday in Moscow still counts as Friday.
		assert.equal(day(addWorkdays('2026-12-25T20:00:00Z', 1)), '2026-12-28')
		assert.equal(day(addWorkdays('2026-12-31T09:00:00Z', 1)), '2027-01-11')
		assert.equal(day(addWorkdays('2026-12-28T09:00:00Z', -1)), '2026-12-25')
		assert.deepEqual(shippingDates('2026-12-30T09:00:00Z', [2, 3]), ['2027-01-11', '2027-01-12'])
	})

	test('dates count from today until the invoice is paid', () => {
		const now = Date.parse('2026-12-21T09:00:00Z')
		assert.deepEqual(buildOrder('853902', null, null, now).shipping.dates, ['2026-12-28', '2026-12-30'])
		assert.deepEqual(buildOrder('853933', null, null, now).shipping, { days: [5, 7], dates: null, paid: false })
		assert.equal(buildOrder('853874', null, null, now).shipping.dates, null)
	})

	test('reads as words', () => {
		assert.deepEqual([[2, 3], [5, 7], [1, 1], [21, 21]].map(workdays), ['2–3\u00a0рабочих дня', '5–7\u00a0рабочих дней', '1\u00a0рабочий день', '21\u00a0рабочий день'])
		assert.equal(dateRange(['2026-12-28', '2026-12-30']), '28–30 декабря')
		assert.equal(dateRange(['2026-12-30', '2027-01-12']).replace(/\s/g, ' '), '30 декабря 2026 г. – 12 января 2027 г.')
	})
})

describe('history', () => {
	const now = Date.parse('2026-12-21T09:00:00Z')
	const weekday = new Intl.DateTimeFormat('en', { weekday: 'short', timeZone: 'Europe/Moscow' })

	test('every order starts with the request and runs newest first, in the past, on working days for the company', () => {
		for (const { number, items } of orders) {
			const { history } = buildOrder(number, null, null, now)
			assert.equal(history.at(-1).text, `Получили заявку: ${positions(items.length)}`)
			assert.deepEqual(history.map(event => event.at), history.map(event => event.at).toSorted().reverse())
			assert.equal(history.every(event => Date.parse(event.at) < now), true)
			assert.equal(history.filter(event => event.by === 'company').some(event => ['Sat', 'Sun'].includes(weekday.format(new Date(event.at)))), false)
		}
	})

	test('the supplied order tells what was found and what the invoice is', () => {
		const texts = buildOrder('853933', null, null, now).history.map(event => event.text.replace(/\s/g, ' '))
		assert.ok(texts.includes('Подобрали 9 из 10'))
		assert.ok(texts.includes('Позицию 10 ещё ищем у поставщиков'))
		assert.ok(texts.includes('Выставили счёт DEMO-853933 на 131 786 ₽'))
	})

	test('taking a replacement reissues the invoice and says what was added', () => {
		const at = '2026-12-21T08:30:00Z'
		const order = buildOrder('853927', { answer: 'replace', at }, null, now)
		assert.deepEqual(order.reissue, { was: { number: '853927', url: '/materials/invoice-853927.pdf', totalKopecks: 3857000 }, added: [{ id: 5, supplierName: 'Колодец дренажный DN315, 1,5 м, с удлинителем 0,5 м', lineTotalKopecks: 2820000 }] })
		assert.equal(order.totalKopecks - order.reissue.was.totalKopecks, order.reissue.added[0].lineTotalKopecks)
		assert.deepEqual(order.history.slice(0, 2).map(({ at, text, by }) => [at, text.replace(/\s/g, ' '), by]), [
			['2026-12-21T08:30:00.000Z', 'Выставили новый счёт 853927-2 на 66 770 ₽ вместо 853927', 'company'],
			['2026-12-21T08:30:00.000Z', 'Вы взяли замену для позиции 5', 'buyer']
		])
	})

	test('removing the missing item keeps the first invoice and leaves the item out of the order', () => {
		const order = buildOrder('853927', { answer: 'remove', at: '2026-12-21T08:30:00Z' }, null, now)
		assert.deepEqual([order.state, order.payment, order.turn, order.answer, order.changeable], ['payment', 'unpaid', 'buyer', 'remove', true])
		assert.deepEqual([order.readyCount, order.totalCount, order.totalKopecks], [4, 4, 3857000])
		assert.deepEqual(order.invoice, { number: '853927', url: '/materials/invoice-853927.pdf' })
		assert.equal(order.reissue, null)
		assert.partialDeepStrictEqual(order.items.find(item => item.id === 5), { status: 'removed', lineTotalKopecks: null })
		assert.equal('replacement' in order.items[4], false)
		assert.partialDeepStrictEqual(order.history[0], { text: 'Вы убрали из заказа позицию 5', by: 'buyer' })
		assert.partialDeepStrictEqual(listOrders({ 853927: 'remove' }).find(row => row.number === '853927'), { state: 'payment', turn: 'buyer', readyCount: 4, totalCount: 4 })
	})

	test('nothing is reissued without a replacement taken', () => {
		assert.equal(buildOrder('853927').reissue, null)
		assert.equal(buildOrder('853927', 'wait').reissue, null)
		assert.equal(buildOrder('853927', 'remove').reissue, null)
		assert.equal(buildOrder('853889').reissue, null)
	})

	test('an answer saved without its time, by an older version, still counts', () => {
		const old = buildOrder('853927', 'replace', null, now)
		const saved = buildOrder('853927', { answer: 'replace', at: null }, null, now)
		assert.equal(saved.state, old.state)
		assert.equal(saved.totalKopecks, old.totalKopecks)
	})

	test('a payment shows in the history', () => {
		const paid = buildOrder('853902', null, { status: 'succeeded', startedAt: '2026-12-21T08:40:00Z', paidAt: '2026-12-21T08:41:00Z' }, now)
		assert.deepEqual(paid.history.slice(0, 2).map(event => event.text.replace(/\s/g, ' ')), ['Получили оплату 41 370 ₽ через ЮKassa', 'Вы начали оплату через ЮKassa'])
		const failed = buildOrder('853902', null, { status: 'canceled', startedAt: '2026-12-21T08:40:00Z' }, now)
		assert.equal(failed.history[0].text, 'Платёж через ЮKassa не прошёл, деньги не списаны')
	})

	test('says when in the buyer\'s words, in Moscow time', () => {
		const now = '2026-12-21T09:00:00Z'
		assert.equal(moment('2026-12-21T07:05:00Z', now), 'сегодня, 10:05')
		assert.equal(moment('2026-12-20T12:30:00Z', now), 'вчера, 15:30')
		assert.equal(moment('2026-12-17T13:10:00Z', now), '17 декабря, 16:10')
		// 22:00 UTC is already the next day in Moscow.
		assert.equal(moment('2026-12-20T22:00:00Z', now), 'сегодня, 01:00')
	})
})

test('formats rubles and plurals', () => {
	assert.equal(money(13178600).replace(/\s/g, ' '), '131 786 ₽')
	assert.equal(money(150).replace(/\s/g, ' '), '1,50 ₽')
	assert.deepEqual([1, 2, 9, 21].map(positions), ['1\u00a0позиция', '2\u00a0позиции', '9\u00a0позиций', '21\u00a0позиция'])
})
