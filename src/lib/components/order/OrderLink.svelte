<script>
	import Link from '../Link.svelte'
	import { getOrder } from '#lib/order/order.remote.js'
	import { orderHref } from '#lib/order/states.js'

	let { number, children, ...rest } = $props()
</script>

<Link href={orderHref(number)} route='/orders/[number=order]' warm={() => getOrder(number)} {...rest}>{@render children?.()}</Link>
