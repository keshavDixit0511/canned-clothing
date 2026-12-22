# Phase 3 test checkout

## Start a disposable store

1. Install dependencies with `bun install --frozen-lockfile`. Use Node 22 or newer. Stop any other Next development server in this checkout.
2. Use the Clerk development keys in your local `.env`. Leave the regular storefront mode at `waitlist`. Keep secrets out of chat and source control.
3. Run `bun run checkout:dev` and open [the sample shirt](http://localhost:3056/products/forest-tee). The launcher applies the checked-in migrations to a new in-memory PGlite database and overrides the child process's database URL. It never runs the demo reset script. It sets test mode for that process and calls the protected expiry route once a minute.
4. Select the M or S variant. Sign in with a development account to use the cart. A ₹1,000 shirt should cost ₹1,180 including ₹180 of test tax and free delivery. This is a test pricing assumption pending approval.
5. Exit the terminal process to discard local orders and inventory. Clerk accounts and any payments made through Razorpay test mode live in their respective development services and persist separately. Use fictitious shipping details.

The app accepts cart edits without Razorpay credentials. It checks for test credentials before reserving stock. Automated tests use a simulated gateway and require no gateway account. Run `bun run test --maxWorkers=3` for the suite, including the waitlist on the earlier schema and checkout on the new schema.

## Razorpay sandbox rehearsal

Configure these variables locally before restarting the test store. Use a separate Razorpay test environment.

| Variable | Value |
| --- | --- |
| `RAZORPAY_KEY` | Test key ID starting with `rzp_test_` |
| `RAZORPAY_SECRET` | Corresponding API secret |
| `RAZORPAY_WEBHOOK_SECRET` | Distinct random signing secret shared with the test webhook |
| `NEXT_PUBLIC_SUPPORT_EMAIL` | Approved customer support address when available |

Use [Standard Checkout](https://razorpay.com/docs/payments/payment-gateway/web-integration/standard/integration-steps/) with capture enabled. Configure [signed test webhooks](https://razorpay.com/docs/webhooks/validate-test/) for `payment.captured`, `payment.failed`, `order.paid` and `refund.processed` at an approved HTTPS endpoint serving `/api/webhooks/razorpay`. A localhost URL alone cannot receive external deliveries. The Clerk relay is separate. Without a webhook, use **Check payment** in My orders or **Recheck Razorpay** in admin while the database still exists.

For a longer rehearsal use a separate, empty PostgreSQL staging database, a dedicated development environment and a verified test administrator. Check the target database independently before applying migrations. Keep the existing shared Neon database unchanged. Never use the destructive seed to prepare a shared database.

- Apply migrations only in that isolated environment. Set `NEXT_PUBLIC_STOREFRONT_MODE=razorpay_test` **before building** and set the same value at runtime. Keep the test site access restricted.
- Configure `ORDER_EXPIRY_SECRET` as a random server secret and schedule a POST to `/api/orders/expire` with `Authorization: Bearer <secret>` every minute. Each run handles up to 50 overdue reservations. Monitor failed calls and any backlog. The temporary launcher generates its own secret.
- Use **Admin → Products** to create a product, open it, add each SKU, size, colour, measurements with units and available quantity. Set availability to In Stock and include the slug in any configured catalogue allowlist. Stock adjustments are signed changes to available units. Do not subtract an item already reserved. Legacy product stock is ignored for sales.
- Rehearse two simultaneous buyers on separate PostgreSQL connections. Confirm one reservation for the last unit. PGlite processes competing requests through one connection.

## Customer and staff rehearsal

1. Add two sizes, edit quantities, remove one and reload. Try Buy Now with an empty cart and again with unrelated cart items. Confirm the receipt includes only the selected items. Change a price before submitting and verify that checkout rejects the old quote.
2. Submit delivery details once. The reservation lasts 15 minutes. Use **My orders → Pay now**. Close the window and resume it. Simulate a blocked script and a dropped connection. Check payment status before paying again. A failed or expired order releases stock once. Reorder after cancellation.
3. Test a delayed confirmation and duplicate webhook. Confirm capture, matching INR amount and order reference in the test dashboard. Only unchanged purchased cart lines should disappear. Stop fulfilment on mismatches, partial refunds or late captures and investigate the gateway record.
4. In **Admin → Orders**, recheck payment and verify the SKU, quantity, address, PIN code and courier coverage. Mark packed, add carrier and tracking reference, mark dispatched and then mark delivered on confirmation. Use **All test orders** to find closed or unpaid orders.
5. Customers can cancel unpaid orders in My orders. For paid cancellations, stop packing and issue the full test refund from the Razorpay dashboard. Recheck until the order shows refunded. Unshipped stock is restored automatically. For a shipped return, inspect all returned garments before selecting the restock action once. Keep damaged or partial returns on hold for manual inventory review.
6. For exchanges, record the original order number and requested replacement in the support log. Complete the return and refund first, then place a separate replacement order and cross-reference both order numbers. Check stock, payment IDs and refunded amount before closing the case.

## Manual communications

Until an approved sender is connected, assign one staff member per order. Use a controlled test inbox during rehearsals. Record the timestamp, recipient, order number and notice type in the support log to prevent duplicate messages.

- **Payment confirmed** — send the order reference, items with size, colour and quantity, subtotal, tax, delivery, total, expected delivery window and support contact.
- **Dispatched** — send the order reference, carrier, tracking number and expected delivery.
- **Return or cancellation** — confirm the agreed action and reference. Send a refund confirmation only after verification, with amount and gateway reference. For exchanges include the replacement reference.
- **Exceptions** — contact the customer through the approved support channel. Never request card details, a password or an OTP.

No live-mode switch is provided. Confirm commercial terms, tax, serviceability, support, sender, production credentials, monitoring and the full sandbox rehearsal before reviewing a paid launch.
