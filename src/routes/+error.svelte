<script>
	import { page } from '$app/state'
	import Link from '#lib/components/Link.svelte'
	import { getOrders, getView } from '#lib/order/order.remote.js'

	const missing = $derived(page.status === 404)
</script>

<svelte:head>
	<title>{missing ? 'Страница не найдена' : 'Страница не открылась'}</title>
</svelte:head>

<h1 class='font-serif text-[1.75rem]/[1.2] font-[450] tracking-tight sm:text-4xl/[1.15]'>{missing ? 'Такой страницы нет' : 'Страница не открылась'}</h1>
<p class='mt-3 text-base'>{missing ? 'Возможно, в адресе опечатка.' : 'Попробуйте обновить её чуть позже.'}</p>
<Link href='/' warm={() => [getOrders(), getView()]} likely class='mt-4 inline-block py-2 font-medium underline decoration-track decoration-dotted underline-offset-4 hover:decoration-solid'>Перейти к заявкам</Link>
