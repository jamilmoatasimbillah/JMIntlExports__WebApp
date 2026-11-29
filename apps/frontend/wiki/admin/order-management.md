# Order details and refund follow-up

Open **Orders** and select an order ID to view its details. The compact page header shows the local decision, Hostinger payment and fulfillment states, items, current local stock, totals, customer contact/addresses when available, refund follow-up and the event timeline. Refresh retrieves current provider information; it does not confirm, reject or refund an order. Confirmation and rejection remain explicit actions in the Orders queue.

## Timeline

Events are newest first, in pages of 25. Each event identifies its source, occurrence time and actor when known. Provider timestamps describe events such as placement or shipment creation. Observations record when the application first saw a state or a changed payment, fulfillment, item or refund amount. Reconstructed history uses known import/decision/allocation records and is labeled accordingly; it cannot recover every earlier Hostinger transition. Repeated identical observations do not add duplicate events. Local decisions, stock allocations and refund updates are recorded transactionally and cannot be edited or deleted.

History reads remain bounded to the existing 200-order integration limit. A provider outage shows cached operational details with a warning. Contact/address data is fetched live for the authenticated page and is not retained in snapshots or the timeline; it is unavailable when the refresh fails.

## Conditional refund presentation

Ordinary orders show no refund panel. If fresh known paid balance permits a request, use **Order actions → Start refund follow-up**. Active requested/processing/partial/failed cases show a compact summary near the top with **Update refund progress**. Rejected orders with unknown payment amounts show a payment-review notice. Completed/cancelled follow-up and provider-only refund history remain available as expandable rows in Payment; rejecting an order does not automatically reopen a cancelled/completed follow-up.

The summary distinguishes requested, externally recorded and Hostinger-reported amounts. Differences prompt evidence review and may reflect reporting lag; never issue another transfer solely because these numbers differ. Existing history remains visible during provider outages, while editing requires fresh payment information.

**Update refund progress** opens a focused dialog (full-screen on mobile). Partial/full recording shows cumulative amount and evidence fields; other statuses preserve the previous recorded amount. Requested total is read-only until you explicitly choose Change requested target, except when starting/reopening a case. Escape and Cancel protect unsaved edits and return focus to the opener. **Reload latest** asks to discard unsaved edits and retrieves fresh provider/case data; failed reads retain edits. Saving records progress and closes the editor.

Payment breakdown and technical order references use disclosures. Customer/delivery details remain ahead of timeline history on narrow screens; shipping and billing stay separately visible because missing fields prevent reliable equivalence checks.

## Refund workflow

A rejected order with a known positive paid balance opens a **Requested** follow-up automatically, without issuing a refund. For another eligible order, start a request from its detail page. The workflow supports Requested, Processing externally, Partially refunded, Refunded, Failed and Cancelled follow-up. The form offers only valid next steps. Cancelling follow-up does not cancel the order or reverse any payment.

1. Review the paid amount and **Hostinger refunded** amount, then enter the requested refund target. Amounts use the order currency and its decimal precision. The target cannot exceed the paid balance available when the case opened.
2. Record a reason for every update. Mark Processing externally while arranging the actual refund through Hostinger or the payment provider.
3. After processing externally, enter the cumulative **Admin-recorded refunded** amount and a refund/payment reference. Partial completion must be greater than zero and below the target; Refunded requires the recorded amount to equal the target. Recorded refunds cannot decrease. An additional refund after completion requires a larger target within the original paid balance.
4. Save the update. Its reason, reference, amounts, actor and time appear in the timeline. A failed or uncertain response can be retried with the same form. If another operator changes the case, refresh and review before saving again. Unsaved edits survive refresh; use Reload latest to discard them and retrieve current provider/case values.

**Admin-recorded refunded** is operator-reported progress. **Hostinger refunded** is the independently observed provider amount. Neither is silently substituted for the other. Marking Refunded in this application does not transfer money or prove provider settlement. There is no verified refund-execution API in this integration.

Refund updates never restock items, undo an allocation, fulfill a shipment, cancel a provider order or notify a customer. Any justified stock correction requires an explicit reasoned inventory adjustment. Provider refresh failures prevent progress editing until fresh payment details are available.
