<script>
	import Icon from '../Icon.svelte'
	import { payments } from '#lib/order/states.js'

	let { status, class: className } = $props()

	const looks = { none: ['clock', 'text-m'], unpaid: ['clock', 'text-wait'], started: ['clock', 'text-accent-ink'], paid: ['check', 'text-ok'] }
</script>

<span class={['inline-flex flex-none items-center gap-1 font-medium', looks[status][1], className]}>
	<Icon name={looks[status][0]} />{payments[status]}
</span>
