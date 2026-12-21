import { orders } from './orders.js'
import { historyOf } from './history.js'
import { addWorkdays, shippingDates, shippingDays } from './shipping.js'
import { advance, stateOf } from './states.js'

const sum = items => items.reduce((total, item) => total + item.lineTotalKopecks, 0)
const included = item => item.status === 'matched' || item.status === 'replaced'

// Applies the buyer's answer to the positions that are waiting for one.
function settle(item, answer) {
	if (item.status !== 'offered' || !answer) return item
	const { replacement, ...rest } = item
	return { ...rest, ...(answer === 'replace' && replacement), status: { replace: 'replaced', wait: 'waiting', remove: 'removed' }[answer] }
}

function invoiceOf(source, state, answer) {
	if (state.payment === 'none') return null
	// The supplied order comes with its own PDF. The others are made by scripts/invoices.js.
	if (source.invoice) return { number: source.invoice.number, url: source.invoice.url }
	// A replacement adds a position, so it gets an invoice of its own.
	const number = answer === 'replace' ? `${source.number}-2` : source.number
	return { number, url: `/materials/invoice-${number}.pdf` }
}

// `given` is what the buyer decided earlier: an answer, or `{ answer, at }` with when they gave it.
// `online` is their YooKassa payment, `{ status, startedAt, paidAt }`, where status is pending, succeeded
// or canceled. Each counts only where the order expects it.
export function buildOrder(number, given = null, online = null, now = Date.now()) {
	const source = orders.find(order => order.number === number)
	if (!source) return null
	const { answer = null, at: answeredAt = null } = typeof given === 'string' ? { answer: given } : given ?? {}

	const next = answer && advance(source.state, answer, 'buyer')
	const due = (next || source.state) === 'payment'
	const paid = due && online?.status === 'succeeded'
	const state = stateOf(paid ? advance('payment', 'pay', 'buyer') : next || source.state)
	// Started in YooKassa and not finished yet: the buyer may have left the checkout, or be on it still.
	const checking = due && online?.status === 'pending'
	const items = source.items.map(item => settle(item, next && answer))
	const ready = items.filter(included)
	// A position the buyer removed stays in the list, so they see what became of it, but is no longer part of the order.
	const kept = items.filter(item => item.status !== 'removed')
	const offered = items.filter(item => item.status === 'offered')
	const days = shippingDays(ready)
	// Dates count from the payment. The written paid order was paid one working day ago, so its dates stay ahead.
	// Before that, the invoice shows what paying today would give.
	const from = { payment: now, shipping: paid ? online.paidAt ?? now : addWorkdays(now, -1) }[state.id]

	// The invoice as it was first written, and what taking a replacement changed in it.
	const first = source.state === 'received' ? null : { ...invoiceOf(source, stateOf(source.state), null), totalKopecks: sum(source.items.filter(included)) }
	const added = next && answer === 'replace' ? items.filter((item, index) => source.items[index].status === 'offered') : []
	const reissue = added.length ? { was: first, added: added.map(({ id, supplierName, lineTotalKopecks }) => ({ id, supplierName, lineTotalKopecks })) } : null

	const order = {
		number: source.number,
		title: source.title,
		state: state.id,
		payment: checking ? 'started' : state.payment,
		turn: state.turn,
		online: due ? online?.status ?? null : null,
		answer: next ? answer : null,
		// An answer can be taken back only until the invoice is paid. Not while a payment is open either:
		// finished later, it would pay for the old sum.
		changeable: Boolean(next && advance(state.id, 'rethink', 'buyer') && !checking),
		// Whether the buyer did anything to this order, so it is not where it started.
		changed: Boolean(next || (due && online)),
		// Working days for the whole order, and the dates they give once they can be counted from a payment.
		shipping: days && { days, dates: from ? shippingDates(from, days) : null, paid: state.id === 'shipping' },
		payer: source.payer,
		items,
		readyCount: ready.length,
		totalCount: kept.length,
		totalKopecks: ready.length ? sum(ready) : null,
		// What the total becomes if the buyer takes every replacement.
		totalWithReplacementKopecks: offered.length ? sum(ready) + sum(offered.map(item => item.replacement)) : null,
		invoice: invoiceOf(source, state, next && answer),
		reissue,
		// When the order was put together, so the history says «сегодня» and «вчера» the same everywhere.
		now: new Date(now).toISOString()
	}
	order.history = historyOf(source, order, { invoice: first, answer: next ? answer : null, answeredAt, online: due ? online : null, now })
	return order
}

// What the list of orders needs, without the positions. `given` and `online` map an order number
// to the buyer's answer and to the status of their payment.
export function listOrders(given = {}, online = {}) {
	return orders.map(({ number }) => {
		const { title, state, payment, turn, changed, readyCount, totalCount, totalKopecks } = buildOrder(number, given[number], online[number])
		return { number, title, state, payment, turn, changed, readyCount, totalCount, totalKopecks }
	})
}
