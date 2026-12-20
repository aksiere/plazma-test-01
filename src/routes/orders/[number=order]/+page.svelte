<script>
	import { onMount } from 'svelte'
	import { page } from '$app/state'
	import History from '#lib/components/order/History.svelte'
	import Payer from '#lib/components/order/Payer.svelte'
	import Positions from '#lib/components/order/Positions.svelte'
	import Status from '#lib/components/order/Status.svelte'
	import Summary from '#lib/components/order/Summary.svelte'
	import { cameBack, stepOverCheckout } from '#lib/order/checkout.js'
	import { getOrder, getOrders } from '#lib/order/order.remote.js'
	import { stateOf } from '#lib/order/states.js'

	const order = $derived(await getOrder(page.params.number))

	function refresh() {
		getOrder(order.number).refresh().catch(() => {})
		getOrders().refresh().catch(() => {})
	}

	onMount(() => {
		stepOverCheckout(order.number)
		if (cameBack()) refresh()
	})
</script>

<svelte:window onpageshow={event => event.persisted && refresh()} />

<svelte:head>
	<title>{stateOf(order.state).label}. Заявка № {order.number}</title>
	<meta name='description' content='Ход обработки заявки, подобранные товары, сумма и счёт' />
</svelte:head>

<!-- On a phone the summary follows the status; on a desktop it stays in view beside the list. -->
<div class='grid gap-x-8 gap-y-10 xl:gap-x-12 lg:grid-cols-[minmax(0,1fr)_17rem] xl:grid-cols-[minmax(0,1fr)_20rem] lg:grid-rows-[auto_auto_auto_1fr]'>
	<Status {order} />
	<div class='lg:col-start-2 lg:row-span-4 lg:row-start-1'>
		<div class='lg:sticky lg:top-6'><Summary {order} /></div>
	</div>
	<section aria-labelledby='positions-heading'>
		<h2 id='positions-heading' class='mb-4 text-base font-semibold'>Позиции заявки</h2>
		<Positions {order} />
	</section>
	<History {order} />
	<Payer payer={order.payer} />
</div>
