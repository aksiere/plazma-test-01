// Prints the PDF invoices in static/materials from the same data the pages use.
// Run it after changing orders.js: npm run invoices
// Needs Chrome or Edge. Set BROWSER if it is installed somewhere unusual.
import { existsSync, mkdtempSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { money } from '../src/lib/format.js'
import { buildOrder } from '../src/lib/order/order.js'
import { orders } from '../src/lib/order/orders.js'
import { answers } from '../src/lib/order/states.js'

const browser = [
	process.env.BROWSER,
	'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
	'C:/Program Files/Google/Chrome/Application/chrome.exe',
	'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
	'/usr/bin/google-chrome',
	'/usr/bin/chromium'
].find(path => path && existsSync(path))
if (!browser) throw new Error('Chrome or Edge not found, set BROWSER to its path')

const escape = text => String(text).replace(/[&<>]/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[char])

function html({ number, payer, items, invoice, totalKopecks }) {
	const ready = items.filter(item => item.lineTotalKopecks !== null)
	const open = items.filter(item => item.lineTotalKopecks === null)
	return `<!doctype html><html lang="ru"><meta charset="utf-8"><title>Счёт ${invoice.number}</title><style>
		@page { size: A4; margin: 18mm 16mm }
		body { font: 10pt/1.5 Arial, sans-serif; color: #171717; margin: 0 }
		h1 { font-size: 20pt; line-height: 1.2; margin: 0 0 2mm }
		p { margin: 0 }
		.parties { margin: 8mm 0 }
		table { width: 100%; border-collapse: collapse; font-size: 9pt }
		th { text-align: left; background: #f0f0f0 }
		th, td { padding: 2.2mm 2mm; border-bottom: 1px solid #ddd; vertical-align: top }
		.n { text-align: right; white-space: nowrap }
		.total { font-size: 15pt; font-weight: bold; text-align: right; margin: 7mm 2mm }
	</style>
	<h1>Счёт ${invoice.number}</h1><p>Заявка № ${number}</p>
	<div class="parties">
		<p>Поставщик: ООО Учебный поставщик</p>
		<p>Плательщик: ${escape(payer.name)}</p>
		<p>ИНН ${payer.inn}, КПП ${payer.kpp}</p>
		<p>${escape(payer.address)}, ${escape(payer.email)}</p>
		<p>Банковские реквизиты не указаны.</p>
	</div>
	<table><tr><th>№<th>Товар<th class="n">Кол-во<th class="n">Цена<th class="n">Сумма</tr>
	${ready.map(item => `<tr><td>${item.id}<td>${escape(item.supplierName)}<td class="n">${item.quantity} ${item.unit}<td class="n">${money(item.unitPriceKopecks)}<td class="n">${money(item.lineTotalKopecks)}</tr>`).join('')}
	</table>
	<p class="total">Итого: ${money(totalKopecks)}</p>
	${open.map(item => `<p>Позиция ${item.id} (${escape(item.clientName)}, ${item.quantity} ${item.unit}) в счёт не включена.</p>`).join('')}`
}

// Two answers can lead to the same invoice, so collect them by URL first.
const invoices = new Map()
for (const { number, invoice: supplied } of orders) {
	if (supplied) continue
	for (const answer of [null, ...answers]) {
		const order = buildOrder(number, answer)
		if (order.invoice) invoices.set(order.invoice.url, order)
	}
}

const work = mkdtempSync(join(tmpdir(), 'invoices-'))
try {
	for (const [url, order] of invoices) {
		const source = join(work, 'invoice.html')
		const target = resolve('static' + url)
		rmSync(target, { force: true })
		writeFileSync(source, html(order))
		spawnSync(browser, ['--headless=new', '--disable-gpu', '--no-first-run', '--no-pdf-header-footer', `--user-data-dir=${join(work, 'profile')}`, `--print-to-pdf=${target}`, pathToFileURL(source).href], { timeout: 60_000 })
		if (!existsSync(target)) throw new Error(`The browser did not write ${target}`)
		console.log(url, statSync(target).size, 'bytes')
	}
} finally {
	rmSync(work, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 })
}
