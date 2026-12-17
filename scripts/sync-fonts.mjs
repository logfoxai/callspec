#!/usr/bin/env node
/**
 * Copy self-hosted Latin woff2 files into assets/fonts/ (Docs UI) and site/assets/fonts/ (docs site).
 * - @fontsource packages for Inter + Caveat
 * - JetBrainsMono Nerd Font Mono from nerd-fonts-woff2 (pinned tag; OFL upstream)
 *
 * Committed copies are served from publicDir (/fonts/…) so docs work without
 * relying on node_modules path resolution at runtime. The site's dev explorer
 * loads the Docs UI faces from publicDir too, so those land in both folders.
 */
import fs from 'node:fs';
import path from 'node:path';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';

const require = createRequire(import.meta.url);
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const uiFonts = path.join(root, 'assets/fonts');
const siteFonts = path.join(root, 'site/assets/fonts');

/** @see https://github.com/Nick2bad4u/nerd-fonts-woff2 */
const NERD_FONTS_WOFF2_TAG = 'v1.0.5';
const NERD_FONTS_WOFF2_BASE = `https://raw.githubusercontent.com/Nick2bad4u/nerd-fonts-woff2/${NERD_FONTS_WOFF2_TAG}`;

const fontsource = [
    [
        '@fontsource-variable/inter/files/inter-latin-wght-normal.woff2',
        'inter-latin-wght-normal.woff2',
        [uiFonts, siteFonts],
    ],
    ['@fontsource/caveat/files/caveat-latin-600-normal.woff2', 'caveat-latin-600-normal.woff2', [siteFonts]],
];

const nerdFonts = [
    [
        `${NERD_FONTS_WOFF2_BASE}/fonts/woff2/JetBrainsMono/Ligatures/Regular/JetBrainsMonoNerdFontMono-Regular.woff2`,
        'jetbrains-mono-nerd-mono-400.woff2',
        [uiFonts, siteFonts],
    ],
    [
        `${NERD_FONTS_WOFF2_BASE}/fonts/woff2/JetBrainsMono/Ligatures/SemiBold/JetBrainsMonoNerdFontMono-SemiBold.woff2`,
        'jetbrains-mono-nerd-mono-600.woff2',
        [uiFonts, siteFonts],
    ],
];

const retired = [
    'geist-latin-wght-normal.woff2',
    'outfit-latin-wght-normal.woff2',
    'jetbrains-mono-latin-400-normal.woff2',
    'jetbrains-mono-latin-600-normal.woff2',
    'plus-jakarta-sans-latin-wght-normal.woff2',
    'space-grotesk-latin-wght-normal.woff2',
    'ibm-plex-sans-latin-wght-normal.woff2',
    'ibm-plex-mono-latin-400-normal.woff2',
    'ibm-plex-mono-latin-600-normal.woff2',
];

for (const dir of [uiFonts, siteFonts]) {
    fs.mkdirSync(dir, {recursive: true});
}

for (const [pkgPath, filename, destDirs] of fontsource) {
    const src = require.resolve(pkgPath);
    for (const dir of destDirs) {
        fs.copyFileSync(src, path.join(dir, filename));
    }
    console.log(`sync-fonts: ${filename}`);
}

for (const [url, filename, destDirs] of nerdFonts) {
    const dests = destDirs.map((dir) => path.join(dir, filename));
    const res = await fetch(url);

    if (!res.ok) {
        if (dests.every((dest) => fs.existsSync(dest))) {
            console.log(`sync-fonts: keeping existing ${filename} (download ${res.status})`);
            continue;
        }
        console.error(`sync-fonts: failed to download ${url} (${res.status})`);
        process.exit(1);
    }

    const bytes = Buffer.from(await res.arrayBuffer());
    for (const dest of dests) {
        fs.writeFileSync(dest, bytes);
    }
    console.log(`sync-fonts: ${filename}`);
}

for (const dir of [uiFonts, siteFonts]) {
    for (const filename of retired) {
        const dest = path.join(dir, filename);
        if (fs.existsSync(dest)) {
            fs.unlinkSync(dest);
            console.log(`sync-fonts: removed ${path.relative(root, dest)}`);
        }
    }
}
