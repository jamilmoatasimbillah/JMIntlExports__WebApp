# ISSU-7: MySQL primary database

Replace PostgreSQL with MySQL 8.4 for the existing application and Compose stack. Preserve admin identity, drafts, catalogue, stock ledger, automation receipts, orders and refund history. Keep commerce/provider behavior and unrelated services unchanged.

Use a new MySQL migration lineage; retain historical PostgreSQL SQL unchanged for legacy transfer and audit. Provide a guarded, explicit one-time data transfer into an empty MySQL application schema; never delete the source database. Validate with disposable databases before switching the local application. Production deployment and remote database changes are outside this implementation.

## Environment-based shared-store test data

User requests APP_ENV (correcting APP_END): only APP_ENV=production means production; unset and all other values mean test. Automatically prefix test products and SKUs, prevent removal, permanently classify records and their orders, and prevent shared-store test/production cross-writes. Hostinger native test-payment status remains provider-controlled. Do not silently promote existing test records by switching environment.
