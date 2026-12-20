<script>
	import OrdersTable from '#lib/components/order/OrdersTable.svelte'
	import Reset from '#lib/components/order/Reset.svelte'
	import { plural } from '#lib/format.js'
	import { getOrders, getView } from '#lib/order/order.remote.js'

	const orders = $derived(await getOrders())
	const waiting = $derived(orders.filter(order => order.turn === 'buyer').length)

	// A payment being confirmed changes the list by itself too.
	$effect(() => {
		if (!orders.some(order => order.payment === 'started')) return
		const timer = setInterval(() => getOrders().refresh().catch(() => {}), 5000)
		return () => clearInterval(timer)
	})
</script>

<svelte:head>
	<title>Ваши заявки</title>
	<meta name='description' content='Все заявки: статус, оплата, сумма и где нужен ваш ответ' />
</svelte:head>

<h1 class='mb-6 font-serif text-[1.75rem]/[1.2] font-[450] tracking-tight text-balance text-m sm:text-4xl/[1.15]'>
	Ваши заявки{#if waiting}, <span class='text-9'>{waiting} {plural(waiting, 'ждёт', 'ждут', 'ждут')} вас</span>{/if}
</h1>
<OrdersTable {orders} saved={await getView()} />
<!-- Only once something changed: then every order can go back to where it started. -->
{#if orders.some(order => order.changed)}<Reset />{/if}
