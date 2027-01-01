# fake-location

Chrome extension (WXT, TypeScript, no UI framework): makes chosen sites believe they are in another country.

- Proof a change works: `npm run check` (types, ESLint, tests, and a real browser against `e2e/fixtures/`). GitHub runs it on every pull request.
- Everything committed is public: only made-up data in tests, no personal data or local paths.
- Decisions are ADRs in `docs/adr/` (Nygard format), written as public documentation: they give the project's reasons, without people, quotes or conversations.
- `src/lib/` holds the logic. `src/entrypoints/spoof.ts` is the only code that runs inside a page.
- The extension never changes the IP (`docs/adr/0001`). It makes no network requests of its own.
- The logo is a red pin with white incognito glasses: edit `assets/`, then `node scripts/icons.mjs`.
- Interface texts go in `public/_locales/en` and `es`, always both.
