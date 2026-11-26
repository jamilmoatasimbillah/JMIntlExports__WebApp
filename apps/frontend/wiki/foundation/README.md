# Frontend foundation

The frontend follows the Codeken LMS layering: App Router route entries and views delegate to domain components in `src/features/`; cross-feature modules live in `src/shared/`. Internal imports use `@/`. Static routes remain Server Components; add client boundaries and `useLogic.ts` when browser interaction or state is required.

Shared UI follows the LMS `atoms`, `molecules`, `organisms`, `hooks`, and `lib` structure. Empty shared folders are reserved with `.gitkeep`; they do not imply implemented services. Future HTTP providers belong in `shared/api/` and should extend a common BaseApi once the contract is known. Forms use react-hook-form and Zod; shared state uses React Context.

## Future Hostinger integration

There is currently no catalogue, cart, checkout, API client, authentication, or backend. The starter makes no external requests. Define the Hostinger integration contract in a later infra-level issue before adding clients or checkout flows. Private credentials must stay in a server-only environment and never use `NEXT_PUBLIC_*` names. Public configuration values used in client code are fixed at build time by Next.js and must be supplied during the image build if introduced later.

## Verification

Run `npm ci`, `npm run lint`, `npm run typecheck`, and `npm run build`. The build script includes public assets and compiled styles in standalone output. Both `npm start` and Docker production use the generated standalone `server.js`; Docker development uses `npm run dev`. Set `PORT` to change the production port and `HOSTNAME` to override the bind address. Refer to the root README for Compose commands.
