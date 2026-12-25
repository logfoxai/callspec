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

## Contract anti-patterns

- **Hiding field requirements behind aliases.** With `const number = p.optional(p.number())`, a field declared as `price: number` looks required even though it can be omitted. Even `optionalNumber` adds indirection without a domain rule. Write `price: p.optional(p.number())` directly. Share meaningful constraints such as `quantity` and apply `p.optional(quantity)` only where omission is allowed.
- **Validating request input inside handlers.** If you can check a rule from the request alone, enforce it in the Runtyp contract. For example, the contract can check that `minPrice <= maxPrice`. The handler or domain layer checks whether a requested record exists in the database. For custom checks, use `p.chain(...)` with a structural predicate followed by a typed `p.custom(...)`. Test that invalid requests never reach the handler.
- **Duplicating framework errors.** Callspec emits `VALIDATION_ERROR` for failed input predicates. Don't declare `INVALID_INPUT` or call `err.VALIDATION_ERROR()`. Use [handler builtins](https://raw.githubusercontent.com/logfoxai/callspec/main/site/src/content/docs/builtin-errors.md) where they fit, such as `err.SERVICE_UNAVAILABLE()` for an unavailable dependency. Let Callspec turn unexpected exceptions into `INTERNAL_ERROR`.
- **Sharing catch-all errors across routes.** Codes like `BUSY` and `UPSTREAM_ERROR` hide what happened and how the caller can respond. If a check needs stored state or an external response, or a predicate would be impractical, use a builtin first. When the client needs to distinguish a specific outcome, define it with `defineErrors` at the top of that route file, pass the handle to `route({errors, ...})`, and return the failure from the handler. For example, keep `EXPORT_ALREADY_RUNNING` on the export route and out of a shared `errors.ts`.

## Consumer apps

The generated file is the SDK. Import `ApiClient`, route types, and `schemas` from it directly.

- Run codegen from `package.json` (`callspec … --output …`), not a custom wrapper script.
- A small helper that builds `new ApiClient({ baseUrl, headers })` from app config is fine.
- Map unhandled failures in a shared helper — [Client usage](https://raw.githubusercontent.com/logfoxai/callspec/main/site/src/content/docs/client-usage.md).

Avoid barrels that re-export generated types, wrapper classes around `ApiClient`, duplicate const objects for enums codegen already exports, and helpers that hide the `result.ok` check.

Migrating from another typed RPC client: point imports at the generated file and remove the old client — do not recreate its module layout on top of codegen.