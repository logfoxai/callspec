# Observability

`mountSpec` logs out of the box. Every router it mounts writes structured JSON lines through [jsout](https://github.com/mhweiner/jsout), ready for CloudWatch, Datadog, Logfox, or any log pipeline. `info` lines go to stdout; `warn` and `error` lines, including unhandled errors, go to stderr. Collect both.

| Log | When | `message` |
|-----|------|-----------|
| [Request log](#request-log) | Every HTTP request on the router: RPC calls, `/mcp`, `/docs`, `callspec.json` | `req` |
| [Unhandled errors](#unhandled-errors) | An RPC handler throws something that isn't a `RouteFailure` | The error message |
| [Call events](#call-events) | Every MCP `tools/call` | `call` |

All three are on by default (`logging: true`). Here is what one RPC success, one RPC handler throw, and one failed MCP tool call look like:

```json
{"timestamp":"2026-12-16T00:49:56.283Z","level":"INFO","message":"req","data":{"method":"POST","url":"/getProductById","hostname":"127.0.0.1","ip":"::ffff:127.0.0.1","statusCode":200,"statusMessage":"OK","durationMs":16.07}}
{"timestamp":"2026-12-16T00:49:56.297Z","level":"ERROR","message":"db down","error":{"name":"Error","message":"db down","stack":["Object.handler (src/routes/boom.ts:11:16)","…"]},"data":{"url":"/boom","method":"POST"}}
{"timestamp":"2026-12-16T00:49:56.297Z","level":"INFO","message":"req","data":{"method":"POST","url":"/boom","hostname":"127.0.0.1","ip":"::ffff:127.0.0.1","statusCode":500,"statusMessage":"Internal Server Error","durationMs":1.36}}
{"timestamp":"2026-12-16T00:49:56.308Z","level":"INFO","message":"call","data":{"surface":"mcp","route":"getProductById","durationMs":0,"outcome":"error","code":"NOT_FOUND"}}
{"timestamp":"2026-12-16T00:49:56.309Z","level":"INFO","message":"req","data":{"method":"POST","url":"/mcp","hostname":"127.0.0.1","ip":"::ffff:127.0.0.1","statusCode":200,"statusMessage":"OK","durationMs":1.33}}
```

## Level and format

[jsout](https://github.com/mhweiner/jsout) reads two environment variables:

| Variable | Values | Default |
|----------|--------|---------|
| `LOG` | `debug`, `info`, `notice`, `warn`, `error`, `critical` | `info` |
| `LOG_FORMAT` | `json`, `cli` | `json` |

Keep the defaults in production. For readable, colorized output locally:

```bash
LOG=debug LOG_FORMAT=cli npm start
```

## Request log

One line per HTTP request, written by [jsout-express](https://github.com/mhweiner/jsout-express) when the response finishes: method, URL, status, and `durationMs`. The URL is relative to the router, so an RPC call to `/v1/getProductById` logs as `/getProductById`. That gives you per-route latency and status codes for RPC without extra setup.

An MCP request logs as one `POST /mcp` line no matter which tool it ran. Use [call events](#call-events) for per-tool data.

To log requests on your other routers the same way, mount the exported middleware first:

```typescript
import {logRequest} from 'callspec';

adminRouter.use(logRequest);
```

## Unhandled errors

When an RPC handler throws something unexpected, `mountSpec` logs it at `ERROR` with the stack plus the request's `url` and `method`, then responds `500` with `INTERNAL_ERROR`. Clients never see the error details.

- **`logUnhandledError(err, req)`** replaces that log line with your own logger.
- **`handleUnhandledError(err, req)`** maps throws you recognize (a DB timeout, say) to a failure code. A mapped throw becomes a normal failure response and is not logged as an unhandled error.

Details and examples: [Error handling: Unexpected throws](./error-handling.md#unexpected-throws).

## Call events

Each MCP `tools/call` emits one call event, so you can meter agent usage by tool without parsing JSON-RPC bodies:

| Field | Meaning |
|-------|---------|
| `surface` | `'mcp'` |
| `route` | Route key; the requested tool name when no tool matches; `(missing)` when the request has no tool name |
| `durationMs` | Wall time from request to result, rounded to whole milliseconds |
| `outcome` | `'ok'` or `'error'` |
| `code` | Builtin or domain code when `outcome` is `'error'`, or `TOOL_NOT_FOUND` / `TOOL_NAME_MISSING` / `TOOL_NOT_EXPOSED` |

By default each event is a [jsout](https://github.com/mhweiner/jsout) `info` line with `message: "call"`. Pass `onCall` to send events somewhere else:

```typescript
import {mountSpec, type CallEvent} from 'callspec';

mountSpec(router, api, {
    onCall: (event: CallEvent) => {
        metrics.increment('mcp.calls', {tool: event.route, outcome: event.outcome});
        metrics.timing('mcp.duration', event.durationMs, {tool: event.route});
    },
});
```

If your `onCall` throws, Callspec logs `onCall sink failed` and still sends the tool result. A broken metrics sink never breaks a call.

## Turning logs off

| Option | Request log | Unhandled errors | Call events |
|--------|-------------|------------------|-------------|
| `logging: false` | Off | Off, unless you pass `logUnhandledError` | Off, unless you pass `onCall` |
| `onCall: () => {}` | On | On | Off |

`logging: false` is the usual setting in tests.

## Related

- [`mountSpec` options](./api-reference/mount-spec.md): `logging`, `onCall`, `logUnhandledError`, `handleUnhandledError`
- [Error handling](./error-handling.md): what clients receive for each failure
- [MCP Server](./mcp.md): how tool calls run
