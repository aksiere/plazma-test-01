import supplied from './order.json' with { type: 'json' }

const soon = '2-3 рабочих дня после оплаты'
const later = '5-7 рабочих дней после оплаты'

// item('what the buyer asked for', quantity, unit, what we have, anything else)
function item(clientName, quantity, unit, offer, extra) {
	const [supplierName, supplierSku, rubles, shippingEta] = offer ?? []
	return {
		clientName, quantity, unit, status: offer ? 'matched' : 'queued',
		...priced(quantity, supplierName, supplierSku, rubles, shippingEta),
		...extra
	}
}

function priced(quantity, supplierName = null, supplierSku = null, rubles = null, shippingEta = null) {
	const unitPriceKopecks = rubles === null ? null : rubles * 100
	return { supplierName, supplierSku, unitPriceKopecks, lineTotalKopecks: rubles === null ? null : unitPriceKopecks * quantity, shippingEta }
}

const order = (number, title, state, items) => ({
	number, title, state, payer: supplied.payer, items: items.map((item, index) => ({ id: index + 1, ...item }))
})

// One order per state. 853933 is the supplied one, unchanged; the rest were written for this demo.
export const orders = [
	order('853941', 'Водоснабжение', 'received', [
		item('Труба ППР армированная 25 мм, 4 м', 40, 'шт.'),
		item('Угольник ППР 25 мм, 90°', 60, 'шт.'),
		item('Тройник ППР 25 мм', 24, 'шт.'),
		item('Кран шаровой ППР 25 мм', 12, 'шт.'),
		item('Клипса для трубы 25 мм', 150, 'шт.'),
		item('Коллектор на 4 выхода с расходомерами', 2, 'шт.')
	]),
	{ ...supplied, title: 'Наружная канализация', state: 'matching' },
	order('853927', 'Дренаж участка', 'choice', [
		item('Труба дренажная 110 мм в геотекстиле, бухта 50 м', 4, 'шт.', ['Труба дренажная гофрированная DN110 SN4 с фильтром из геотекстиля, бухта 50 м', 'DR-110-50', 6850, soon]),
		item('Муфта для дренажной трубы 110 мм', 10, 'шт.', ['Муфта соединительная DN110 для гофрированной трубы', 'DR-M110', 185, soon]),
		item('Геотекстиль 150 г/м², 2×50 м', 2, 'рул.', ['Геотекстиль иглопробивной 150 г/м², рулон 2×50 м', 'GT-150-2', 4300, soon]),
		item('Заглушка 110 мм', 6, 'шт.', ['Заглушка DN110 для дренажной трубы', 'DR-Z110', 120, soon]),
		item('Колодец дренажный 315 мм, высота 2 м', 3, 'шт.', null, {
			status: 'offered',
			expected: 'примерно через 3 недели',
			replacement: {
				...priced(3, 'Колодец дренажный DN315, 1,5 м, с удлинителем 0,5 м', 'DK-315-15', 9400, later),
				difference: 'Из двух частей, а не цельный. Диаметр и общая высота те же.'
			}
		})
	]),
	order('853918', 'Отопление', 'waiting', [
		item('Радиатор биметаллический 500 мм, 10 секций', 8, 'шт.', ['Радиатор биметаллический 500/80, 10 секций, боковое подключение', 'RB-500-10', 11200, soon]),
		item('Кран термостатический угловой 1/2"', 8, 'шт.', ['Клапан термостатический угловой 1/2" с термоголовкой', 'KT-12U', 1950, soon]),
		item('Кронштейн для радиатора', 24, 'шт.', ['Кронштейн анкерный с дюбелем для радиатора', 'KR-07', 95, soon]),
		item('Насос циркуляционный 25-60, 180 мм', 1, 'шт.', null, { status: 'waiting', expected: 'примерно через 2 недели' })
	]),
	order('853902', 'Электрика', 'payment', [
		item('Кабель ВВГнг-LS 3×2,5', 300, 'м', ['Кабель силовой ВВГнг(А)-LS 3×2,5 0,66 кВ', 'KB-325', 98, soon]),
		item('Автомат 16 А, C', 12, 'шт.', ['Выключатель автоматический 1P 16 А, характеристика C, 4,5 кА', 'AV-16C', 310, soon]),
		item('УЗО 40 А, 30 мА', 3, 'шт.', ['Выключатель дифференциального тока 2P 40 А, 30 мА, тип A', 'UZ-4030', 1870, soon]),
		item('Щит на 24 модуля, встраиваемый', 1, 'шт.', ['Щит распределительный встраиваемый, 24 модуля, IP41', 'SH-24V', 2640, later])
	]),
	order('853889', 'Водосточная система', 'shipping', [
		item('Желоб водосточный 125 мм, 3 м', 14, 'шт.', ['Желоб водосточный ПВХ 125 мм, 3000 мм', 'VS-125-3', 690, soon]),
		item('Труба водосточная 90 мм, 3 м', 8, 'шт.', ['Труба водосточная ПВХ 90 мм, 3000 мм', 'VS-90-3', 820, soon]),
		item('Кронштейн желоба', 42, 'шт.', ['Кронштейн желоба 125 мм, ПВХ', 'VS-K125', 115, soon]),
		item('Воронка 125/90', 4, 'шт.', ['Воронка выпускная 125/90 мм', 'VS-V125', 540, soon]),
		item('Угол желоба 90°', 4, 'шт.', ['Угол желоба регулируемый 90-150°, 125 мм', 'VS-U125', 760, soon], {
			status: 'replaced', difference: 'Угол регулируется, а не фиксированный. Размер тот же.'
		})
	]),
	order('853874', 'Внутренняя канализация', 'done', [
		item('Труба 110 мм, 2 м', 20, 'шт.', ['Труба ПП для внутренней канализации DN110, 2000 мм', 'VK-110-2', 420, soon]),
		item('Труба 50 мм, 1 м', 30, 'шт.', ['Труба ПП для внутренней канализации DN50, 1000 мм', 'VK-50-1', 130, soon]),
		item('Отвод 110 мм, 45°', 16, 'шт.', ['Отвод ПП для внутренней канализации DN110, 45°', 'VK-O110', 105, soon]),
		item('Хомут 110 мм', 40, 'шт.', ['Хомут металлический с резиновой прокладкой 107-115 мм', 'HM-110', 88, soon])
	])
]
