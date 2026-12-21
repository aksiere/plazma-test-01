import { addWorkdays } from './shipping.js'
import { stateOf } from './states.js'
import { money, positions } from '../format.js'

const moscow = 3 * 60 * 60 * 1000

// `days` working days before today, at `time` in Moscow: the company works on working days.
function ago(now, days, time) {
	const [hours, minutes] = time.split(':').map(Number)
	return addWorkdays(now, -days) + (hours * 60 + minutes) * 60_000 - moscow
}

// When the written orders passed their steps, in working days back from today, so the demo never goes stale.
// The supplied order comes with no dates, so it got some too.
const written = {
	received: { received: [1, '17:40'] },
	matching: { received: [3, '10:05'], started: [3, '11:20'], matched: [1, '15:30'] },
	choice: { received: [4, '09:40'], started: [4, '10:15'], matched: [2, '16:10'] },
	waiting: { received: [6, '11:00'], started: [6, '11:45'], matched: [4, '13:20'], answered: [3, '09:30'] },
	payment: { received: [3, '09:15'], started: [3, '10:00'], matched: [2, '14:00'] },
	shipping: { received: [7, '10:30'], started: [7, '11:10'], matched: [6, '15:00'], answered: [5, '10:20'] },
	done: { received: [10, '09:50'], started: [10, '10:30'], matched: [9, '16:40'], paid: [8, '11:05'], shipped: [6, '14:30'] }
}

const said = { replace: 'Вы взяли замену для позиции', wait: 'Вы решили дождаться позиции', remove: 'Вы убрали из заказа позицию' }

// What happened to the order, newest first. `by` says who did it: the buyer or the company.
// `invoice` is the first invoice with its total, `answer` the buyer's live one, `online` their YooKassa payment.
export function historyOf(source, order, { invoice, answer, answeredAt, online, now }) {
	const events = []
	const add = (at, text, by = 'company') => at !== null && events.push({ at: new Date(at).toISOString(), text, by })
	const plan = written[source.state]
	const when = step => plan[step] ? ago(now, ...plan[step]) : null
	const reached = stage => stateOf(source.state).stage >= stage || source.state === 'done'

	add(when('received'), `Получили заявку: ${positions(source.items.length)}`)
	if (reached(1)) add(when('started'), 'Менеджер начал подбор')

	const found = source.items.filter(item => item.status === 'matched')
	const missing = source.items.filter(item => item.status !== 'matched')
	if (plan.matched) {
		add(when('matched'), found.length === source.items.length ? 'Подобрали все позиции' : `Подобрали ${found.length} из ${source.items.length}`)
		for (const item of missing) {
			add(when('matched'), item.status === 'pending' || item.status === 'queued'
				? `Позицию ${item.id} ещё ищем у поставщиков`
				: `Позиции ${item.id} нет в наличии. Предложили замену, подождать или убрать её`)
		}
	}
	// A written answer came before the invoice that counts it.
	const answered = missing.find(item => item.status === 'waiting' || item.status === 'replaced')
	if (answered) add(when('answered'), `${answered.status === 'waiting' ? said.wait : 'Вы согласились на замену позиции'} ${answered.id}`, 'buyer')
	if (invoice) add(when(answered?.status === 'replaced' ? 'answered' : 'matched'), `Выставили счёт ${invoice.number} на ${money(invoice.totalKopecks)}`)

	if (answer) {
		const item = source.items.find(item => item.status === 'offered')
		add(answeredAt ?? now, `${said[answer]} ${item.id}`, 'buyer')
		if (order.reissue) add(answeredAt ?? now, `Выставили новый счёт ${order.invoice.number} на ${money(order.totalKopecks)} вместо ${order.reissue.was.number}`)
	}

	if (online?.startedAt) add(online.startedAt, online.status === 'canceled' ? 'Платёж через ЮKassa не прошёл, деньги не списаны' : 'Вы начали оплату через ЮKassa', 'buyer')
	if (online?.status === 'succeeded' && order.state !== 'payment') add(online.paidAt ?? now, `Получили оплату ${money(order.totalKopecks)} через ЮKassa`)

	// The written paid order was paid one working day ago, as its shipping dates assume.
	const paid = source.state === 'shipping' ? ago(now, 1, '12:20') : when('paid')
	if (paid !== null) add(paid, `Получили оплату ${money(order.totalKopecks)}`)
	if (source.state === 'shipping') add(paid + 60 * 60_000, 'Начали собирать заказ')
	if (source.state === 'done') add(when('shipped'), 'Заказ отгружен')

	// Newest first; of two at the same moment, the later one first.
	return events.map((event, index) => ({ ...event, index })).sort((a, b) => b.at.localeCompare(a.at) || b.index - a.index).map(({ index, ...event }) => event)
}
