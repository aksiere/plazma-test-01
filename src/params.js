import { defineParams } from '@sveltejs/kit/params'
import * as v from 'valibot'

export const params = defineParams({
	order: v.pipe(v.string(), v.regex(/^\d{6}$/))
})
