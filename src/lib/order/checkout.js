import { browser } from '$app/env'
import { replaceState } from '$app/navigation'
import { page } from '$app/state'

// The YooKassa checkout leaves its own pages in the tab's history, and no site can remove another's.
// Coming back, we step over them to the entry where the buyer pressed pay, so Back leads to the list again.
const key = 'checkout'

export function rememberCheckout(number) {
	// Entries ahead of this one, if the buyer had gone back. The checkout takes their place.
	const ahead = window.navigation ? navigation.entries().length - 1 - navigation.currentEntry.index : 0
	sessionStorage.setItem(key, JSON.stringify({ number, at: history.length - ahead }))
}

// Called when the order page opens. YooKassa sends the buyer back with `?from=yookassa`.
export function stepOverCheckout(number) {
	if (page.url.searchParams.get('from') !== 'yookassa') return
	let saved = null
	try {
		saved = JSON.parse(sessionStorage.getItem(key))
	} catch {}
	sessionStorage.removeItem(key)

	// This page is the last entry, so the one where the buyer pressed pay is this many steps back.
	const back = saved?.number === number ? history.length - saved.at : 0
	if (back > 0) return history.go(-back)
	// Another tab, or history too long to count: stay, without the marker.
	const url = new URL(page.url)
	url.searchParams.delete('from')
	replaceState(url, page.state)
}

// A page brought back from the history may show what it showed before the payment.
// How the document was loaded counts once: later pages in it come by the app's own links.
let loaded = browser ? performance.getEntriesByType('navigation')[0]?.type : null
export function cameBack() {
	const back = loaded === 'back_forward'
	loaded = null
	return back
}
