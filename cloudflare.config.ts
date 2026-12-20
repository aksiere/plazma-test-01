import { bindings, defineConfig } from 'cf/config'

export default defineConfig({
	worker: {
		name: 'order-cabinet',
		compatibilityDate: '2026-11-01',
		env: {
			// Final payment statuses, filled by YooKassa notifications.
			PAYMENTS: bindings.kv(),
			YOOKASSA_SHOP_ID: bindings.secret(),
			YOOKASSA_SECRET_KEY: bindings.secret()
		}
	}
})
