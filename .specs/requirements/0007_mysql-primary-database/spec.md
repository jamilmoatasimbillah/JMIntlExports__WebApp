# ISSU-7: MySQL primary database

Replace PostgreSQL with MySQL 8.4 for the existing application and Compose stack. Preserve admin identity, drafts, catalogue, stock ledger, automation receipts, orders and refund history. Keep commerce/provider behavior and unrelated services unchanged.

Use a new MySQL migration lineage; retain historical PostgreSQL SQL unchanged for legacy transfer and audit. Provide a guarded, explicit one-time data transfer into an empty MySQL application schema; never delete the source database. Validate with disposable databases before switching the local application. Production deployment and remote database changes are outside this implementation.
