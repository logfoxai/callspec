# Development

This page is for **working in this repo** (library, guide site, explorer UI). To run the live Chirp API as a user of Callspec, see [Try the demo locally](./try-the-demo-locally.md).

**Node:** library consumers need **18+**. This repo &mdash; especially `npm run validate`, `npm run dev`, and `astro:build` &mdash; needs **≥22.12** (Astro 7). CI builds the guide site on Node 24.

```bash
npm install
npm run validate       # build, lint, knip, typecheck:routes, test + coverage, astro:build
npm run dev            # guide site + search + HMR — http://127.0.0.1:4321 (or next free port up to 4330)
npm run astro:build    # static site → site/docs-site/ (+ hosted Chirp explorer at /demo/)
```

`npm run dev` wraps `oss-docs dev`: it refuses to start when another docs server is on ports 4321–4330, clears Astro's content cache, then starts. Live Chirp (try-it + MCP) is `npm run serve:chirp-demo` &mdash; documented on [Try the demo locally](./try-the-demo-locally.md).

## Guide site vs `/demo/`

| Command | What you get |
|---------|----------------|
| `npm run dev` | Markdown guides, docs search (Pagefind index from the last build), and the Chirp explorer at `/demo/` (Vite HMR for explorer UI) |
| `npm run astro:build` | Guide site plus the **hosted** Chirp explorer at `/demo/` (browse-only; banner points at the local live API). Run once before first dev search. |

The guide site is [Astro](https://astro.build/) with [Starlight](https://starlight.astro.build/) via [`@logfox/oss-docs`](https://github.com/logfoxai/oss-docs), shared by every Logfox OSS docs site. The whole site lives in `site/`. Source: `site/src/content/docs/`; config: `site/astro.config.mjs`; output: `site/docs-site/`. Production: [callspec.logfox.ai](https://callspec.logfox.ai) · explorer: [/demo/](https://callspec.logfox.ai/demo/).

## Writing guide pages

Guide sources in `site/src/content/docs/` are **plain markdown for GitHub** and the Astro guide site:

- Start with `# Page title` &mdash; no YAML frontmatter (GitHub renders frontmatter as an ugly widget).
- Link with relative paths: `[Authentication](./authentication.md)` &mdash; works on GitHub; Astro rewrites `.md` links to guide-site slugs at build time.
- At build time, the docs loader reads the `# heading` for Starlight metadata; PageTitle renders it in the chrome (the body `# heading` is hidden on the guide site).
- Splash-only CSS (`site/src/components/splash.css`) loads on the homepage only &mdash; not on guide pages.

Sidebar order: `site/astro.config.mjs`. The home page is `site/src/pages/index.astro` (splash). Guide MDX with component imports still works (`docs-ui.mdx`).

## Help build the standard

callspec is early &mdash; and we're looking for **maintainers and contributors** who want to help define how typed APIs work in the age of agents.

- **Issues & ideas:** [github.com/logfoxai/callspec/issues](https://github.com/logfoxai/callspec/issues)
- **PRs welcome** &mdash; `npm run validate` before you push; conventional commits (`feat:`, `fix:`, `docs:`, etc.)

## Support

Questions or stuck on an integration? Join us on [Discord](https://discord.gg/2wyYnBDhWQ) &mdash; reach out to **skyyskater** for direct help.
