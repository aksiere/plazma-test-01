<script>
	import './layout.css'
	import { page } from '$app/state'
	import favicon from '#lib/assets/favicon.svg'
	import geist from '@fontsource-variable/geist/files/geist-latin-wght-normal.woff2?url'
	import geistExt from '@fontsource-variable/geist/files/geist-latin-ext-wght-normal.woff2?url'
	import geistCyrillic from '@fontsource-variable/geist/files/geist-cyrillic-wght-normal.woff2?url'
	import serif from '@fontsource-variable/source-serif-4/files/source-serif-4-latin-wght-normal.woff2?url'
	import serifCyrillic from '@fontsource-variable/source-serif-4/files/source-serif-4-cyrillic-wght-normal.woff2?url'
	import Button from '#lib/components/Button.svelte'
	import Link from '#lib/components/Link.svelte'
	import { getOrders, getView } from '#lib/order/order.remote.js'

	let { children } = $props()

	const home = $derived(page.route.id === '/')
	// Every page uses all five, so they start loading with the page, not after the styles.
	const fonts = [geist, geistExt, geistCyrillic, serif, serifCyrillic]
</script>

<svelte:head>
	<link rel='icon' href={favicon} />
	{#each fonts as href (href)}<link rel='preload' {href} as='font' type='font/woff2' crossorigin='anonymous' />{/each}
</svelte:head>

<header class='border-b border-line bg-0'>
	<div class='mx-auto flex min-h-14 max-w-6xl items-center justify-between gap-x-4 px-4 sm:px-6'>
		<p class='font-semibold'>Кабинет покупателя</p>
		<nav aria-label='Основная навигация'>
			<Link href='/' warm={() => [getOrders(), getView()]} likely={!home} aria-current={home ? 'page' : undefined}
				class='inline-block py-2 text-m hover:text-9 pointer-coarse:py-3 aria-[current]:font-medium aria-[current]:text-9'>Все заявки</Link>
		</nav>
	</div>
</header>
<main class='mx-auto max-w-6xl px-4 pt-8 pb-16 sm:px-6 sm:pt-12'>
	<svelte:boundary>
		{@render children?.()}
		{#snippet failed(error, reset)}
			<h1 class='font-serif text-2xl'>Не удалось загрузить страницу</h1>
			<p class='mt-2 text-m'>Проверьте связь и попробуйте ещё раз. С заявкой ничего не случилось.</p>
			<Button class='mt-4' onclick={reset}>Загрузить снова</Button>
		{/snippet}
	</svelte:boundary>
</main>
