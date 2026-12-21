// Every situation the buyer can find an order in. Processing (`stage`) and payment are
// separate tracks: an order can still be in matching while its first invoice is unpaid.

// `ahead` says what will happen there, for stages the order has not reached.
export const stages = [
	{ name: 'Заявка получена', ahead: 'Передадим менеджеру' },
	{ name: 'Подбор товаров', ahead: 'Проверим наличие, покажем цены и сроки' },
	{ name: 'Согласование', ahead: 'Если чего-то нет, предложим замену, подождать или убрать позицию' },
	{ name: 'Отгрузка', ahead: 'Отправим товары после оплаты счёта' }
]

export const payments = {
	none: 'Счёта пока нет',
	unpaid: 'Не оплачен',
	started: 'Платёж не завершён',
	paid: 'Оплачен'
}

// `turn` says whose move it is.
export const states = [
	{ id: 'received', label: 'Заявка получена', stage: 0, payment: 'none', turn: 'company' },
	{ id: 'matching', label: 'Подбираем товары', stage: 1, payment: 'unpaid', turn: 'company' },
	{ id: 'choice', label: 'Нужно ваше решение', stage: 2, payment: 'unpaid', turn: 'buyer' },
	{ id: 'waiting', label: 'Ждём поступления', stage: 2, payment: 'unpaid', turn: 'company' },
	{ id: 'payment', label: 'Ждём оплату', stage: 3, payment: 'unpaid', turn: 'buyer' },
	{ id: 'shipping', label: 'Готовим к отгрузке', stage: 3, payment: 'paid', turn: 'company' },
	{ id: 'done', label: 'Заказ отгружен', stage: 3, payment: 'paid', turn: 'nobody' }
]

const known = new Map(states.map(state => [state.id, state]))
export const stateOf = id => known.get(id)

// If we have the item, it goes into the order. If not, the buyer takes a replacement, waits for it,
// or removes it from the order.
// Until they pay, they can change their mind. Anything absent here is refused.
export const transitions = [
	{ from: 'received', event: 'start', to: 'matching', by: 'company' },
	{ from: 'matching', event: 'complete', to: 'payment', by: 'company' },
	{ from: 'matching', event: 'offer', to: 'choice', by: 'company' },
	{ from: 'choice', event: 'replace', to: 'payment', by: 'buyer' },
	{ from: 'choice', event: 'wait', to: 'waiting', by: 'buyer' },
	{ from: 'choice', event: 'remove', to: 'payment', by: 'buyer' },
	{ from: 'payment', event: 'rethink', to: 'choice', by: 'buyer' },
	{ from: 'waiting', event: 'rethink', to: 'choice', by: 'buyer' },
	{ from: 'waiting', event: 'arrive', to: 'payment', by: 'company' },
	{ from: 'payment', event: 'pay', to: 'shipping', by: 'buyer' },
	{ from: 'shipping', event: 'ship', to: 'done', by: 'company' }
]

// What the buyer can answer on the page. Paying goes through YooKassa, or the bank by the PDF.
export const answers = ['replace', 'wait', 'remove']

export function advance(from, event, by) {
	return transitions.find(move => move.from === from && move.event === event && move.by === by)?.to ?? null
}

export const orderHref = number => `/orders/${number}`
