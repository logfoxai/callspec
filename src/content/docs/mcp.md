# MCP Server

Expose selected RPC methods as **MCP tools** on your running server. Agents call the same handlers as HTTP &mdash; same auth, validation, and error codes. This is live API access, not a docs chatbot.

## Enable tools

```typescript
export const getProductById = route({
    // …
    auth: 'none', // or 'bearer'
    mcp: true,    // opt this method into tools/list
    handler: async (input, ctx) => { /* … */ },
});
```

The tool name defaults to the route key. Override it or pass MCP annotations with the object form &mdash; see [`route` § MCP](./api-reference/route.md#mcp).

When **any** route has `mcp` set, `mountSpec` serves MCP at **`{mount}/mcp`** (override with `mcpPath`). By default only `scope: 'public'` routes appear in `tools/list`. Private MCP tools are listed when this mount uses `visibility: 'all'`. HTTP still works either way.

## Connect a client

1. Run your API (`mountSpec` on e.g. `/v1`).
2. When the [Docs UI](./docs-ui.md) Home page is shown, use **MCP connect** for the URL and copy-paste snippets.
3. Or point the client at `http://127.0.0.1:3000/v1/mcp` yourself (Cursor, Claude Desktop, etc.).

Bearer tools: send the same `Authorization: Bearer …` header your RPC clients use. Customize the hint shown in the docs panel with `meta.authHint`. Text agents see on MCP `initialize` with `meta.mcpInstructions` (not shown as docs chrome).

```typescript
spec({
    meta: {
        title: 'Acme Catalog API',
        version: '1.0.0',
        authHint: 'Header: Authorization: Bearer <key>',
        mcpInstructions: 'Search catalog and check stock. Writes need a Bearer token.',
    },
    routes: {getProductById, updateStock},
});
```

## What agents get

| | |
|--|--|
| Tools | One MCP tool per `mcp: true` route that this mount’s `visibility` includes (`scope: 'public'`, or private when `visibility` is `'all'`) |
| Input / output | Same preds as the RPC method |
| Errors | Same codes as HTTP / the generated SDK (`NOT_FOUND`, domain errors, …) |
| Auth | Per-route `auth` &mdash; bearer tools reject missing/invalid tokens like private HTTP |

[`file()`](./file-uploads.md) routes cannot be MCP tools. `tools/call` is JSON arguments; upload routes reject JSON. Leave `mcp` unset. This is a limitation of Callspec’s MCP adapter, not of HTTP uploads.

## How it works

The MCP endpoint is a thin adapter over the same route table as your RPC methods. It speaks JSON-RPC 2.0 over plain HTTP: each request is one `POST` to `{mount}/mcp` with a JSON body, and each response is one JSON object. There are no sessions or streams, and nothing is kept between requests.

| Method | What Callspec does |
|--------|--------------------|
| `initialize` | Returns the server name and version from `meta`, protocol version `2024-11-05`, the `tools` capability, and `meta.mcpInstructions` |
| `notifications/initialized` | Acknowledges with `204` |
| `tools/list` | One entry per listed route: `name`, `title` (`meta.summary`), `description` (`meta.description`), `inputSchema` and `outputSchema` (JSON Schema from the route's preds), and `annotations` |
| `tools/call` | Runs the route with the same auth, input validation, and handler as `POST {mount}/{route}` |

Any other method gets a JSON-RPC error with HTTP `400`.

### How an agent uses it

1. The MCP client (Cursor, Claude Desktop, …) sends `initialize` and passes `mcpInstructions` to the model.
2. It sends `tools/list`. Tool names, summaries, descriptions, and input schemas go into the model's context; this is how the model decides which tool fits a task and what arguments to send.
3. When the model picks a tool, the client sends `tools/call` with `name` and `arguments`, plus any headers from its config (such as `Authorization`).
4. Callspec authenticates per the route's `auth`, validates `arguments` against the input pred, runs the handler, and returns the result.

Only `tools/call` checks auth. `initialize` and `tools/list` work without a token, so a client can discover bearer tools before it has one.

### Results and errors

| Outcome | `tools/call` response |
|---------|-----------------------|
| Success | `structuredContent` is the route output; `content` carries the same JSON as text for clients that only read text |
| Handler returns an error | `isError: true`; text is the body HTTP returns, e.g. `{"error":"NOT_FOUND"}` |
| Invalid arguments | `isError: true`; text is the field-level validation errors as JSON |
| Missing or invalid token on a bearer tool | `isError: true`; text says a Bearer token is required |
| Unexpected throw | JSON-RPC error `Internal error` with HTTP `500`; no error details are sent |

Expected failures come back as tool results with `isError: true`, not JSON-RPC errors. That is the MCP convention: the model reads the error and can fix its arguments or try another tool.

### Calling it directly

Because it is plain HTTP, `curl` works. Against the [Getting started](./getting-started.md) server:

```bash
curl -s http://127.0.0.1:3000/v1/mcp \
  -H 'Content-Type: application/json' \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"getProductById","arguments":{"id":"sku-1"}}}'
```

```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "result": {
    "content": [{"type": "text", "text": "{\n  \"id\": \"sku-1\",\n  \"name\": \"Widget\",\n  \"priceCents\": 999\n}"}],
    "structuredContent": {"id": "sku-1", "name": "Widget", "priceCents": 999}
  }
}
```

That runs the same handler as the RPC call, which returns `{"id":"sku-1","name":"Widget","priceCents":999}`:

```bash
curl -s http://127.0.0.1:3000/v1/getProductById \
  -H 'Content-Type: application/json' \
  -d '{"id":"sku-1"}'
```

For bearer tools, add `-H 'Authorization: Bearer <token>'` to either call.

RPC returns the output directly and uses HTTP status codes for errors. MCP wraps the same result in a JSON-RPC envelope that agent clients understand. For scripts and apps, use RPC or the [generated SDK](./sdk-generation.md). MCP is for agents: discovery through `tools/list`, instructions on `initialize`, and errors the model can read and act on.

## Observability

HTTP access logs (`logRequest` on the mount) still cover `POST /mcp` as one request line.

Separately, each MCP **`tools/call`** emits a structured **call** event (jsout `info` by default when `logging` is on):

| Field | Meaning |
|-------|---------|
| `surface` | `'mcp'` |
| `route` | Route key (or tool name when unknown) |
| `durationMs` | Handler wall time |
| `outcome` | `'ok'` or `'error'` |
| `code` | Builtin/domain code (or synthetic `TOOL_NOT_FOUND`, …) when `outcome` is `'error'` |

This is **not** the HTTP access log &mdash; it is one event per tool invocation so you can meter agents without parsing MCP JSON-RPC bodies.

```typescript
import {mountSpec, type CallEvent} from 'callspec';

mountSpec(router, api, {
    onCall: (event: CallEvent) => {
        // Forward to Logfox / your sink later
        console.log(event);
    },
});
```

Pass `onCall: () => {}` to keep HTTP access logs but silence call events. Pass `logging: false` to silence both (tests).

## Related

- [Docs UI](./docs-ui.md) &mdash; connect panel and try-it for humans
- [`route` § MCP](./api-reference/route.md#mcp) &mdash; `mcp: true` vs `{ name?, annotations? }`
- [`mountSpec` options](./api-reference/mount-spec.md) &mdash; `mcpPath`, `docs`, `onCall`
- [Builtin errors](./builtin-errors.md) &mdash; codes tools and clients share
