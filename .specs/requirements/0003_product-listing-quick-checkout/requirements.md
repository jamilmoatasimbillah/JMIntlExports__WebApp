# Requirements

- R1: `/` lists the live public catalog at request time with product images, titles, currency-correct regular/sale prices, and availability. Support pagination, loading, empty, and recoverable error states.
- R2: Each purchasable physical/digital product supports variant selection and integer quantity (1–10000, bounded by tracked stock). Use react-hook-form and Zod. Unsupported product configurations must not offer an invalid checkout.
- R3: Buy now sends only the selected variant ID and quantity to Hostinger v2 quick checkout, then redirects to the returned HTTPS hosted checkout URL. Disable repeat submission while pending and show recoverable errors.
- R4: Use a custom sales channel on the configured ISSU-2 store, with the known storefront domain. Keep private credentials server-only; use a BaseApi-based public storefront provider without bearer management credentials.
- R5: Success and cancel return pages link back to products. Success return is not evidence of payment; do not write local orders, claim verified payment, or change stock.
- R6: Keep routing thin, state/effects in useLogic, feature UI under features, and shared primitives under the established hierarchy. Responsive keyboard-accessible UI with labeled controls and status announcements.
- R7: Document configuration and limitations. Verify real catalog and hosted checkout session creation without placing/paying an order; run focused contract tests, lint, types, production build, and diff whitespace checks.
