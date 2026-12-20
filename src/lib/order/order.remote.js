import { command, getRequestEvent, query } from '$app/server'
import { error } from '@sveltejs/kit'
import * as v from 'valibot'
import { createPayment, paymentOf } from '#lib/server/yookassa.js'
import { buildOrder, listOrders } from './order.js'
import { orders } from './orders.js'
import { advance, answers } from './states.js'
import { defaultView, View } from './view.js'

const OrderNumber = v.pipe(v.string(), v.regex(/^\d{6}$/))
const Answer = v.picklist(answers)
// The answer and when it was given. An older version kept only the answer.
const Given = v.union([
	v.pipe(Answer, v.transform(answer => ({ answer, at: null }))),
	v.object({ answer: Answer, at: v.nullable(v.pipe(v.string(), v.isoTimestamp())) })
])
const Answers = v.record(OrderNumber, Given)
const Payments = v.record(OrderNumber, v.pipe(v.array(v.pipe(v.string(), v.regex(/^[\w-]{8,64}$/))), v.maxLength(5)))

// There is no database: what the buyer does is kept in their own browser, in cookies only the server reads.
function read(name, schema, fallback) {
	try {
		return v.parse(schema, JSON.parse(getRequestEvent().cookies.get(name)))
	} catch {
		// Not saved yet, or saved by an older version.
		return fallback
	}
}

function save(name, value) {
	getRequestEvent().cookies.set(name, JSON.stringify(value), { path: '/', maxAge: 60 * 60 * 24 * 30 })
}

const given = () => read('answers', Answers, {})
// Order number → the YooKassa payments the buyer started for it, the latest last.
const started = () => read('payments', Payments, {})

// The order is paid if any of its payments went through, even one the buyer started again over.
// Otherwise the latest one tells: still being checked, or cancelled.
async function onlineOf(number) {
	const ids = started()[number]
	if (!ids?.length) return null
	try {
		const store = getRequestEvent().platform?.env?.PAYMENTS
		// The cookie is the buyer's to change, so a payment counts only for the order and the sum it was made for.
		const due = buildOrder(number, given()[number])?.totalKopecks
		const payments = (await Promise.all(ids.map(id => paymentOf(id, store))))
			.filter(payment => payment.order === number && payment.kopecks === due)
		return payments.find(payment => payment.status === 'succeeded') ?? payments.at(-1) ?? null
	} catch (problem) {
		// Until YooKassa answers, the order waits rather than offering to pay twice.
		console.error(problem)
		return { status: 'pending' }
	}
}

async function orderOf(number) {
	return buildOrder(number, given()[number], await onlineOf(number)) ?? error(404, 'Такой заявки нет')
}

export const getOrders = query(async () => {
	const numbers = Object.keys(started())
	const online = Object.fromEntries(await Promise.all(numbers.map(async number => [number, await onlineOf(number)])))
	return listOrders(given(), online)
})

export const getOrder = query(OrderNumber, orderOf)

// `answer: null` takes the answer back. The fresh order and list travel in the same response.
export const decide = command(v.object({ number: OrderNumber, answer: v.nullable(Answer) }), async ({ number, answer }) => {
	const { [number]: before, ...others } = given()
	const order = await orderOf(number)
	if (!(answer ? advance(order.state, answer, 'buyer') : order.changeable)) error(409, 'Сейчас это решение изменить нельзя')

	save('answers', answer ? { ...others, [number]: { answer, at: new Date().toISOString() } } : others)
	// A changed decision changes the invoice, so payments that did not go through no longer count.
	const { [number]: dropped, ...kept } = started()
	if (dropped) save('payments', kept)
	void getOrder(number).refresh()
	void getOrders().refresh()
})

// Starts a YooKassa payment for the invoice and returns the address of its payment page.
// The amount comes from the order on the server, never from the page.
export const pay = command(OrderNumber, async number => {
	const order = await orderOf(number)
	if (order.state !== 'payment') error(409, 'Этот счёт уже оплачен или ещё не готов')

	// A payment left unfinished is continued, not started again, so the buyer can't pay twice.
	const { [number]: before = [], ...others } = started()
	const open = before.length ? await paymentOf(before.at(-1), getRequestEvent().platform?.env?.PAYMENTS).catch(() => null) : null
	if (open?.status === 'pending' && open.url && open.order === number && open.kopecks === order.totalKopecks) return open.url

	const { url } = getRequestEvent()
	const payment = await createPayment({ number, invoice: order.invoice.number, kopecks: order.totalKopecks, returnUrl: `${url.origin}/orders/${number}?from=yookassa` })
		.catch(problem => {
			console.error(problem)
			error(502, 'ЮKassa сейчас не отвечает')
		})
	save('payments', { ...others, [number]: [...before, payment.id].slice(-5) })
	return payment.url
})

// Takes back every decision and payment, so each order is where it started.
export const reset = command(() => {
	const { cookies } = getRequestEvent()
	for (const name of ['answers', 'payments']) cookies.delete(name, { path: '/' })
	void getOrders().refresh()
	for (const { number } of orders) void getOrder(number).refresh()
})

export const getView = query(() => read('view', View, defaultView))

export const saveView = command(View, view => save('view', view))
