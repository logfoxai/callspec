import type {RouteAuth, RoutesMap} from './types';

/** @deprecated Use `includePrivate: boolean` instead. */
export type ExportVisibility = 'public' | 'all';

export type IncludePrivateOptions = {
    /** Default `false` — omit `scope: 'private'` routes. `true` includes them. */
    includePrivate?: boolean
    /**
     * @deprecated Use `includePrivate: true` instead of `visibility: 'all'`;
     * remove `visibility: 'public'` (public-only is the default).
     */
    visibility?: ExportVisibility
};

const warnedVisibility = new Set<string>();

function warnDeprecatedVisibility(source: string, visibility: ExportVisibility): void {

    const key = `${source}:${visibility}`;

    if (warnedVisibility.has(key)) return;

    warnedVisibility.add(key);

    const fix = visibility === 'all'
        ? 'Use `includePrivate: true` instead.'
        : 'Remove it; public-only is the default.';

    process.emitWarning(
        `callspec: \`visibility: '${visibility}'\` on ${source}() is deprecated. ${fix}`,
        {type: 'DeprecationWarning', code: 'CALLSPEC_DEP_VISIBILITY'},
    );

}

/** Resolves `includePrivate`, falling back to deprecated `visibility` with a warning. */
export function resolveIncludePrivate(options: IncludePrivateOptions, source: string): boolean {

    if (options.visibility !== undefined) {

        warnDeprecatedVisibility(source, options.visibility);

    }

    return options.includePrivate ?? options.visibility === 'all';

}

export function hasBearerRoutes(routes: Record<string, {auth: RouteAuth}>): boolean {

    return Object.values(routes).some((route) => route.auth === 'bearer');

}

/** Routes included in callspec.json, OpenAPI, docs UI, MCP tools/list, and client codegen. */
export function exportedRoutes<Ctx>(
    routes: RoutesMap<Ctx>,
    includePrivate = false,
): RoutesMap<Ctx> {

    const out: RoutesMap<Ctx> = {};

    for (const [name, route] of Object.entries(routes)) {

        if (includePrivate || route.scope === 'public') {

            out[name] = route;

        }

    }

    return out;

}
