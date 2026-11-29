# ISSU-6: order details presentation plan

Status: Implemented locally, 2026-11-29. Verification and limits are recorded in progress.md.

## Goal

An administrator should understand the order, see the next required task and inspect its history without scrolling through an unused refund form. Refund work appears when relevant and expands into an editor only on request. Preserve the existing stone/green admin design system, shared section/table components and separate order, payment and fulfillment facts.

## Current-page review

1. **Order overview — needs stronger task priority.** The actual rejected order has three equal-weight status cards, including fulfilled provider status. Items are readable, but the page offers no clear first action for the refund case or explanation of the conflicting local/provider states. Capture: `/tmp/jmintl-order-design-review/01-order-overview.jpg`.
2. **Refund and timeline — needs less persistent editing UI.** The requested case displays its complete form immediately, with amount/reference/reason controls, extensive helper text and two actions. This dominates the page and pushes event history and, at the captured intermediate width, payment/customer sections lower. Capture: `/tmp/jmintl-order-design-review/02-refund-form.jpg`.

Both saved captures were reopened and inspected. They show the existing rejected/requested case only; alternative states below are planned from the source contracts. Muted small labels/helper text warrant measured contrast and zoom checks; screenshots alone do not establish accessibility compliance. Captures are temporary local review artifacts and must not be committed with customer/contact data.

## Page anatomy

| Area | Proposed content and behavior |
| --- | --- |
| Header | Back to Orders, order number and placed date; compact, separately labeled decision/payment/fulfillment badges. Put opaque external ID and technical import details under Order references disclosure. Refresh is secondary, with last successful observation and stale state nearby. |
| Attention | One prioritized panel immediately below the header when required. Rejected paid order: “Refund needs attention”, target/recorded/provider amounts and Update refund progress. Unknown payment: Review payment details. Pending decision: clear review guidance linking to existing Orders actions. Do not add new decision workflows in this design pass. |
| Items | Compact existing semantic table with item/SKU, ordered quantity, unit price, local stock and fulfillment/returns. Horizontal overflow is contained; avoid nested decorative card borders. Current local stock is explicitly distinct from ordered stock. |
| Payment | Visible summary near items: total, paid, provider-refunded amount and expandable subtotal/discount/tax/shipping breakdown. Show requested/admin-recorded refund only in relevant refund summary. Unknown values read Not provided, never zero. |
| Sidebar | Customer/contact and shipping details, then billing details with Same as shipping when all known returned fields match. Otherwise show both; do not infer equivalence from missing fields. Remain live-only and admin-only. |
| Timeline | Below items/payment in the main column. Preserve newest-first pagination and provenance. Use a short title, concise event text, readable timestamps and expandable secondary details for verbose technical observations. Decisions/refund updates keep reason, actor and references discoverable. |
| Refund history | Terminal cases or provider-only refunds get a compact history row within payment content. Expand to read evidence and timeline links. No blank panel or disabled full form on ordinary orders. |

At wide desktop sizes use a flexible main column and approximately 20–22rem sidebar. At intermediate widths use a single content column with payment/customer summaries ahead of the long timeline. On mobile use header → attention → items → payment → customer/delivery → timeline; maintain the same logical reading order. Avoid sticky layers until their narrow/zoom behavior is verified.

The actual rejected-but-fulfilled order needs explicit context: “Rejected in this app; Hostinger reports fulfilled.” This is a review warning, not proof of a return, cancellation or refund. Separate facts must remain visible.

## Conditional refund visibility

A pure presentation helper derives these states from authoritative details. It does not mutate the case, open a request, calculate new inventory or infer a provider transaction. Apply stale/unknown/disagreement warnings over the base state rather than hiding an existing case.

| Order/refund evidence | Default presentation | Available action |
| --- | --- | --- |
| No case activity, no provider refund, no rejection-related review | No refund section or empty placeholder. | If fresh known paid balance and existing server rules permit it, secondary Order actions → Start refund follow-up. Otherwise omit this action. |
| Rejected order with known positive paid balance, requested case | Prominent Refund needs attention panel with compact summary. | Update refund progress. No automatic editor opening. |
| Rejected order with unknown paid/refunded amount | Payment review required, with unknown amounts stated. Preserve any known case summary. | Refresh/review payment; disable monetary edits until fresh known data. No guessed refund target. |
| Requested or processing case on any order | Active follow-up summary with labeled status and latest update. | Update refund progress. |
| Partial case | Active summary with requested target and cumulative amount recorded against that target. | Update refund progress. Provider remaining paid balance is shown separately. |
| Failed case | Prominent Needs attention summary including latest reason. | Review and update progress using existing allowed transitions. |
| Refunded case | Compact Refund recorded history row. Keep operator report visibly separate from provider confirmation. | View history; Request additional refund only if existing monetary/transition rules allow a larger target. |
| Cancelled follow-up | Compact Follow-up cancelled history row. Do not automatically reopen because the order is rejected. | View history; explicit Reopen follow-up only if permitted. Cancellation does not mean payment reversed. |
| Provider refund with no operator case | Compact Hostinger-reported refund row with observation time. | View history; explicit follow-up only for fresh eligible remaining paid balance. Do not create synthetic operator evidence. |
| Case totals and provider observation require reconciliation | Keep relevant case/history visible and add Review refund amounts warning. Normal provider reporting lag is labeled as unverified; a difference alone is not proof of failure or fraud. | Review evidence/refresh/update progress; never instruct another money transfer solely from the difference. |
| Provider unavailable/stale | Keep last-known case presentation with Last checked and stale warning. | Refresh; disable editor submission until the existing fresh-data contract is satisfied. |

“Remaining to record” means requested target minus cumulative admin-recorded amount. “Provider remaining paid balance” means authenticated paid minus authenticated provider refund, when both are known. These values answer different questions and must never be merged into a single Refund due amount. A fully operator-recorded case with provider amount still zero remains visibly unverified; do not hide the discrepancy or reopen another transfer automatically.

## Focused refund editor

Clicking Update refund progress opens a labeled dialog; mobile uses a full-screen dialog. It starts with a compact read-only context: order, case status, requested target, recorded amount and Hostinger-reported amount. The main action is Record update; Cancel closes without saving. Include one short persistent note: “Records external refund progress; does not send money.” Put extended integration limitations in secondary help.

- Offer only valid next statuses. Do not use a generic linear stepper: retry, cancellation and partial progress are branches.
- Show requested target when starting/reopening a case or deliberately changing its target under current rules; otherwise keep it read-only.
- Show cumulative refunded amount and required external reference when recording partial/full completion. Other status updates keep the prior amount unchanged; preserve any existing evidence in the underlying request.
- Always require a reason for this update. Place errors beside fields and focus the first invalid field. Keep entered values after validation/provider failure.
- Preserve request identity for uncertain retries. Preserve original revision and dirty values on background refresh; show Reload latest when another update makes the form stale. Do not silently overwrite edits.
- Trap keyboard focus, support Escape with dirty-discard protection, restore focus to the opener and announce save/error states. If the opener disappears after completion, focus the resulting refund-history heading.
- After success, close the editor, update summary/timeline, and announce “Refund progress recorded.” Do not label success Refund sent.

## Visual rules

Use existing typography, borders, radii and green action styling. Status chips contain meaningful text: color is supplementary. Active refund attention uses an amber surface; failed/review warnings use appropriate semantic emphasis without making every state an alarm. Use aligned tabular amounts and consistent currency formatting. Favor concise labels (Requested, Recorded externally, Hostinger reported), with explanatory help where necessary. Avoid three large equal-weight financial cards and repeated multi-paragraph disclaimers.

## Implementation and acceptance

1. Extract/refine a pure refund presentation policy; fixture-test every visibility row including zero/unknown payment, terminal cases, partial provider observations and stale refresh. Reuse current exact-money, transition and server protections.
2. Recompose the page from existing components; introduce only scoped attention/summary/editor components. No new backend endpoint, database migration or provider operation is planned.
3. Verify ordinary paid/unpaid orders have no idle refund panel; active cases have a clear first action; terminal history stays readable; submitting or refreshing changes presentation correctly without financial/inventory side effects.
4. Test keyboard open/close/dirty-discard/focus restoration, associated errors and announcements. Inspect 360/768/1440 widths and 200% zoom, long IDs/reasons, many lines, no items and paginated history. Verify customer privacy and stale-provider recovery.
5. Run meaningful fixture/UI tests, lint, strict types, production build and whitespace checks. Record any accessibility/live-state coverage limits. Use disposable data for mutations, leaving real orders/refunds unchanged.

This plan changes presentation and discoverability. Actual refunds, shipping, provider cancellation, automatic restocking and customer notifications remain outside scope.


## Delivery notes

The implemented page uses a conditional compact summary and native modal dialog, with a full-screen mobile editor. Shipping and billing remain separately visible: the current display DTO omits empty address fields and does not establish completeness, so equality of its text lines is insufficient to collapse billing safely. Timeline events keep concise visible provenance/reasons; secondary refund evidence, payment breakdown and technical order references use disclosures. Browser zoom shortcuts did not change the in-app browser zoom; actual 200% zoom and screen-reader verification remain deferred rather than claimed as passing.
