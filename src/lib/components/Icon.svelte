<script module>
	const paths = {
		'arrow-up': 'M8 13V3M4 7l4-4 4 4',
		check: 'm3.5 8.5 3 3 6-7',
		'chevron-right': 'M6.5 4.5 10 8l-3.5 3.5',
		download: 'M8 2.5v7.5M4.5 7 8 10.5 11.5 7M2.5 13.5h11',
		copy: 'M5.5 5.5v-2a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v6a1 1 0 0 1-1 1h-2M3.5 5.5h6a1 1 0 0 1 1 1v6a1 1 0 0 1-1 1h-6a1 1 0 0 1-1-1v-6a1 1 0 0 1 1-1z',
		clock: 'M8 2.5a5.5 5.5 0 1 0 0 11 5.5 5.5 0 0 0 0-11zM8 5v3l2 1.5',
		search: 'M7 2.5a4.5 4.5 0 1 0 0 9 4.5 4.5 0 0 0 0-9zM10.5 10.5l3 3'
	}
</script>

<script>
	let { name, size = 16, width = 1.25 } = $props()
</script>

<svg width={size} height={size} viewBox='0 0 16 16' fill='none' stroke='currentColor' stroke-width={width}
	stroke-linecap='round' stroke-linejoin='round' aria-hidden='true' class='flex-none'><path d={paths[name]} /></svg>
