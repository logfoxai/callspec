---
name: callspec
description: >-
  Use when defining callspec routes, mountSpec, SDK codegen, Result-typed errors,
  MCP, or generated ApiClient code. Read before changing RPC APIs or error contracts.
disable-model-invocation: true
---

# Callspec

Docs: [README](https://raw.githubusercontent.com/logfoxai/callspec/main/README.md) (guide index under Contents).

## Rules

1. Handlers **return** `err.*` / domain handles for expected failures. Bare `throw` → `INTERNAL_ERROR`.
2. SDK/codegen reads **`callspec.json`** (`npx callspec …`), **not** OpenAPI.
3. Default `auth` is **`bearer`** — requires `authenticate` on `spec()`, or set `auth: 'none'`.
4. `scope: 'private'` is still mounted; does **not** skip auth. Use `includePrivate: true` on `mountSpec` to document those routes on that mount.
5. Never re-declare **builtin** codes on route `errors:`. Domain codes must be registered (`defineErrors`).
6. When `!result.ok`, branch on **`result.code`**, not HTTP status. **Handle the codes that matter for that screen; send the rest through a shared helper.** Don't show `UNKNOWN_ERROR.data` to users.
7. `mountSpec` handles JSON parsing and RPC error responses on the router you pass in. Don't add `express.json()` or Express error middleware there. On the app, use middleware around the mount (rate limits, health checks) and a final `errorHandler` as usual. For Callspec-shaped errors from your middleware, use `sendRouteFailureResponse` — [Outside Callspec](https://raw.githubusercontent.com/logfoxai/callspec/main/site/src/content/docs/outside-callspec.md).
8. After route/error changes: regenerate the client (`npx callspec …`).
9. Prefer generated **`ApiClient`** over raw `CallspecClient`.
10. Follow [Server layout](https://raw.githubusercontent.com/logfoxai/callspec/main/site/src/content/docs/server-layout.md) and keep `handler` inline on `route()` calls.

## Anti-patterns to avoid

- **Validating input inside the handler.** Put every input-only check in the route's Runtyp contract, including cross-field rules. When a standard predicate isn't enough, use `p.chain(...)` with the structural predicate first and a typed `p.custom(...)` check after it. Callspec returns `VALIDATION_ERROR` before the handler runs. Test the predicate and verify invalid requests cause no side effects.
- **Adding a generic `INVALID_INPUT` error.** Don't duplicate framework validation or call `err.VALIDATION_ERROR()`. If a check requires stored state or an external response, or expressing it as a predicate would be impractical, return a [handler builtin](https://raw.githubusercontent.com/logfoxai/callspec/main/site/src/content/docs/builtin-errors.md) when one fits.
- **Using `BUSY` or `UPSTREAM_ERROR` for unrelated failures.** Use `err.SERVICE_UNAVAILABLE()` for an unavailable dependency. Let unexpected exceptions reach Callspec so it returns `INTERNAL_ERROR` without exposing diagnostics. If the client needs to distinguish an operation already in progress, name that operation in the code, for example `EXPORT_ALREADY_RUNNING`.
- **Sharing a catch-all error registry.** For a distinct outcome that needs a custom code, define it with `defineErrors` at the top of the affected route file, pass that handle to `route({errors, ...})`, and return the specific failure from the handler. For example, use `ORDER_ALREADY_SHIPPED` for a cancellation conflict. Keep it out of a shared `errors.ts` and off unrelated routes.

## Schema style

- Leave a blank line after imports. Put each schema property on its own line, including nested objects and inline route inputs and outputs.
- Write primitive validators directly on the field. For example, use `p.number()` for a required number and `p.optional(p.number())` for an optional one. Avoid aliases such as `n`, `number`, or `optionalNumber` that force readers to look up the field's type or whether it can be omitted.
- Share validators that express a domain rule or a reusable object shape. Apply `p.optional(...)` where the field is declared so each use can choose whether to require it. Omission and explicit `null` are different cases.

```ts
import {predicates as p} from 'runtyp';

const quantity = p.number({
    range: {
        min: 1,
        max: 100,
    },
});

export const orderItem = p.object({
    productId: p.string(),
    quantity,
    giftMessage: p.optional(p.string()),
    discountPercent: p.optional(p.number()),
});

export const updateItem = p.object({
    quantity: p.optional(quantity),
});
```

## Consumer apps

The generated file is the SDK. Import `ApiClient`, route types, and `schemas` from it directly.

- Run codegen from `package.json` (`callspec … --output …`), not a custom wrapper script.
- A small helper that builds `new ApiClient({ baseUrl, headers })` from app config is fine.
- Map unhandled failures in a shared helper — [Client usage](https://raw.githubusercontent.com/logfoxai/callspec/main/site/src/content/docs/client-usage.md).

Avoid barrels that re-export generated types, wrapper classes around `ApiClient`, duplicate const objects for enums codegen already exports, and helpers that hide the `result.ok` check.

Migrating from another typed RPC client: point imports at the generated file and remove the old client — do not recreate its module layout on top of codegen.
