# Contributing to BlindUI

Thank you for helping. BlindUI is small on purpose, so keep each change focused on one user interaction.

## Setup

Use Node 24 and pnpm 9. Run `pnpm install --frozen-lockfile`, then `npm run dev`. Nothing needs credentials or paid services. Leave the Supabase variables unset to use local SQLite.

## Design and accessibility

Follow the [design system](design-system/blindui/MASTER.md) and the [poll page notes](design-system/blindui/pages/demo.md). Both options must appear at the same scale with identical controls. Never use color as the only selection cue. Preserve keyboard voting (A, B, Tab and Enter), visible focus, readable layouts from 360 px up and `prefers-reduced-motion`. Keep the UI copy in plain English.

## Examples and test data

Use original designs that you may redistribute. Tests use generated images and synthetic prompts. Never commit real poll data, screenshots of other people's work, `.data/` databases, `.env` files, service keys or browser cookies, and never paste them into issues. `npm test` enforces the basics.

## Before opening a pull request

1. Run `npm run verify` (unit and release checks, type check, production build).
2. Run `npm run test:e2e` after `pnpm exec playwright install chromium`.
3. For changes to voting or storage, test the response before and after voting, duplicate submissions, deletion and expiry.
4. For layout changes, attach screenshots at 1440 px and 360 px or 390 px.
5. If you change `src/app/Demo.tsx`, regenerate `demo.html` so the offline demo stays in sync.

Contributions are accepted under the MIT License in [LICENSE](LICENSE).
