export const COPY_FEEDBACK_MS = 1500;

export function copyButtonContent(
    isCopied: boolean,
    idleLabel = 'Copy',
): {label: string; state: 'idle' | 'copied'} {
    return isCopied
        ? {label: 'Copied!', state: 'copied'}
        : {label: idleLabel, state: 'idle'};
}

/** Expressive Code joins multi-line `data-code` with U+007F. */
export function ecDataCodeToText(dataCode: string): string {
    return dataCode.replace(/\u007f/g, '\n');
}

export type TryCopyTextDeps = {
    writeText?: (text: string) => Promise<void>
};

/**
 * Copy text to the clipboard: succeed → true; failure → false.
 * Inject `writeText` in tests; browser path uses `navigator.clipboard.writeText`.
 */
export async function tryCopyText(text: string, deps: TryCopyTextDeps = {}): Promise<boolean> {
    if (!text) {
        return false;
    }

    const writeText = deps.writeText
        ?? (typeof navigator !== 'undefined' && navigator.clipboard?.writeText
            ? (value: string): Promise<void> => navigator.clipboard.writeText(value)
            : undefined);

    if (!writeText) {
        return false;
    }

    try {
        await writeText(text);
        return true;
    } catch {
        return false;
    }
}

const COPY_ICON_SVG =
    '<svg class="cs-copy-glyph" viewBox="0 0 16 16" aria-hidden="true" focusable="false"><path fill="currentColor" d="M4 2a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2zm2-1a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h8a1 1 0 0 0 1-1V2a1 1 0 0 0-1-1zM2 5a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h8a1 1 0 0 0 1-1v-1h1v1a2 2 0 0 1-2 2H2a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h1v1z"/></svg>';

const CHECK_ICON_SVG =
    '<svg class="cs-copy-glyph" viewBox="0 0 16 16" aria-hidden="true" focusable="false"><path fill="currentColor" d="M12.736 3.97a.733.733 0 0 1 1.047 0c.286.289.29.756.01 1.05L7.88 12.01a.733.733 0 0 1-1.065.02L3.217 8.384a.757.757 0 0 1 0-1.06.733.733 0 0 1 1.047 0l3.052 3.093 5.4-6.425z"/></svg>';

function idleLabelOf(button: HTMLButtonElement): string {
    return button.dataset.csCopyIdleLabel || copyButtonContent(false).label;
}

function escapeAttr(value: string): string {
    return value
        .replace(/&/g, '&amp;')
        .replace(/"/g, '&quot;')
        .replace(/</g, '&lt;');
}

function paintCopyButton(button: HTMLButtonElement, isCopied: boolean): void {
    const {label, state} = copyButtonContent(isCopied, idleLabelOf(button));
    button.classList.toggle('cs-copied', isCopied);
    button.dataset.csCopyState = state;
    button.title = isCopied ? 'Copied!' : 'Copy to clipboard';
    button.replaceChildren();
    const icon = document.createElement('span');
    icon.className = 'cs-copy-icon';
    icon.setAttribute('aria-hidden', 'true');
    icon.innerHTML = isCopied ? CHECK_ICON_SVG : COPY_ICON_SVG;
    const text = document.createElement('span');
    text.className = 'cs-copy-label';
    text.textContent = label;
    button.append(icon, text);
}

const copyResetTimers = new WeakMap<HTMLButtonElement, ReturnType<typeof setTimeout>>();

/** Green “Copied!” then restore the idle label after COPY_FEEDBACK_MS. */
export function showCopySuccess(button: HTMLButtonElement): void {
    paintCopyButton(button, true);
    const previous = copyResetTimers.get(button);
    if (previous !== undefined) {
        clearTimeout(previous);
    }
    copyResetTimers.set(button, setTimeout(() => {
        paintCopyButton(button, false);
        copyResetTimers.delete(button);
    }, COPY_FEEDBACK_MS));
}

/** Idle chrome used by docs EC and explorer MCP / Try it copy controls. */
export function copyButtonMarkup(attrs: {
    copyTarget?: string
    copyValue?: string
    id?: string
    label?: string
} = {}): string {
    const {label} = copyButtonContent(false, attrs.label);
    const extra = [
        attrs.id === undefined ? '' : ` id="${escapeAttr(attrs.id)}"`,
        attrs.copyTarget === undefined ? '' : ` data-copy-target="${escapeAttr(attrs.copyTarget)}"`,
        attrs.copyValue === undefined ? '' : ` data-copy="${escapeAttr(attrs.copyValue)}"`,
        attrs.label === undefined ? '' : ` data-cs-copy-idle-label="${escapeAttr(attrs.label)}"`,
    ].join('');
    return (
        `<button type="button" class="cs-copy-btn" title="Copy to clipboard" data-cs-copy-state="idle"${extra}>` +
        `<span class="cs-copy-icon" aria-hidden="true">${COPY_ICON_SVG}</span>` +
        `<span class="cs-copy-label">${escapeAttr(label)}</span>` +
        `</button>`
    );
}

