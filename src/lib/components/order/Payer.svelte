<script>
	import Icon from '../Icon.svelte'
	import mono from '@fontsource-variable/geist-mono/files/geist-mono-latin-wght-normal.woff2?url'
	import monoCyrillic from '@fontsource-variable/geist-mono/files/geist-mono-cyrillic-wght-normal.woff2?url'

	let { payer } = $props()
	const rows = $derived([
		['Плательщик', payer.name],
		['ИНН', payer.inn],
		['КПП', payer.kpp],
		['Адрес', payer.address],
		['Почта', payer.email]
	])

	// Which field was just copied: its button shows a check for a moment.
	let copied = $state(null)
	let failed = $state(false)
	let timer

	// Some browsers refuse the clipboard API, for example inside another app. The older way still works there.
	function copyByHand(value, button) {
		const area = Object.assign(document.createElement('textarea'), { value, readOnly: true })
		area.className = 'fixed opacity-0'
		document.body.append(area)
		area.select()
		const done = document.execCommand('copy')
		area.remove()
		button.focus()
		return done
	}

	async function copy(name, value, button) {
		clearTimeout(timer)
		const done = await navigator.clipboard?.writeText(value).then(() => true, () => false) || copyByHand(value, button)
		copied = done ? name : null
		failed = !done
		timer = setTimeout(() => copied = null, 1500)
	}
</script>

<svelte:head>
	{#each [mono, monoCyrillic] as href (href)}<link rel='preload' {href} as='font' type='font/woff2' crossorigin='anonymous' />{/each}
</svelte:head>

<section aria-labelledby='payer-heading'>
	<h2 id='payer-heading' class='text-base font-semibold'>Реквизиты для счёта</h2>
	<dl class='mt-3 grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-4 gap-y-0.5 pointer-coarse:gap-y-0'>
		{#each rows as [name, value] (name)}
			<dt class='text-m'>{name}</dt>
			<dd class='text-right font-mono text-[0.8125rem]/5 wrap-anywhere'>{value}</dd>
			<dd>
				<button type='button' onclick={event => copy(name, value, event.currentTarget)} aria-label='Скопировать: {name}'
					class={['grid size-7 cursor-pointer place-items-center rounded-md transition-colors hover:bg-panel pointer-coarse:size-10', copied === name ? 'text-done' : 'text-m hover:text-9']}>
					<Icon name={copied === name ? 'check' : 'copy'} />
				</button>
			</dd>
		{/each}
	</dl>
	<p aria-live='polite' class={failed ? 'mt-2 text-wait' : 'sr-only'}>{failed ? 'Не получилось скопировать. Выделите текст и скопируйте вручную.' : copied ? `Скопировано: ${copied}` : ''}</p>
</section>
