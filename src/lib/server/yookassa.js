import { YOOKASSA_SECRET_KEY as key, YOOKASSA_SHOP_ID as shop } from '$app/env/private'
import { amount } from '#lib/format.js'

const api = 'https://api.yookassa.ru/v3/payments'
// Final statuses never change again, so they can be kept.
const final = new Set(['succeeded', 'canceled'])

function headers() {
	if (!shop || !key) throw new Error('YOOKASSA_SHOP_ID and YOOKASSA_SECRET_KEY are not set')
	return { authorization: `Basic ${btoa(`${shop}:${key}`)}`, 'content-type': 'application/json' }
}

async function call(url, init = {}) {
	const response = await fetch(url, { ...init, headers: { ...headers(), ...init.headers }, signal: AbortSignal.timeout(10_000) })
	const body = await response.json().catch(() => ({}))
	if (!response.ok) throw new Error(`YooKassa answered ${response.status}: ${body.code ?? ''} ${body.description ?? ''}`)
	return body
}


export async function createPayment({ number, invoice, kopecks, returnUrl }) {
	const payment = await call(api, {
		method: 'POST',
		// A retried request must not charge twice.
		headers: { 'idempotence-key': crypto.randomUUID() },
		body: JSON.stringify({
			amount: { value: amount(kopecks), currency: 'RUB' },
			capture: true,
			confirmation: { type: 'redirect', return_url: returnUrl },
			description: `Оплата счёта ${invoice} по заявке № ${number}`,
			metadata: { order: number }
		})
	})
	return { id: payment.id, url: payment.confirmation.confirmation_url }
}

// What we need of a payment: its status (`waiting_for_capture` can't happen with `capture: true`,
// but would also mean "not yet"), and the order and sum it was made for.
export async function getPayment(id) {
	const { status, amount, metadata, created_at, captured_at, confirmation } = await call(`${api}/${encodeURIComponent(id)}`)
	return {
		status: final.has(status) ? status : 'pending',
		startedAt: created_at ?? null,
		paidAt: captured_at ?? null,
		// Where to finish a payment that is still open.
		url: final.has(status) ? null : confirmation?.confirmation_url ?? null,
		order: metadata?.order,
		kopecks: Math.round(Number(amount?.value) * 100)
	}
}

// `store` is the KV namespace, when there is one. Notifications fill it, so a paid order needs no call to YooKassa.
export async function paymentOf(id, store) {
	const known = await store?.get(`payment:${id}`, 'json')
	if (known) return known
	const payment = await getPayment(id)
	await remember(id, payment, store)
	return payment
}

export async function remember(id, payment, store) {
	if (final.has(payment.status)) await store?.put(`payment:${id}`, JSON.stringify(payment))
}
