<script>
	import Button from '../Button.svelte'
	import Icon from '../Icon.svelte'
	import Payment from './Payment.svelte'
	import { money, perPositions, positions } from '#lib/format.js'

	let { order } = $props()

	const ready = $derived(order.items.filter(item => item.status === 'matched' || item.status === 'replaced'))
	const open = $derived(order.items.filter(item => !ready.includes(item) && item.status !== 'removed'))
	// Why the total may still change, by the status of the open position.
	const reasons = {
		pending: 'Её цены ещё нет. Когда подберём товар, сумма изменится и мы обновим счёт.',
		offered: 'Её нет в наличии. Сумма зависит от вашего ответа.',
		waiting: 'Когда товар поступит, подтвердим цену и обновим счёт.'
	}
	// «2-3 рабочих дня после оплаты» → how many positions ship in that time.
	const shipping = $derived([...ready.reduce((times, { shippingEta }) => times.set(shippingEta, (times.get(shippingEta) ?? 0) + 1), new Map())])
	const note = 'mt-3 rounded-md border border-dashed border-track px-3 py-2'
</script>

<section aria-labelledby='summary-heading' class='rounded-xl bg-0 p-5 shadow-card'>
	<div class='flex items-baseline justify-between gap-3'>
		<h2 id='summary-heading' class='font-semibold'>{order.invoice ? `Счёт ${order.invoice.number}` : 'Счёт'}</h2>
		<Payment status={order.payment} class='self-center' />
	</div>

	{#if order.invoice}
		<p class='mt-4 text-m'>{open.length ? 'Пока итого' : 'Итого'} по {perPositions(order.readyCount)}{open.length ? ` из ${order.totalCount}` : ''}</p>
		<p class='text-3xl/tight font-semibold tracking-tight tabular-nums'>{money(order.totalKopecks)}</p>

		<!-- Until it is paid, say why this invoice replaced the earlier one, so the old PDF isn't paid by mistake. -->
		{#if order.reissue && order.state === 'payment'}
			{const { was, added } = $derived(order.reissue)}
			<div class='mt-3 rounded-md bg-panel px-3 py-2.5'>
				<p class='font-medium'>Счёт обновлён</p>
				<ul class='mt-1 space-y-1'>
					{#each added as item (item.id)}
						<li class='flex items-baseline justify-between gap-3'>
							<span class='min-w-0 text-pretty'>Замена для позиции {item.id}</span>
							<span class='flex-none font-medium tabular-nums'>+{money(item.lineTotalKopecks)}</span>
						</li>
					{/each}
				</ul>
				<p class='mt-2 text-m text-pretty'>Был счёт {was.number} на {money(was.totalKopecks)}. Он больше не действует, оплачивайте этот.</p>
			</div>
		{/if}

		{#each open as item (item.id)}
			<p class={note}>
				Без позиции {item.id}: {item.clientName}, {item.quantity}&nbsp;{item.unit}
				<span class='block text-m'>{reasons[item.status]}</span>
			</p>
		{/each}
		{#if order.totalWithReplacementKopecks}
			<p class='mt-3 flex items-baseline justify-between gap-3'>
				<span class='text-m'>С заменой</span> <span class='font-medium tabular-nums'>{money(order.totalWithReplacementKopecks)}</span>
			</p>
		{/if}

		<Button href={order.invoice.url} download='{order.invoice.number}.pdf' variant={order.state === 'matching' ? 'primary' : 'secondary'} class='mt-4 w-full'>
			<Icon name='download' />Скачать счёт в PDF
		</Button>

		<h3 class='mt-5 border-t border-line pt-4 font-medium'>Отгрузка</h3>
		<ul class='mt-1 space-y-1 text-m'>
			{#if order.state === 'done'}<li>{positions(order.readyCount)} отправлены</li>
			{:else}{#each shipping as [eta, count] (eta)}<li>{positions(count)}: {eta}</li>{/each}{/if}
		</ul>
	{:else}
		<p class='mt-4'>Счёт появится здесь, когда подберём первые товары.</p>
		<p class='mt-1 text-m'>Платить сейчас ничего не нужно.</p>
	{/if}
</section>
