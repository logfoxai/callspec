import {test} from 'kizu';
import express from 'express';
import http from 'http';
import {predicates as p} from 'runtyp';
import {spec} from './defineSpec';
import {route} from './route';
import {mountSpec, type MountSpecOptions} from './mountSpec';

const api = spec({
    meta: {title: 'Scope API', version: '1.0.0'},
    routes: {
        ping: route({
            input: p.object({}),
            output: p.object({ok: p.boolean()}),
            meta: {summary: 'Ping', tags: ['health']},
            auth: 'none',
            mcp: true,
            handler: async (_input, _ctx) => ({ok: true}),
        }),
        purgeCache: route({
            input: p.object({key: p.string()}),
            output: p.object({ok: p.boolean()}),
            meta: {summary: 'Purge cache', tags: ['ops']},
            auth: 'none',
            scope: 'private',
            mcp: true,
            handler: async (_input, _ctx) => ({ok: true}),
        }),
    },
});

const warnings: Error[] = [];

process.on('warning', (warning) => warnings.push(warning));

async function flushWarnings(): Promise<Error[]> {

    await new Promise((resolve) => setImmediate(resolve));

    return warnings.splice(0);

}

async function fetchContracts(options: MountSpecOptions): Promise<{
    callspecRoutes: string
    openApiPaths: string
    mcpTools: string
}> {

    const app = express();
    const router = express.Router();

    mountSpec(router, api, {logging: false, ...options});
    app.use(router);

    const server = http.createServer(app);

    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));

    const addr = server.address();

    if (!addr || typeof addr === 'string') throw new Error('bad address');

    const origin = `http://127.0.0.1:${addr.port}`;

    try {

        const callspec = await (await fetch(`${origin}/callspec.json`)).json() as {routes: Record<string, unknown>};
        const openApi = await (await fetch(`${origin}/openapi.json`)).json() as {paths: Record<string, unknown>};
        const mcp = await (await fetch(`${origin}/mcp`, {
            method: 'POST',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify({jsonrpc: '2.0', id: 1, method: 'tools/list'}),
        })).json() as {result?: {tools?: Array<{name: string}>}};

        return {
            callspecRoutes: Object.keys(callspec.routes).sort().join(','),
            openApiPaths: Object.keys(openApi.paths).sort().join(','),
            mcpTools: (mcp.result?.tools ?? []).map((tool) => tool.name).sort().join(','),
        };

    } finally {

        await new Promise<void>((resolve) => server.close(() => resolve()));

    }

}

test('mountSpec: includePrivate is silent; deprecated visibility all still works and warns once', async (assert) => {

    const current = await fetchContracts({includePrivate: true});

    assert.equal(current.callspecRoutes, 'ping,purgeCache');
    assert.equal((await flushWarnings()).length, 0);

    const legacy = await fetchContracts({visibility: 'all'});

    assert.equal(legacy.callspecRoutes, 'ping,purgeCache');
    assert.equal(legacy.openApiPaths, '/ping,/purgeCache');
    assert.equal(legacy.mcpTools, 'ping,purgeCache');

    const emitted = await flushWarnings();

    assert.equal(emitted.length, 1);
    assert.equal(emitted[0]?.name, 'DeprecationWarning');
    assert.equal(emitted[0]?.message.includes('mountSpec()'), true);
    assert.equal(emitted[0]?.message.includes('includePrivate: true'), true);

});
