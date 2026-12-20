<script>
	import Button from '../Button.svelte'
	import { reset } from '#lib/order/order.remote.js'

	let sending = $state(false)
	let failure = $state('')

	async function start() {
		sending = true
		failure = ''
		try {
			await reset()
		} catch {
			failure = 'Не получилось. Проверьте связь и попробуйте ещё раз.'
		} finally {
			sending = false
		}
	}
</script>

<div class='mt-8 flex flex-wrap items-center gap-x-4 gap-y-3 border-t border-line pt-6 text-m'>
	<p class='text-pretty'>Ваши решения и оплаты сохранены в этом браузере.</p>
	<Button variant='secondary' type='button' onclick={start} disabled={sending} class='max-sm:w-full'>{sending ? 'Сбрасываем…' : 'Сбросить статусы'}</Button>
</div>
<p role='alert' class='mt-2 text-wait empty:hidden'>{failure}</p>
