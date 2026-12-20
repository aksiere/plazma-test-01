// YooKassa posts here when a payment changes (payment.succeeded, payment.canceled).
// A webhook can't call a remote function, so this one address is a plain endpoint.
import { getPayment, remember } from '#lib/server/yookassa.js'

export async function POST({ request, platform }) {
	const id = (await request.json().catch(() => null))?.object?.id
	if (typeof id !== 'string' || !/^[\w-]{8,64}$/.test(id)) return new Response(null, { status: 400 })

	// Anyone can post to this address, so only YooKassa's own answer about the payment counts.
	try {
		await remember(id, await getPayment(id), platform?.env?.PAYMENTS)
	} catch (problem) {
		console.error(problem)
		// YooKassa retries a notification until it gets 200.
		return new Response(null, { status: 502 })
	}
	return new Response(null, { status: 200 })
}
