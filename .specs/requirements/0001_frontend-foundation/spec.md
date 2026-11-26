# ISSU-1: Frontend foundation

## Outcome

Create a runnable JM International Exports Next.js frontend using the Codeken LMS frontend's engineering conventions and the infrastructure already present in this repository.

## Scope

The application lives at `apps/frontend/`. Use Next.js App Router, React, strict TypeScript, Tailwind CSS 4, the LMS feature/shared layering, and matching core dependency versions. Provide a minimal branded starting page and development and production Docker stages. Align Compose build contexts and source mounts with the checked-in frontend.

## Constraints

The user explicitly places all issue tracking at the infra level, under `.specs/`. Do not add a backend, LMS-specific features, authentication, or an ecommerce integration. Hostinger ecommerce will be connected in a later issue. Keep the existing optional infrastructure available.
