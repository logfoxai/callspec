import {
    CALLSPEC_ARROW_LEFT_PATH,
    CALLSPEC_ARROW_RIGHT_PATH,
    CALLSPEC_ARROW_STROKE_WIDTH,
    CALLSPEC_TILE,
    CALLSPEC_WORDMARK_PATH,
} from './icons';

function escapeAttr(value: string): string {

    return value
        .replace(/&/g, '&amp;')
        .replace(/"/g, '&quot;')
        .replace(/</g, '&lt;');

}

function arrowPath(cls: string, d: string): string {

    return `<path class="cs-arrow ${cls}" d="${d}" fill="none" stroke-width="${CALLSPEC_ARROW_STROKE_WIDTH}" stroke-linecap="round" stroke-linejoin="round"></path>`;

}

/** Tile plus arrows painted in the page color. `<base href="/demo/">` breaks `url(#mask)`. */
function markShapes(): string {

    const {x, y, width, height, rx} = CALLSPEC_TILE;

    return [
        `<rect class="cs-tile" x="${x}" y="${y}" width="${width}" height="${height}" rx="${rx}" fill="currentColor"></rect>`,
        arrowPath('cs-arrow--right', CALLSPEC_ARROW_RIGHT_PATH),
        arrowPath('cs-arrow--left', CALLSPEC_ARROW_LEFT_PATH),
    ].join('');

}

/** Standalone mark — explorer header, home, and callspec.json button. */
export function renderCallspecLockupMarkOverlay(): string {

    return `<svg class="cs-lockup__mark" viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">${markShapes()}</svg>`;

}

export type CallspecLockupOptions = {
    href: string
    className?: string
    extraHtml?: string
    attrs?: Record<string, string>
};

/** Mark + wordmark laid out like site/assets/callspec-lockup-*.svg, cropped to the tile height. */
export function renderCallspecLockup(options: CallspecLockupOptions): string {

    const className = ['cs-lockup', options.className].filter(Boolean).join(' ');
    const extraAttrs = Object.entries(options.attrs ?? {})
        .map(([key, value]) => ` ${escapeAttr(key)}="${escapeAttr(value)}"`)
        .join('');

    return [
        `<a href="${escapeAttr(options.href)}" class="${className}" translate="no"${extraAttrs}>`,
        '<svg class="cs-lockup__svg" viewBox="2 12 141.23 32" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">',
        `<g class="cs-lockup__glyph" transform="translate(-0.286 9.714) scale(0.57143)">${markShapes()}</g>`,
        `<path class="cs-lockup__word" transform="translate(41.348 34.5)" d="${CALLSPEC_WORDMARK_PATH}"></path>`,
        '</svg>',
        options.extraHtml ?? '',
        '</a>',
    ].join('');

}
