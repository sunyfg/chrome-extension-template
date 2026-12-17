# AGENTS.md

WXT + React 19 + TypeScript browser-extension template (Chrome/Firefox). Scaffold only — no app logic yet. Use **pnpm** (`pnpm-lock.yaml`); do not use npm/yarn.

## Commands

- `pnpm install` — installs deps and runs `wxt prepare` (postinstall) to generate `.wxt/`.
- `pnpm dev` / `pnpm dev:firefox` — dev server with HMR, launches the browser.
- `pnpm build` / `pnpm build:firefox` — production build to `.output/chrome-mv3` (gitignored).
- `pnpm zip` / `pnpm zip:firefox` — packaged extension.
- `pnpm compile` — `tsc --noEmit`. This is the **only** verification script.

There is no `lint` or `test` script. `pnpm test` / `pnpm lint` will fail.

## Layout and conventions

- `entrypoints/` defines extension parts; WXT derives the manifest from file/dir names. `background.ts` = background, `content.ts` = content script, `popup/` = popup page. Add new parts as files/dirs here — there is no hand-written `manifest.json`.
- Popup manifest fields come from `entrypoints/popup/index.html` meta tags (e.g. `<meta name="manifest.type" content="browser_action">`).
- `public/` is copied verbatim and referenced by absolute path (`/wxt.svg`); `assets/` is imported.
- Path alias `@/` (and `~/`) resolves to the **repo root**, not `src/`. There is no `src/` directory.
- `.wxt/` is generated and gitignored — never edit it. `tsconfig.json` extends `.wxt/tsconfig.json`, so run `wxt prepare` (or `pnpm install`) before typechecking in a fresh clone.
- WXT auto-imports `defineBackground`, `defineContentScript`, `browser`, `storage`, and React hooks; no import needed. Use `browser.*`, not `chrome.*` (WXT polyfills both browsers).
- TypeScript is `strict` with `noUncheckedIndexedAccess`.

## Gotchas

- `vitest`, `@playwright/test`, `tailwindcss`, `axios`, `zod`, and `zustand` are installed but not wired up: no test/playwright/tailwind config and no `@import "tailwindcss"`. They do nothing until configured.
- React/TS compile via `pnpm compile`; the build uses Vite (WXT), so `tsc` is never part of `build`.
