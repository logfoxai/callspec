import {test} from 'kizu';
import {predicates as p} from 'runtyp';
import {route} from './route';
import {emitCallspec} from './emitCallspec';
import {emitOpenApi} from './openapi';

const routes = {
    ping: route({
        input: p.object({}),
        output: p.object({ok: p.boolean()}),
        meta: {summary: 'Ping', tags: ['health']},
        auth: 'none',
        handler: async (_input, _ctx) => ({ok: true}),
    }),
    purgeCache: route({
        input: p.object({key: p.string()}),
        output: p.object({ok: p.boolean()}),
        meta: {summary: 'Purge cache', tags: ['ops']},
        auth: 'none',
        scope: 'private',
        handler: async (_input, _ctx) => ({ok: true}),
    }),
};

const warnings: Error[] = [];

process.on('warning', (warning) => warnings.push(warning));

async function warningsFrom(source: string): Promise<Error[]> {

    await new Promise((resolve) => setImmediate(resolve));

    return warnings.filter((warning) => warning.message.includes(`${source}()`));

}

test('emitCallspec: deprecated visibility all still includes private routes and warns once', async (assert) => {

    const first = emitCallspec(routes, {title: 'API', version: '1.0.0', visibility: 'all'});
    const second = emitCallspec(routes, {title: 'API', version: '1.0.0', visibility: 'all'});

    assert.equal(Object.keys(first.routes).sort().join(','), 'ping,purgeCache');
    assert.equal(Object.keys(second.routes).sort().join(','), 'ping,purgeCache');

    const emitted = await warningsFrom('emitCallspec');

    assert.equal(emitted.length, 1);
    assert.equal(emitted[0]?.name, 'DeprecationWarning');
    assert.equal(emitted[0]?.message.includes('includePrivate: true'), true);

});

test('emitOpenApi: deprecated visibility public stays public-only and says to remove it', async (assert) => {

    const doc = emitOpenApi(routes, {title: 'API', version: '1.0.0', visibility: 'public'});

    assert.equal(Object.keys(doc.paths as Record<string, unknown>).join(','), '/ping');

    const emitted = await warningsFrom('emitOpenApi');

    assert.equal(emitted.length, 1);
    assert.equal(emitted[0]?.name, 'DeprecationWarning');
    assert.equal(emitted[0]?.message.includes('Remove'), true);

});
