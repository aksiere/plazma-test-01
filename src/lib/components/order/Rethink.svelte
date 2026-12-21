<script>
	import { answerWith } from './Choice.svelte'

	let { order } = $props()

	const said = { replace: 'Вы взяли замену.', wait: 'Вы решили дождаться товара.', remove: 'Вы убрали позицию из заказа.' }
	let sending = $state(false)
	let failure = $state('')

	async function rethink() {
		sending = true
		failure = ''
		try {
			await answerWith(order.number, null)
		} catch {
			failure = 'Не получилось. Проверьте связь и попробуйте ещё раз.'
		} finally {
			sending = false
		}
	}
</script>

<p class='mt-1 text-m'>
	{said[order.answer]}
	<!-- Once the invoice is paid, or while a payment is checked, the decision stays as it is. -->
	{#if order.changeable}<button type='button' onclick={rethink} disabled={sending}
		class='cursor-pointer font-medium text-9 underline decoration-track decoration-dotted underline-offset-4 hover:decoration-solid disabled:cursor-default disabled:text-m pointer-coarse:py-2'>Изменить решение</button>
	{:else if order.payment === 'started'}<span class='block'>Изменить его можно, если оплата не завершится.</span>{/if}
</p>
<p role='alert' class='mt-1 text-wait empty:hidden'>{failure}</p>
