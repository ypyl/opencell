# Design: Host the demo app on GitHub Pages

## Demo build

`vite.config.ts` is used for the React demo and Vitest. The library build uses
`vite.lib.config.ts` and is unchanged. The demo config sets relative asset base
for builds:

```ts
export default defineConfig(({ command }) => ({
  base: command === 'build' ? './' : '/',
  plugins: [react()],
  build: { outDir: 'dist-demo' },
  // existing test config
}))
```

`npm run build:demo` therefore writes `./assets/...` URLs in `dist-demo/index.html`
and works from `/opencell/` or any static subpath. `npm run dev` keeps root
serving on localhost.

## Pages workflow

`.github/workflows/pages.yml` uses official GitHub Pages actions pinned to
their current major releases:

- `actions/checkout@v7` and `actions/setup-node@v7` with Node 22
- `npm ci`, `npm run lint`, `npm run build:demo`, `npm test`
- `actions/configure-pages@v6`
- `actions/upload-pages-artifact@v5` with `path: dist-demo`
- `actions/deploy-pages@v5` in a `deploy` job with the
  `github-pages` environment

Triggers are `push` on `master` and `workflow_dispatch`. Concurrency is
grouped under `pages` with `cancel-in-progress: false` so a deployment cannot
interrupt another. Permissions are `contents: read`, `pages: write` and
`id-token: write`; no secret is configured. The site is enabled with GitHub
Actions as the source under repository Pages settings.

## Verification and rollback

- Local: `npm run build:demo` and inspect `dist-demo/index.html` for relative
  asset links.
- Hosted: after pushing `master`, watch the Pages workflow run finish green,
  fetch `https://ypyl.github.io/opencell/`, and open a public `.xls`/`.xlsx`
  fixture in a browser to confirm cells and tabs draw with no workbook request
  sent over the network.
- Update `README.md`, `AGENTS.md` Environments and `REPO-FACTS.md` with the
  URL and evidence.
- Rollback: revert the workflow/config commit on `master` and push (Pages
  redeploys the previous build), or disable Pages in repository settings. No
  data exists on the host to migrate.

## Boundaries

The Pages artifact contains only `dist-demo/`, built from source in this
repository. Fixtures, private corpus files, repository docs and npm package
builds are not included. The browser app continues to read chosen files
locally.
