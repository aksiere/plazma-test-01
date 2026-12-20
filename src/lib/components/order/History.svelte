<script>
	import { moment } from '#lib/format.js'

	let { order } = $props()

	// The latest few say what's going on. The rest are there for who wants them.
	const shown = 4
	let all = $state(false)
	const events = $derived(all ? order.history : order.history.slice(0, shown))
</script>

<section aria-labelledby='history-heading'>
	<h2 id='history-heading' class='mb-4 text-base font-semibold'>История заявки</h2>
	<ol class='ml-1 border-l border-line'>
		{#each events as event, index (event.at + event.text)}
			<li class='relative pb-4 pl-5 last:pb-0'>
				<span aria-hidden='true' class={['absolute top-1.5 -left-[4.5px] size-2 rounded-full ring-4 ring-canvas', index === 0 ? 'bg-accent' : event.by === 'buyer' ? 'bg-9' : 'bg-track']}></span>
				<p class={['text-pretty', event.by === 'buyer' && 'font-medium']}>{event.text}</p>
				<time datetime={event.at} class='text-xs text-m tabular-nums'>{moment(event.at, order.now)}</time>
			</li>
		{/each}
	</ol>
	{#if order.history.length > shown}
		<button type='button' onclick={() => all = !all} aria-expanded={all}
			class='mt-3 cursor-pointer font-medium underline decoration-track decoration-dotted underline-offset-4 hover:decoration-solid pointer-coarse:py-2'>
			{all ? 'Свернуть' : `Вся история, ${order.history.length}`}
		</button>
	{/if}
</section>
