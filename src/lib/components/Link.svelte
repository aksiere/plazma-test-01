<script module>
	// Kit drops a query's data once nothing refers to the query. Holding on to it means
	// the fork Kit builds on hover or touch finds its data already here.
	const kept = new Map()

	function keep(href, warm) {
		if (!warm || kept.has(href)) return
		const queries = [warm()].flat()
		kept.set(href, queries)
		Promise.all(queries).catch(() => kept.delete(href))
	}
</script>

<script>
	import { preloadCode, preloadData } from '$app/navigation'

	// `route` is the target's route id, when it differs from its path.
	// `warm` returns the remote query, or queries, the target page starts with.
	// `likely` marks the one link worth a ready fork: Kit keeps a single fork at a time.
	let { href, route = href, warm, likely = false, children, ...rest } = $props()

	function preload(node) {
		const [target, id, fork] = [href, route, likely]
		if (navigator.connection?.saveData) return

		const observer = new IntersectionObserver(([entry]) => {
			if (!entry.isIntersecting) return
			observer.disconnect()
			preloadCode(id)
			keep(target, warm)
			if (fork) preloadData(target)
		})
		observer.observe(node)
		return () => observer.disconnect()
	}
</script>

<a {href} {...rest} {@attach preload}>{@render children?.()}</a>
