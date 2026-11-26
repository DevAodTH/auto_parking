# AUTO PARKING — Technology Stack

## Current application

| Layer | Technology |
|---|---|
| Runtime | Node.js `^22.22.2 || ^24.15.0 || >=26.0.0` |
| Web framework | Next.js `16.4.6`, App Router |
| UI runtime | React `19.3.0` |
| Language | TypeScript `^5`, strict mode |
| Styling | Tailwind CSS `v4`, project design tokens |
| UI components | Project components based on TailGrids; React Aria Components for accessible interaction primitives |
| Icons | Lucide React, Bootstrap Icons, and TailGrids Icons |
| Charts | Recharts `^3.10.1` |
| Parking layout drawing | SVG and custom React components |
| Theme | next-themes; light and dark themes for Admin |
| Class utilities | clsx + tailwind-merge, combined through `cn()` |
| Excel export | SheetJS (`xlsx`) |
| Fonts | Inter and Noto Sans Thai via `next/font/google` |

## Data and application architecture

- Frontend-only demo; there is no production backend, API database, or live payment integration.
- JSON files under `src/db/` provide seed data.
- Browser runtime data is managed by domain stores through `src/db/store.ts` and saved in `localStorage`; updates sync across tabs on the same browser origin.
- Next.js Server Actions and server memory support demo authentication and user/permission management. A browser copy of user names and permissions can be restored after a server restart; passwords are not stored in that copy.
- QR PromptPay, Mobile Banking, kiosk camera, and gate operations are mock flows.

## Development and validation

| Purpose | Tool |
|---|---|
| Lint | ESLint `^10.15.0` with Next.js Core Web Vitals and TypeScript configs |
| Unit/component tests | Vitest `^4.1.12`, Testing Library, jsdom |
| Build and run | `next build`, `next start` |
| Development | `next dev` with Turbopack |

## Planned, not currently in use

MariaDB + Prisma are documented as a possible future backend stack; they are not current project dependencies.

Fabric.js is listed in `package.json` but is not imported by the application; the parking layout uses SVG.
