<script>
	import { tick, untrack } from 'svelte'
	import { flip } from 'svelte/animate'
	import { prefersReducedMotion } from 'svelte/motion'
	import Button from '../Button.svelte'
	import Icon from '../Icon.svelte'
	import OrderLink from './OrderLink.svelte'
	import Payment from './Payment.svelte'
	import { money } from '#lib/format.js'
	import { getView, saveView } from '#lib/order/order.remote.js'
	import { payments, stateOf, states } from '#lib/order/states.js'
	import { defaultView } from '#lib/order/view.js'

	let { orders, saved } = $props()

	// The server already drew the list this way, so nothing jumps when the page comes alive.
	const view = $state({ ...untrack(() => saved) })

	let timer
	function change(next, delay = 0) {
		Object.assign(view, next)
		const latest = { ...view }
		getView().set(latest)
		clearTimeout(timer)
		// If saving fails, the list still works, it just won't be remembered.
		timer = setTimeout(() => saveView(latest).catch(() => {}), delay)
	}

	const turns = [['all', 'Все'], ['buyer', 'Ваш ход'], ['company', 'В работе'], ['nobody', 'Завершены']]
	const columns = [
		{ id: 'number', name: 'Заявка', value: order => Number(order.number) },
		{ id: 'state', name: 'Статус', value: order => states.findIndex(({ id }) => id === order.state) },
		{ id: 'ready', name: 'Подобрано', value: order => order.readyCount / order.totalCount },
		{ id: 'payment', name: 'Оплата', value: order => Object.keys(payments).indexOf(order.payment) },
		{ id: 'total', name: 'Сумма', value: order => order.totalKopecks ?? -1, right: true }
	]
	const tracks = 'md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_5rem_8.5rem_6rem_1rem] lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_9rem_8.5rem_7rem_1rem]'

	const inTurn = turn => orders.filter(order => turn === 'all' || order.turn === turn)
	const rows = $derived.by(() => {
		const text = view.text.trim().toLowerCase()
		const { value } = columns.find(({ id }) => id === view.by)
		return inTurn(view.turn)
			.filter(order => `${order.number} ${order.title} ${stateOf(order.state).label}`.toLowerCase().includes(text))
			.sort((a, b) => (value(a) - value(b)) * (view.down ? -1 : 1))
	})

	// Rows slide only when sorting changes, not while filtering or when the page opens.
	let sorting = $state(false)
	async function sort(id) {
		sorting = true
		change({ by: id, down: view.by === id ? !view.down : false })
		await tick()
		sorting = false
	}
</script>

<div class='flex flex-wrap items-center justify-between gap-3'>
	<div role='group' aria-label='Показать заявки' class='flex flex-wrap gap-1.5'>
		{#each turns as [turn, name] (turn)}
			<button type='button' aria-pressed={view.turn === turn} onclick={() => change({ turn })}
				class='inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-full bg-0 px-2.5 font-medium sm:px-3.5 shadow-card hover:bg-canvas active:bg-1 aria-pressed:bg-9 aria-pressed:text-0 pointer-coarse:min-h-11'>
				{name} <span class={['tabular-nums max-sm:sr-only', view.turn === turn ? 'text-0/70' : 'text-m']}>{inTurn(turn).length}</span>
			</button>
		{/each}
	</div>
	<label class='relative w-full sm:w-64'>
		<span class='sr-only'>Найти заявку</span>
		<span class='pointer-events-none absolute inset-y-0 left-3 grid place-items-center text-m'><Icon name='search' /></span>
		<input type='search' bind:value={() => view.text, text => change({ text }, 300)} maxlength='100' placeholder='Номер, название или статус'
			class='min-h-9 w-full rounded-md bg-0 pr-3 pl-9 text-base shadow-card outline-accent placeholder:text-m focus-visible:outline-2 sm:text-sm pointer-coarse:min-h-11' />
	</label>
</div>
<p role='status' class='sr-only'>Показано {rows.length} из {orders.length}</p>

<div role='table' aria-label='Заявки' aria-rowcount={rows.length + 1} class='mt-4 overflow-hidden rounded-xl bg-0 shadow-card'>
	<div role='rowgroup' class='border-b border-line max-md:hidden'>
		<div role='row' class={['grid gap-x-4 px-5', tracks]}>
			{#each columns as { id, name, right } (id)}
				{const active = $derived(view.by === id)}
				<div role='columnheader' aria-sort={active ? view.down ? 'descending' : 'ascending' : 'none'} class={['flex', right && 'justify-end']}>
					<button type='button' onclick={() => sort(id)}
						class={['group flex min-h-10 cursor-pointer items-center gap-1 text-xs hover:text-9', right && 'flex-row-reverse', active ? 'font-medium text-9' : 'text-m']}>
						{name}
						<span class={['transition-[rotate,opacity] duration-160 ease-out motion-reduce:transition-none', active && view.down && 'rotate-180', !active && 'opacity-0 group-hover:opacity-60 group-focus-visible:opacity-60']}>
							<Icon name='arrow-up' size={12} width={1.75} />
						</span>
					</button>
				</div>
			{/each}
		</div>
	</div>

	<div role='rowgroup' class='divide-y divide-line'>
		{#each rows as order (order.number)}
			{const { label } = $derived(stateOf(order.state))}
			<!-- The link covers the whole row. On a phone the cells fold into two columns. -->
			<div role='row' animate:flip={{ duration: sorting && !prefersReducedMotion.current ? 200 : 0 }}
				class={['group relative grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2 bg-0 px-4 py-3.5 hover:bg-canvas active:bg-1 md:px-5', tracks]}>
				<div role='cell' class='min-w-0'>
					<OrderLink number={order.number} likely={order.state === 'choice'}
						class='block font-medium text-pretty outline-none after:absolute after:inset-0 focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-accent'>{order.title}</OrderLink>
					<span class='text-m tabular-nums'>№&nbsp;{order.number}</span>
				</div>
				<div role='cell' class='flex flex-wrap items-center gap-x-2 gap-y-1 max-md:row-start-2'>
					{label}
					{#if order.turn === 'buyer'}<span class='rounded-full bg-accent-ink px-2 text-xs/5 font-medium text-0'>Ваш ход</span>{/if}
				</div>
				<div role='cell' class='flex items-center gap-2.5 max-md:col-span-2 max-md:row-start-3'>
					<span aria-hidden='true' class='h-1.5 flex-1 overflow-hidden md:max-lg:hidden rounded-full bg-2'>
						<span class='block h-full rounded-full bg-done' style:width='{order.readyCount / order.totalCount * 100}%'></span>
					</span>
					<span class='flex-none whitespace-nowrap text-m tabular-nums lg:w-14'>{order.readyCount} из {order.totalCount}</span>
				</div>
				<div role='cell' class='flex max-md:row-start-2 max-md:justify-end'><Payment status={order.payment} /></div>
				<div role='cell' class='text-right whitespace-nowrap tabular-nums max-md:col-start-2 max-md:row-start-1 max-md:self-start'>
					{#if order.totalKopecks === null}<span class='text-m'>Цен пока нет</span>{:else}<span class='font-medium'>{money(order.totalKopecks)}</span>{/if}
				</div>
				<span aria-hidden='true' class='text-m transition-transform duration-160 ease-out group-hover:translate-x-0.5 group-hover:text-9 motion-reduce:transition-none max-md:hidden'><Icon name='chevron-right' /></span>
			</div>
		{:else}
			<div role='row' class='px-5 py-10 text-center'>
				<div role='cell'>
					<p>Таких заявок нет</p>
					<Button variant='secondary' class='mt-3' onclick={() => change(defaultView)}>Показать все</Button>
				</div>
			</div>
		{/each}
	</div>
</div>
