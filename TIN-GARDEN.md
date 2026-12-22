# Tin garden

## Local preview

Use the development Clerk setup from [AUTH-SETUP.md](./AUTH-SETUP.md) with `bun run checkout:dev`. This starts a disposable database with a test product and sample tin. Open [the sample QR destination](http://localhost:3056/scan/local-forest). The sample code is public by design and must never be printed for customers. Restarting the preview discards its garden data. Clerk development accounts live separately.

The normal waitlist build keeps `TIN_REGISTRY_ENABLED=false`. Existing plant owners retain their journals. New claims and issuing labels require the registry. Test checkout and the tin registry are independent settings.

## Prepare a test batch

1. Apply migrations on a separate empty staging database. The registry migration is `20261218000200_issued_tins`. Review the existing shared database and its migration history separately before proposing changes there.
2. Set `TIN_REGISTRY_ENABLED=true` at runtime. Configure the intended HTTPS origin in `NEXT_PUBLIC_APP_URL` before building. Set `NEXT_PUBLIC_SUPPORT_EMAIL` to the approved contact. Keep the storefront in waitlist mode unless running an isolated payment rehearsal.
3. Sign in as an authorized administrator. Open **Admin → Tins**, enter a unique physical serial and choose the product. Verify its seed type against the packet before issuing. The seed type is saved at issuance. Editing the product later does not change issued seeds.
4. Print one label per tin. Confirm the domain, serial and seed type on the printed sample. Place the QR code inside the sealed tin. Anyone who can read an unused code can sign in and claim it. Keep codes out of public images, analytics, support tickets and access logs. Configure hosting logs to redact scan paths and QR query values.
5. Scan the printed label with a signed-out phone. Confirm the public preview shows the right seed and product, then sign in and claim it. Test a second account with the same label. It should see only the public growth stage and no journal or reminder data.
6. Add a journal entry, repeat it, advance one stage and set a watering reminder for two minutes ahead. Verify the due message in the garden, My Plants or dashboard. Mark it done. Verify the updated counts and leaderboard before approving the batch.

## Support

- **Lost or damaged unclaimed label** — check the physical serial against the packing record and verify purchase independently. Search by serial in Admin → Tins. Replace the label, discard the old print and supply the replacement privately. The old URL stops working.
- **Incorrect product or seed** — revoke the unclaimed label, quarantine the print and issue a corrected tin with a new serial. A revoked label cannot be reused.
- **Already claimed** — ask the customer to sign in with their original account and open My Plants. A claimed label cannot be reassigned in admin. For disputes, check the serial and proof of purchase through the approved support channel. Escalate for ownership review without revealing another account or copying the journal. Never ask for passwords or verification codes.

## Counting rules

| Event | Green Points |
| --- | ---: |
| Claim an issued tin | 100 |
| Add a distinct journal entry | 25 |
| Mark as sprouting | 10 |
| Mark as growing | 20 |
| Mark as mature | 50 |

The plant advances one stage at a time. Repeating an identical entry on the same plant in the same UTC day is rejected. A claim, journal entry or stage change and its points are saved in one transaction. Leaderboard ties use a stable account order. Existing point balances are retained.

Community figures count claimed labels matched to plants owned by active, linked accounts. Personal figures include earlier registrations. Stages are self-reported. The order counter includes only shipped and delivered orders.

Watering reminders are in-app only. Times are stored as UTC instants and displayed in the device time zone. Due reminders remain visible until dismissed. Closing the site does not trigger an email, text or push notification.
