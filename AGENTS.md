# ts-wrappers

- `src/common/` contains the wrappers. `src/index.ts` defines the public entry point.
- `test/` contains AVA tests. `demos/` and `templates/` are included in typechecking.
- `tsup.config.ts` builds CommonJS, ESM, and their declarations into `dist/`.
- `scripts/pack-smoke.mjs` checks JavaScript entry points and TypeScript resolution from the installed tarball.

## Development

Use Node 26 for development (`nvm use` reads `.nvmrc`). CI checks Node 22, 24 and 26. The package supports Node 22.18 and later. Use pnpm 10.34.9 as pinned in `package.json`.

Run `pnpm install --frozen-lockfile`, `pnpm typecheck`, `pnpm build`, `pnpm test`, `pnpm pack-smoke`, and `pnpm audit`. The smoke test builds before packing. Only esbuild is allowed to run dependency build scripts.

The package exports separate entry points and declarations for CommonJS and ESM. Preserve existing published `dist` entry paths when changing the export map. Keep the wrapper receiver and function properties when changing wrapper implementations.

## Git and releases

Keep changes focused. Commit with Rexford Essilfie <rexfordessilfie09@gmail.com> as author and committer. Omit attribution trailers and never include secrets in files or logs. Keep Git hooks enabled and avoid force operations. The lead handles pushing, opening PRs, merging, tagging, and publishing.
