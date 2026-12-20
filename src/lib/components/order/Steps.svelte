<script>
	import Step from '../Step.svelte'
	import Choice from './Choice.svelte'
	import Pay from './Pay.svelte'
	import Rethink from './Rethink.svelte'
	import { dateRange, glue, positions, workdays } from '#lib/format.js'
	import { stages, stateOf } from '#lib/order/states.js'

	let { order } = $props()

	const current = $derived(stateOf(order.state))
	const open = $derived(order.items.filter(item => item.status === 'pending' || item.status === 'waiting'))
	const offered = $derived(order.items.filter(item => item.status === 'offered'))
	const counted = $derived(['matching', 'choice', 'waiting'].includes(order.state))

	const statusOf = index => order.state === 'done' || index < current.stage ? 'done' : index === current.stage ? 'current' : 'ahead'
	const note = $derived({
		received: 'Менеджер скоро начнёт подбор. От вас ничего не нужно.',
		matching: 'Ищем последнее. От вас ничего не нужно.',
		choice: 'Ваш ход: выберите один из двух вариантов.',
		waiting: 'Товар в пути к нам. От вас ничего не нужно.',
		payment: order.payment === 'started' ? 'Ваш ход: завершите оплату в ЮKassa.' : 'Ваш ход: оплатите онлайн или по счёту из PDF.',
		shipping: 'Счёт оплачен, собираем товары. От вас ничего не нужно.'
	}[order.state])
	// The last stage says how long shipping takes once its time can be counted.
	const aheadOf = (index, ahead) => index === stages.length - 1 && order.shipping ? `Отгрузим за ${workdays(order.shipping.days)} после оплаты` : ahead
	const when = $derived(order.shipping?.dates && dateRange(order.shipping.dates))
	const row = 'flex items-center justify-between gap-3 rounded-lg bg-0 px-3 py-2.5 shadow-card'
</script>

<ol aria-label='Этапы заявки' class='-mx-3 space-y-1 sm:-mx-4'>
	{#each stages as { name, ahead }, index (name)}
		{const status = $derived(statusOf(index))}
		<Step number={index + 1} title={name} {status} aria-current={status === 'current' ? 'step' : undefined} note={status === 'current' ? note : status === 'ahead' ? aheadOf(index, ahead) : undefined}
			progress={status === 'current' && counted ? [order.readyCount, order.totalCount] : undefined}>
			{#if order.answer && index === stateOf('choice').stage}<Rethink {order} />{/if}
			{#if status === 'current'}
				{#each offered as item (item.id)}<Choice {order} {item} />{/each}
				{#if open.length}
					<ul class='mt-3 grid gap-2'>
						{#each open as item (item.id)}
							<li class={row}>
								<span class='flex min-w-0 items-start gap-3'>
									<span aria-hidden='true' class='mt-0.5 size-4 flex-none rounded-full border-[1.5px] border-track'></span>
									<span class='min-w-0 font-medium wrap-anywhere'>{glue(item.clientName)}, {item.quantity}&nbsp;{item.unit}</span>
								</span>
								<span class='flex-none text-right text-m max-sm:max-w-28'>{item.expected ?? 'ищем у поставщиков'}</span>
							</li>
						{/each}
					</ul>
				{:else if order.state === 'payment'}
					<Pay {order} />
					{#if when}<p class='mt-3 text-m'>Если оплатить сегодня, отгрузим ориентировочно <span class='font-medium text-9'>{when}</span>.</p>{/if}
				{:else if order.state === 'shipping'}
					<p class={[row, 'mt-3']}><span class='font-medium'>{positions(order.readyCount)}</span><span class='text-right text-m'>{#if when}отгрузим <span class='font-medium text-9'>{when}</span>{:else}срок указан у каждой{/if}</span></p>
				{/if}
			{/if}
		</Step>
	{/each}
</ol>
