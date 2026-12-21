<script>
	import Icon from '../Icon.svelte'
	import { glue, money } from '#lib/format.js'

	let { order } = $props()

	// What stands in place of an offer, and in place of its price.
	const missing = {
		queued: { offer: 'Подбор ещё не начался', price: 'Цены пока нет' },
		pending: { icon: 'search', offer: 'Ищем у поставщиков', price: 'Цена уточняется' },
		offered: { icon: 'clock', offer: 'Нет в наличии, ждём ваш ответ', price: 'Пока не в счёте' },
		waiting: { icon: 'clock', offer: 'Ждём поступления', price: 'Цену подтвердим' },
		removed: { offer: 'Вы убрали из заказа', price: 'Не в счёте' }
	}
	const columns = 'md:grid-cols-[1.5rem_minmax(0,1fr)_3.5rem_5.5rem_6rem]'
	const term = 'pt-px text-xs/5 text-m'
</script>

<div aria-hidden='true' class={['hidden gap-x-4 border-b border-line px-3 pb-2 text-xs text-m md:grid', columns]}>
	<span>№</span><span>Товар</span><span class='text-right'>Кол-во</span><span class='text-right'>Цена</span><span class='text-right'>Сумма</span>
</div>

<ol class='divide-y divide-line max-md:border-t max-md:border-line'>
	{#each order.items as item (item.id)}
		{const gap = $derived(missing[item.status])}
		<li class={[
			'grid grid-cols-[1.5rem_minmax(0,1fr)_auto] gap-x-2 gap-y-2 px-3 py-4 md:gap-x-4',
			item.status === 'removed' && 'text-m',
			columns,
			gap?.icon && 'my-2 rounded-lg border! border-dashed border-track! bg-0'
		]}>
			<span class='text-m tabular-nums'><span class='sr-only'>Позиция </span>{item.id}</span>

			<dl class='grid grid-cols-[5.25rem_minmax(0,1fr)] gap-x-2 gap-y-1 max-md:col-span-2'>
				<dt class={term}>Вы просили</dt>
				<dd class={['wrap-anywhere', gap && item.status !== 'removed' ? 'font-medium' : 'text-m']}>{glue(item.clientName)}</dd>
				<dt class={term}>{gap ? 'Статус' : item.difference ? 'Замена' : 'Предлагаем'}</dt>
				{#if gap}
					<dd class='flex items-start gap-1.5 text-m'>
						{#if gap.icon}<span class='mt-0.5'><Icon name={gap.icon} /></span>{/if}{gap.offer}{item.status === 'waiting' ? `, ${item.expected}` : ''}
					</dd>
				{:else}
					<dd class='font-medium wrap-anywhere'>
						{glue(item.supplierName)}
						<span class='block text-xs font-normal text-m'>Артикул {item.supplierSku}</span>
					</dd>
					{#if item.difference}
						<dt class={term}>Отличие</dt>
						<dd>{item.difference}</dd>
					{/if}
					<dt class={term}>{order.state === 'done' ? 'Отгрузка' : 'Отгрузим'}</dt>
					<dd class='text-m'>{order.state === 'done' ? 'Отправлено' : item.shippingEta ? glue(item.shippingEta) : 'Срок уточняется'}</dd>
				{/if}
			</dl>

			<p class='col-start-2 whitespace-nowrap tabular-nums max-md:pl-23 md:contents'>
				<span class='md:text-right'><span class='sr-only'>Количество: </span>{item.quantity}&nbsp;{item.unit}</span>
				{#if !gap}
					<span aria-hidden='true' class='text-m md:hidden'>×</span>
					<span class='md:text-right'><span class='sr-only'>Цена: </span>{money(item.unitPriceKopecks)}</span>
				{/if}
			</p>
			{#if gap}
				<p class='text-right text-m md:col-span-2'>{gap.price}</p>
			{:else}
				<p class='text-right font-medium whitespace-nowrap tabular-nums'><span class='sr-only'>Сумма: </span>{money(item.lineTotalKopecks)}</p>
			{/if}
		</li>
	{/each}
</ol>
