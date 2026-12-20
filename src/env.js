import { defineEnvVars } from '@sveltejs/kit/env'

// Optional, so the cabinet still runs without them. Only online payment needs them.
const optional = value => value || undefined

export const variables = defineEnvVars({
	YOOKASSA_SHOP_ID: { schema: optional, description: 'YooKassa shop ID' },
	YOOKASSA_SECRET_KEY: { schema: optional, description: 'YooKassa secret key, test_… or live_…' }
})
