# Frontend documentation

- [Admin management: login, accounts, and catalogue](admin/README.md)
- [Migration management: schema changes and rollback](migrations/README.md)
- [Application architecture and layering](foundation/README.md)
- [Product catalog and quick checkout](storefront/README.md)
- [Frontend deployment package](deployment/README.md)
- [PostgreSQL and Hostinger connections](integrations/README.md)

Infrastructure setup and the shared issue tracker live at the repository root.

Start with the [deployment guide](deployment/README.md) for hosting, or [connection settings](integrations/README.md) for local setup. Admin login is `/admin/login` on the deployed HTTPS domain; direct local development uses `http://localhost:3000/admin/login` and the Compose proxy uses `http://localhost:7880/admin/login`. Configure `ADMIN_ORIGIN` for the address you actually use, apply migrations, and create an admin account before signing in.
