<script module>
	const faces = {
		primary: 'text-0 before:bg-9 before:shadow-face hover:before:bg-[#303030] active:before:bg-[#404040]',
		secondary: 'text-9 before:bg-0 before:shadow-card hover:before:bg-canvas active:before:bg-1'
	}

	// Also used by links that should look like a button.
	// Only the face gives way under a press. The label never moves.
	export const buttonLook = (variant = 'primary') => [
		'relative isolate inline-flex min-h-9 cursor-pointer items-center justify-center gap-2 rounded-md px-3.5 py-1 text-sm font-medium whitespace-nowrap pointer-coarse:min-h-11',
		'before:absolute before:inset-0 before:-z-1 before:rounded-[inherit] before:transition-[background-color,inset] before:duration-160 before:ease-out',
		'active:before:inset-px active:before:duration-0',
		'disabled:cursor-default disabled:text-m disabled:before:inset-0 disabled:before:bg-1 disabled:before:shadow-none',
		faces[variant]
	]
</script>

<script>
	let { variant, href, class: className, children, ...rest } = $props()
</script>

<svelte:element this={href ? 'a' : 'button'} {href} class={[buttonLook(variant), className]} {...rest}>
	{@render children?.()}
</svelte:element>
