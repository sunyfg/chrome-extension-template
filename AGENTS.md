# AGENTS.md

WXT + React 19 + TypeScript browser-extension template (Chrome/Firefox). Scaffold only — includes an Axios wrapper and shadcn/ui base, no app logic. Use **pnpm** (`pnpm-lock.yaml`); do not use npm/yarn.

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
- Path alias `@/` (and `~/`) resolves to the **repo root**, not `src/`. App code lives under `src/`, so imports look like `@/src/services/api/request`.
- `.wxt/` is generated and gitignored — never edit it. `tsconfig.json` extends `.wxt/tsconfig.json`, so run `wxt prepare` (or `pnpm install`) before typechecking in a fresh clone.
- WXT auto-imports `defineBackground`, `defineContentScript`, `browser`, `storage`, and React hooks; no import needed. Use `browser.*`, not `chrome.*` (WXT polyfills both browsers).
- UI uses Tailwind CSS v4 via `@tailwindcss/vite` in `wxt.config.ts` and shadcn/ui configured in `components.json` (new-york, neutral). Theme tokens/global CSS live in `entrypoints/popup/style.css`; components go in `src/components/ui`; the `cn` helper is `src/utils/cn.ts`. Add components with `pnpm dlx shadcn@latest add <name>`.
- State uses Zustand via `src/stores` (`createAppStore` with devtools + optional Chrome Storage persist; `createChromeStorageAdapter`). Docs: `src/stores/README.md`.
- TypeScript is `strict` with `noUncheckedIndexedAccess`.

## Gotchas

- `vitest`, `@playwright/test`, and `zod` are installed but not wired up: no test/playwright config. They do nothing until configured.
- React/TS compile via `pnpm compile`; the build uses Vite (WXT), so `tsc` is never part of `build`.
