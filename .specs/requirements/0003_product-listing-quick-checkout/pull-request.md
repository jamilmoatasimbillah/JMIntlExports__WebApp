# ISSU-3: Add live product catalog and Hostinger quick checkout

Customers previously saw a placeholder home page. They can now browse the live Hostinger catalog, select a variant and quantity, and use Buy now to continue to hosted delivery and payment checkout.

## Changes

- Render the public catalog at request time with currency-aware regular/sale prices, availability, pagination, and loading/error/empty states.
- Add a validated BaseApi-based public storefront provider without management credentials. Retain server-only management access and sanitize HTTP failures.
- Add react-hook-form/Zod checkout forms with stock limits, disabled pending controls, and a duplicate-submission guard.
- Redirect only to the HTTPS Hostinger checkout origin; add success/cancel return pages without treating a return as verified payment.
- Configure a custom sales channel on the existing store, retain existing channels, document its public ID and HTTPS callback domain, and update configuration templates. Credentials remain ignored.
- Record user acceptance and complete the central ISSU-3 tracker.

## Validation

From `apps/frontend`:

```sh
npm run lint
npm run typecheck
node --conditions=react-server --import tsx --test tests/*.test.ts
npx next build --webpack
node scripts/prepare-standalone.mjs
```

All passed, along with `git diff --check`. Eight tests cover store selection, credential and error handling, currency precision and sale amounts, quantity limits, unsupported configurations, variant pagination, checkout payloads, and redirect validation. Live provider verification created an unsubmitted checkout session. Browser verification confirmed quantity-zero validation and handoff for two units at ₹240 to Hostinger contact, delivery, and test-payment UI. The user confirmed the implementation works.

## Limits and follow-up

The store currently reports test payments enabled and no live payment methods; the UI displays this state. Merchant payment configuration and deployment were not performed. Callbacks use the configured `https://jm-store.codeken.app` origin because Hostinger rejects localhost callbacks. Verify delivery quotes and payment completion during merchant acceptance after live setup.

No local orders, payment verification, stock synchronization, accounts, or multi-product cart are added. No order or payment was placed during verification. Implementation commit: `3fb7659`.
