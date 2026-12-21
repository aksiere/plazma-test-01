<script module>
	import { tick } from 'svelte'
	import { decide } from '#lib/order/order.remote.js'

	// The page redraws in place, so take the buyer to the new status at its top.
	export async function answerWith(number, answer) {
		await decide({ number, answer })
		await tick()
		document.getElementById('status-heading')?.focus()
	}
</script>

<script>
	import Button from '../Button.svelte'
	import { glue, money, positions } from '#lib/format.js'

	let { order, item } = $props()

	let picked = $state()
	let sending = $state(false)
	let failure = $state('')

	async function send(event) {
		event.preventDefault()
		sending = true
		failure = ''
		try {
			await answerWith(order.number, picked)
		} catch {
			failure = 'Не получилось передать ответ. Проверьте связь и попробуйте ещё раз.'
		} finally {
			sending = false
		}
	}
</script>

{#snippet option(value, title, body)}
	<label class='flex cursor-pointer gap-3 rounded-lg bg-0 p-3 shadow-card transition-shadow duration-160 has-checked:shadow-[0_0_0_2px_var(--color-accent)] has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-accent'>
		<input type='radio' name='answer' {value} bind:group={picked} required disabled={sending} class='peer sr-only' />
		<span aria-hidden='true' class='mt-0.5 grid size-4 flex-none place-items-center rounded-full border-[1.5px] border-track peer-checked:border-accent peer-checked:bg-accent peer-checked:after:size-1.5 peer-checked:after:rounded-full peer-checked:after:bg-0'></span>
		<span class='min-w-0 flex-1'>
			<span class='block font-medium'>{title}</span>
			{@render body()}
		</span>
	</label>
{/snippet}

{#snippet replacement()}
	<span class='block wrap-anywhere'>{glue(item.replacement.supplierName)}</span>
	<span class='block text-m'>{item.replacement.difference}</span>
	<span class='mt-1.5 flex flex-wrap justify-between gap-x-4'>
		<span class='text-m'>{item.quantity}&nbsp;{item.unit} × {money(item.replacement.unitPriceKopecks)}, {glue(item.replacement.shippingEta)}</span>
		<span class='font-medium tabular-nums'>{money(item.replacement.lineTotalKopecks)}</span>
	</span>
{/snippet}

{#snippet wait()}
	<span class='block wrap-anywhere'>{glue(item.clientName)}</span>
	<span class='block text-m'>Поступит {item.expected}. Тогда подтвердим цену и обновим счёт.</span>
{/snippet}

{#snippet remove()}
	<span class='block text-m text-pretty'>Заказ уйдёт без неё: {positions(order.readyCount)} на {money(order.totalKopecks)}. Счёт уже готов.</span>
{/snippet}

<form onsubmit={send} class='mt-3'>
	<fieldset class='grid gap-2'>
		<legend class='sr-only'>Что делать с позицией «{item.clientName}»</legend>
		{@render option('replace', 'Взять замену', replacement)}
		{@render option('wait', 'Дождаться нужного товара', wait)}
		{@render option('remove', 'Убрать из заказа', remove)}
	</fieldset>
	<Button disabled={sending} class='mt-3 max-sm:w-full'>{sending ? 'Передаём ответ…' : 'Подтвердить выбор'}</Button>
	<p role='alert' class='mt-2 text-wait empty:hidden'>{failure}</p>
</form>
