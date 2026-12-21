<script>
	import Steps from './Steps.svelte'
	import { perPositions, positions } from '#lib/format.js'

	let { order } = $props()

	const missing = $derived(order.items.filter(item => !['matched', 'replaced'].includes(item.status)).map(item => item.clientName).join(', '))
	const replaced = $derived(order.items.some(item => item.status === 'replaced'))
	const removed = $derived(order.items.find(item => item.status === 'removed'))

	// title: the quiet part, then the part that matters.
	const copy = $derived({
		received: {
			title: ['Заявка получена,', 'скоро начнём подбор'],
			text: `В заявке ${positions(order.totalCount)}. Проверим, что есть в наличии, и покажем здесь цены и сроки.`
		},
		matching: {
			title: ['Подбираем товары,', `готово ${order.readyCount} из ${order.totalCount}`],
			text: `Цены и сроки по ${perPositions(order.readyCount)} уже известны, счёт на них можно скачать. Когда найдём остальное, сумма изменится.`
		},
		choice: {
			title: ['Одного товара нет,', 'нужно ваше решение'],
			text: `Нет в наличии: ${missing}. Можно взять замену, подождать или убрать позицию. Остальное уже готово.`
		},
		waiting: {
			title: ['Ждём поступления,', `готово ${order.readyCount} из ${order.totalCount}`],
			text: `Не хватает одного: ${missing}. Когда товар поступит, добавим его в заказ и обновим счёт.`
		},
		payment: {
			title: ['Всё готово,', 'ждём оплату'],
			text: `${replaced ? 'Замена учтена' : removed ? `Без позиции «${removed.clientName}»` : 'Есть всё, что вы просили'}: в заказе ${positions(order.readyCount)}. Сумма больше не изменится.`
		},
		shipping: {
			title: ['Счёт оплачен,', 'готовим к отгрузке'],
			text: `Собираем ${positions(order.readyCount)}. Сроки отгрузки считаем от оплаты.`
		},
		done: {
			title: ['Заказ отгружен,', 'заявка закрыта'],
			text: `Отправили ${positions(order.readyCount)}. Список товаров и счёт останутся на этой странице.`
		}
	}[order.state])
	const checking = {
		title: ['Оплата не завершена,', 'её можно продолжить'],
		text: 'Платёж в ЮKassa начат, но ещё не прошёл. Если вы уже заплатили, страница обновится сама.'
	}
	const shown = $derived(order.payment === 'started' ? checking : copy)
</script>

<section aria-labelledby='status-heading'>
	<p class='text-m'>Заявка №&nbsp;{order.number}, {order.title.toLowerCase()}</p>
	<h1 id='status-heading' tabindex='-1' class='outline-none mt-1 font-serif text-[1.75rem]/[1.2] font-[450] tracking-tight text-balance text-m sm:text-4xl/[1.15]'>
		{shown.title[0]} <span class='text-9'>{shown.title[1]}</span>
	</h1>
	<p class='mt-3 mb-7 max-w-[60ch] text-base text-pretty'>{shown.text}</p>
	<Steps {order} />
</section>
