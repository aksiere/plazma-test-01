<script>
	import Icon from './Icon.svelte'

	// status: done | current | ahead. `progress` is [ready, total], drawn as small rings.
	let { number, title, note, status = 'current', progress, children, ...rest } = $props()

	const marks = { done: 'bg-done text-0', current: 'bg-accent text-0', ahead: 'bg-0 text-m shadow-card' }
	const titles = { done: 'text-m', current: 'font-semibold', ahead: 'text-m' }
</script>

<li {...rest} class={['grid grid-cols-[1.5rem_minmax(0,1fr)] gap-x-3 rounded-xl p-3 sm:px-4', status === 'current' && 'bg-panel']}>
	<span class={['grid size-6 place-items-center rounded-full text-xs font-semibold tabular-nums', marks[status]]}>
		{#if status === 'done'}<Icon name='check' size={14} width={2} /><span class='sr-only'>Пройдено:</span>{:else}{number}{/if}
	</span>
	<div class='min-w-0 pt-0.5'>
		<div class='flex items-start justify-between gap-4'>
			<div class='min-w-0'>
				<h2 class={['text-sm/5', titles[status]]}>{title}</h2>
				{#if note}<p class='text-pretty text-m'>{note}</p>{/if}
			</div>
			{#if progress}
				<p class='flex max-w-20 flex-none flex-wrap sm:max-w-40 justify-end gap-1 pt-0.5'>
					<span class='sr-only'>Готово {progress[0]} из {progress[1]}</span>
					{#each { length: progress[1] }, index}
						<span aria-hidden='true' class={['size-3 rounded-full border-[1.5px]', index < progress[0] ? 'border-done bg-done' : 'border-track/60']}></span>
					{/each}
				</p>
			{/if}
		</div>
		{@render children?.()}
	</div>
</li>
