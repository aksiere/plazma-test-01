<script>
	import Button from '../Button.svelte'
	import { money } from '#lib/format.js'
	import { rememberCheckout } from '#lib/order/checkout.js'
	import { getOrder, pay } from '#lib/order/order.remote.js'

	let { order } = $props()

	let sending = $state(false)
	let failure = $state('')
	const checking = $derived(order.payment === 'started')

	async function start() {
		sending = true
		failure = ''
		try {
			const url = await pay(order.number)
			rememberCheckout(order.number)
			location.assign(url)
		} catch {
			failure = 'Не получилось открыть оплату. Попробуйте ещё раз.'
			sending = false
		}
	}

	// The buyer may have paid in another tab, or YooKassa may still be confirming it. The page changes by itself once it is paid.
	$effect(() => {
		if (!checking) return
		const { number } = order
		const timer = setInterval(() => getOrder(number).refresh().catch(() => {}), 4000)
		return () => clearInterval(timer)
	})
</script>

<!-- Coming back from YooKassa with the browser's Back button shows this page from memory. -->
<svelte:window onpageshow={() => sending = false} />

{#if checking}
	<Button onclick={start} disabled={sending} class='mt-3 max-sm:w-full'>{sending ? 'Открываем ЮKassa…' : 'Продолжить оплату'}</Button>
	<p class='mt-2 flex items-center gap-2 text-m'>
		<span aria-hidden='true' class='size-1.5 flex-none animate-pulse rounded-full bg-accent motion-reduce:animate-none'></span>
		Если вы уже оплатили, страница обновится сама.
	</p>
{:else}
	{#if order.online === 'canceled'}<p class='mt-3 text-wait'>Прошлый платёж не прошёл. Деньги не списаны, можно оплатить ещё раз.</p>{/if}
	<Button onclick={start} disabled={sending} class='mt-3 max-sm:w-full'>{sending ? 'Открываем ЮKassa…' : `Оплатить ${money(order.totalKopecks)} онлайн`}</Button>
{/if}
<p role='alert' class='mt-2 text-wait empty:hidden'>{failure}</p>
