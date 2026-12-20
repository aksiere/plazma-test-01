import * as v from 'valibot'

// How the buyer looks at the list: whose turn, what to find, and the sorting.
export const defaultView = { turn: 'all', text: '', by: 'number', down: true }

export const View = v.object({
	turn: v.picklist(['all', 'buyer', 'company', 'nobody']),
	text: v.pipe(v.string(), v.maxLength(100)),
	by: v.picklist(['number', 'state', 'ready', 'payment', 'total']),
	down: v.boolean()
})
