# Contributing to CreaseOS

Thanks for helping improve CreaseOS. Please read this page and [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md) before opening an issue or pull request.

## Ways to help

- Report a bug with clear reproduction steps.
- Suggest a packaging structure, tool improvement or translation fix.
- Improve documentation, guides or Arabic wording.
- Send a pull request for a focused fix or feature.
- Share which converter, board or compliance rules you use so examples stay realistic.

For commercial licensing, use the commercial enquiry template instead of a code contribution. For security issues, follow [SECURITY.md](SECURITY.md).

## Development workflow

Requirements: Node.js 22 or newer (tested on Node 24) and npm.

```bash
npm ci
npm run typecheck
npm test
npm run dev
```

Build the static site the same way CI does:

```bash
NEXT_PUBLIC_BASE_PATH=/creaseos/app npm run build
# output is in out/; the committed showcase copy lives in docs/app/
```

Please run `npm run typecheck` and `npm test` before opening a pull request. If you change catalog data or demo samples, also run:

```bash
npx jiti scripts/gen-showcase-data.ts
```

and refresh the generated export in `docs/app/` if your change affects the app UI, catalog or Arabic translations.

## Pull requests

- Keep changes focused; one problem or feature per pull request.
- Match the existing code style and TypeScript conventions.
- Add or update tests for logic changes.
- Do not commit secrets, personal data, generated build caches or `node_modules`.
- Describe what changed, why, and how you tested it.
- Include screenshots for visible UI changes, in English and Arabic if text or layout changed.
- Confirm that any new data, standards reference or image is properly sourced and licensed.

By submitting a pull request you confirm that you have the right to contribute the work and that it does not copy code or assets from elsewhere without compatible attribution.

## Contributor licence grant

CreaseOS is source-available under [PolyForm Noncommercial 1.0.0](LICENSE) and is also offered under paid commercial licences. To keep that possible, contributions must include a licence grant.

By submitting a contribution (code, documentation, data, translations, graphics or other material) you agree that:

1. you license your contribution to the CreaseOS project under PolyForm Noncommercial 1.0.0 (or CC BY-NC-SA 4.0 for documentation);
2. you also grant CreaseOS a non-exclusive, worldwide, royalty-free, irrevocable, sublicensable licence to use, modify, distribute and **relicense** your contribution under other terms, including commercial licences, in whole or in part;
3. your contribution is your original work, or you have permission from the rights holder to grant these licences;
4. you are not entitled to compensation unless separately agreed in writing.

If you cannot grant these terms, please open an issue or discussion before sending a pull request. Do not contribute third-party material unless its licence is compatible and clearly noted.

## Reporting bugs

Use the bug report issue template and include:

- what you expected and what happened;
- exact steps or a minimal project file;
- browser and operating system;
- whether the problem also happens in the English/Arabic version;
- screenshots or a short recording when helpful.

Do not attach confidential customer artwork. Use a synthetic example instead.

## Code of conduct

All participation is covered by [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md). Report concerns using GitHub's private reporting channels.
