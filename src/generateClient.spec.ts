import fs from 'fs';
import os from 'os';
import path from 'path';
import {test} from 'kizu';
import express from 'express';
import http from 'http';
import {predicates as p} from 'runtyp';
import {CallspecClient, isCallspecOk} from './client';
import {CALLSPEC_DOCUMENT_VERSION, type CallspecDocument} from './callspecDocument';
import {route} from './route';
import {spec} from './defineSpec';
import {emitCallspec} from './emitCallspec';
import {mountSpec} from './mountSpec';
import {generateClientFile} from './generateClient/generateClient';
import {generateClientSource} from './generateClient/generateClientSource';
import {generateSchemasSection} from './generateClient/generateSchemasSection';
import {defineErrors} from './defineErrors';
import {
    sanitizeMethodName,
    schemaToTypes,
    typeNameForRoute,
} from './generateClient/schemaToTypeScript';

test('CallspecClient: dynamic headers and custom fetch', async (assert) => {

    let customFetchUsed = false;

    const customFetch = (async (): Promise<Response> => {

        customFetchUsed = true;

        return new Response(JSON.stringify({ok: true}), {
            status: 200,
            headers: {'Content-Type': 'application/json'},
        });

    }) as typeof fetch;

    const runtime = new CallspecClient({
        baseUrl: 'https://api.test/v1',
        headers: (): Record<string, string> => ({Authorization: 'Bearer dynamic'}),
        fetch: customFetch,
    });

    const result = await runtime.callResult<{ok: boolean}>('healthcheck', {});

    assert.equal(customFetchUsed, true);
    assert.equal(isCallspecOk(result), true);

});

test('schemaToTypes: generates nested object types', (assert) => {

    const result = schemaToTypes({
        type: 'object',
        properties: {
            teamId: {type: 'string'},
            query: {type: 'string'},
        },
        required: ['teamId'],
    }, 'SearchLogsInput');

    assert.equal(result.typeName, 'SearchLogsInput');
    assert.equal(result.types[0]?.definition.includes('"teamId": string'), true);
    assert.equal(result.types[0]?.definition.includes('"query"?: string'), true);

});

test('schemaToTypes: null schema is undefined', (assert) => {

    const result = schemaToTypes({type: 'null'}, 'PingOutput');

    assert.equal(result.types[0]?.definition, 'export type PingOutput = undefined;');

});

test('sanitizeMethodName: handles reserved words and invalid identifiers', (assert) => {

    assert.equal(sanitizeMethodName('searchLogs'), 'searchLogs');
    assert.equal(sanitizeMethodName('class'), 'class_');
    assert.equal(sanitizeMethodName('my-route'), 'my_route');
    assert.equal(sanitizeMethodName('123start'), '_123start');

});

test('typeNameForRoute: produces stable type names', (assert) => {

    assert.equal(typeNameForRoute('searchLogs', 'Input'), 'SearchLogsInput');
    assert.equal(typeNameForRoute('searchLogs', 'Output'), 'SearchLogsOutput');

});

test('generateClientFile: generates deterministic TypeScript from local file', async (assert) => {

    const routes = {
        searchLogs: route({
            input: p.object({teamId: p.string(), query: p.optional(p.string())}),
            output: p.object({results: p.array(p.object({id: p.string()}))}),
            meta: {summary: 'Search', description: 'Search logs', tags: ['logs']},
            auth: 'bearer',
            handler: async (_input, _ctx) => ({results: []}),
        }),
    };

    const doc = emitCallspec(routes, {title: 'Gen API', version: '1.0.0', basePath: '/v1'});
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'callspec-gen-'));
    const sourcePath = path.join(dir, 'callspec.json');
    const outputPath = path.join(dir, 'api.ts');

    fs.writeFileSync(sourcePath, JSON.stringify(doc));

    await generateClientFile(sourcePath, outputPath);

    const generated = fs.readFileSync(outputPath, 'utf8');

    assert.equal(generated.startsWith('/**'), true);
    assert.equal(generated.includes('export class ApiClient'), true);
    assert.equal(generated.includes('async searchLogs(input: SearchLogsInput): Promise<SearchLogsResult>'), true);
    assert.equal(generated.includes('CallspecRouteResult'), true);
    assert.equal(generated.includes("from 'callspec/client'"), true);
    assert.equal(generated.endsWith('\n'), true);

    await generateClientFile(sourcePath, outputPath);

    assert.equal(fs.readFileSync(outputPath, 'utf8'), generated);

    fs.rmSync(dir, {recursive: true, force: true});

});

test('generateClientSource: one file includes ApiClient, schemas preds, and export Infer types', (assert) => {

    const product = p.object({
        id: p.string(),
        name: p.string(),
    });

    const doc = emitCallspec(
        {
            getProductById: route({
                input: p.object({id: p.string()}),
                output: product,
                meta: {summary: 'Get', description: 'Get product', tags: ['products']},
                auth: 'none',
                handler: async (_input, _ctx) => ({id: '1', name: 'Widget'}),
            }),
        },
        {
            title: 'Unified API',
            version: '1.0.0',
            exports: {product},
        },
    );

    const generated = generateClientSource(doc);

    assert.equal(generated.includes('export class ApiClient'), true);
    assert.equal(generated.includes("from 'callspec/client'"), true);
    assert.equal(generated.includes("from 'runtyp'"), true);
    assert.equal(generated.includes('export const schemas = {'), true);
    assert.equal(generated.includes('product:'), true);
    assert.equal(generated.includes('getProductByIdInput:'), true);
    assert.equal(generated.includes('getProductByIdOutput:'), true);
    assert.equal(
        generated.includes('export type Product = Infer<typeof schemas.product>'),
        true,
    );
    assert.equal(generated.includes('export type GetProductByIdInput'), true);
    assert.equal(
        generated.includes('export type GetProductByIdInput = Infer<'),
        false,
        'route Input types stay from TS codegen, not Infer',
    );
    assert.equal(generated.includes('--validators'), false);

});

test('generateClientSource: string enum exports emit const object and derived type', (assert) => {

    const doc: CallspecDocument = {
        callspec: CALLSPEC_DOCUMENT_VERSION,
        info: {title: 'Enum API', version: '1.0.0'},
        routes: {},
        exports: {
            issueStatus: {
                type: 'string',
                enum: ['open', 'closed', 'ignored'],
            },
            logLevel: {
                type: 'number',
                minimum: 0,
                maximum: 7,
            },
            product: {
                type: 'object',
                properties: {
                    id: {type: 'string'},
                },
                required: ['id'],
            },
        },
    };

    const generated = generateClientSource(doc);

    assert.equal(
        generated.includes(`export const IssueStatus = {
    open: "open",
    closed: "closed",
    ignored: "ignored",
} as const;`),
        true,
    );
    assert.equal(
        generated.includes('issueStatus: p.union([p.literal("open"), p.literal("closed"), p.literal("ignored")], \'invalid\'),'),
        true,
        'string enum exports must use runtyp 2 p.union([...], message) syntax',
    );
    assert.equal(
        generated.includes('export type IssueStatus = (typeof IssueStatus)[keyof typeof IssueStatus];'),
        true,
    );
    assert.equal(
        generated.includes('export type IssueStatus = Infer<typeof schemas.issueStatus>'),
        false,
    );
    assert.equal(
        generated.includes('export const LogLevel ='),
        false,
        'numeric range exports do not get const objects',
    );
    assert.equal(
        generated.includes('export type Product = Infer<typeof schemas.product>'),
        true,
        'non-enum exports keep Infer types',
    );

});

test('generateSchemasSection: oneOf const unions do not emit const objects', (assert) => {

    const doc: CallspecDocument = {
        callspec: CALLSPEC_DOCUMENT_VERSION,
        info: {title: 'Union API', version: '1.0.0'},
        routes: {},
        exports: {
            issueStatus: {
                oneOf: [
                    {const: 'open'},
                    {const: 'closed'},
                    {const: 'ignored'},
                ],
            },
        },
    };

    const generated = generateSchemasSection(doc);

    assert.equal(generated.includes('export const IssueStatus ='), false);
    assert.equal(
        generated.includes('export type IssueStatus = Infer<typeof schemas.issueStatus>'),
        true,
    );

});

test('generateClientSource: array item type is not skipped when nested oneOf types share its prefix', (assert) => {

    const deliveryMethodConfig = p.union([
        p.object({userIds: p.optional(p.array(p.string()))}),
        p.object({url: p.string()}),
    ]);

    const generated = generateClientSource(
        emitCallspec({
            getNotificationRules: route({
                input: p.object({teamId: p.string()}),
                output: p.array(p.object({deliveryMethodConfig})),
                meta: {summary: 'Get rules', tags: ['rules']},
                auth: 'bearer',
                handler: async (_input, _ctx) => [],
            }),
        }, {title: 'API', version: '1.0.0'}),
    );

    assert.equal(
        generated.includes('export type GetNotificationRulesOutput = GetNotificationRulesOutputItem[]'),
        true,
    );
    assert.equal(
        /export type GetNotificationRulesOutputItem = \{/.test(generated),
        true,
        'nested oneOf branch types must not suppress the array item type',
    );

});

test('generateClientSource: empty input is optional and void output is undefined', (assert) => {

    const generated = generateClientSource(
        emitCallspec({
            whoami: route({
                output: p.object({userId: p.string()}),
                meta: {summary: 'Whoami', tags: ['auth']},
                auth: 'none',
                handler: async (_input, _ctx) => ({userId: 'u1'}),
            }),
            destroyUserSessions: route({
                meta: {summary: 'Destroy sessions', tags: ['auth']},
                auth: 'none',
                handler: async (_input, _ctx) => undefined,
            }),
        }, {title: 'API', version: '1.0.0'}),
    );

    assert.equal(
        generated.includes('async whoami(input?: WhoamiInput): Promise<WhoamiResult>'),
        true,
    );
    assert.equal(
        generated.includes('async destroyUserSessions(input?: DestroyUserSessionsInput): Promise<DestroyUserSessionsResult>'),
        true,
    );
    assert.equal(generated.includes('export type DestroyUserSessionsOutput = undefined;'), true);
    assert.equal(
        generated.includes('async whoami(input: WhoamiInput)'),
        false,
        'empty-input methods must not require input',
    );

});

test('generateClientSource: includePrivate emits methods for scope private routes', (assert) => {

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

    const publicClient = generateClientSource(
        emitCallspec(routes, {title: 'API', version: '1.0.0'}),
    );
    const allClient = generateClientSource(
        emitCallspec(routes, {title: 'API', version: '1.0.0', includePrivate: true}),
    );

    assert.equal(publicClient.includes('async purgeCache('), false);
    assert.equal(allClient.includes('async purgeCache('), true);
    assert.equal(allClient.includes('async ping('), true);

});

test('generateClientFile: generates from HTTP URL', async (assert) => {

    const routes = {
        ping: route({
            input: p.object({}),
            output: p.string(),
            meta: {summary: 'Ping', description: 'Ping', tags: ['health']},
            auth: 'none',
            handler: async (_input, _ctx) => 'pong',
        }),
    };

    const api = spec({
        meta: {title: 'HTTP Gen', version: '1.0.0'},
        routes,
    });

    const app = express();
    const router = express.Router();

    mountSpec(router, api);
    app.use('/v1', router);

    const server = http.createServer(app);

    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));

    const addr = server.address();

    if (!addr || typeof addr === 'string') throw new Error('bad address');

    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'callspec-gen-http-'));
    const outputPath = path.join(dir, 'api.ts');

    try {

        await generateClientFile(
            `http://127.0.0.1:${addr.port}/v1`,
            outputPath,
        );

        const generated = fs.readFileSync(outputPath, 'utf8');

        assert.equal(generated.includes('async ping(input?: PingInput)'), true);

    } finally {

        server.close();
        fs.rmSync(dir, {recursive: true, force: true});

    }

});

test('generateClientFile: rejects non-2xx HTTP responses', async (assert) => {

    const server = http.createServer((_req, res) => {

        res.statusCode = 404;
        res.end('missing');

    });

    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));

    const addr = server.address();

    if (!addr || typeof addr === 'string') throw new Error('bad address');

    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'callspec-gen-404-'));
    const outputPath = path.join(dir, 'api.ts');

    try {

        let thrown: unknown;

        try {

            await generateClientFile(
                `http://127.0.0.1:${addr.port}/v1`,
                outputPath,
            );

        } catch (err) {

            thrown = err;

        }

        assert.equal(thrown instanceof Error, true);

        if (thrown instanceof Error) {

            assert.equal(thrown.message.includes('404'), true);

        }

    } finally {

        server.close();
        fs.rmSync(dir, {recursive: true, force: true});

    }

});

test('generated client makes a real request to an in-process server', async (assert) => {

    const {execSync} = await import('node:child_process');
    const routes = {
        echo: route({
            input: p.object({message: p.string()}),
            output: p.object({echo: p.string()}),
            meta: {summary: 'Echo', description: 'Echo', tags: ['demo']},
            auth: 'none',
            handler: async (input: {message: string}, _ctx: unknown) => ({echo: input.message}),
        }),
    };

    const api = spec({
        meta: {title: 'Runtime Gen', version: '1.0.0'},
        routes,
    });

    const app = express();
    const router = express.Router();

    mountSpec(router, api);
    app.use('/v1', router);

    const server = http.createServer(app);

    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));

    const addr = server.address();

    if (!addr || typeof addr === 'string') throw new Error('bad address');

    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'callspec-runtime-'));
    const outputPath = path.join(dir, 'api.ts');

    try {

        await generateClientFile(
            `http://127.0.0.1:${addr.port}/v1`,
            outputPath,
        );

        fs.writeFileSync(path.join(dir, 'tsconfig.json'), JSON.stringify({
            compilerOptions: {
                module: 'Node16',
                target: 'ES2020',
                esModuleInterop: true,
                moduleResolution: 'Node16',
                strict: true,
                skipLibCheck: true,
            },
            include: ['api.ts'],
        }));

        fs.mkdirSync(path.join(dir, 'node_modules'), {recursive: true});
        fs.symlinkSync(process.cwd(), path.join(dir, 'node_modules', 'callspec'), 'dir');
        fs.symlinkSync(
            path.join(process.cwd(), 'node_modules', 'runtyp'),
            path.join(dir, 'node_modules', 'runtyp'),
            'dir',
        );

        execSync(`${process.execPath} ${path.join(process.cwd(), 'node_modules/typescript/bin/tsc')} -p tsconfig.json`, {
            cwd: dir,
            stdio: 'pipe',
        });

        const {createRequire} = await import('node:module');
        const requireGenerated = createRequire(path.join(dir, 'package.json'));
        fs.writeFileSync(path.join(dir, 'package.json'), JSON.stringify({type: 'commonjs'}));

        const generated = requireGenerated(path.join(dir, 'api.js')) as {
            ApiClient: new (config: {baseUrl: string}) => {
                echo(input: {message: string}): Promise<{ok: true; value: {echo: string}} | {ok: false; status: number; error: unknown}>
            }
        };

        const api = new generated.ApiClient({baseUrl: `http://127.0.0.1:${addr.port}/v1`});
        const result = await api.echo({message: 'hello'});

        assert.equal(result.ok, true);

        if (result.ok) {

            assert.equal(result.value.echo, 'hello');

        }

    } finally {

        server.close();
        fs.rmSync(dir, {recursive: true, force: true});

    }

});

test('generateClientSource: error response types omit data when wire schema has no data field', (assert) => {

    const err = defineErrors({
        USER_EXISTS: {data: p.object({email: p.string()})},
    });

    const doc = emitCallspec({
        getUser: route({
            input: p.object({email: p.string()}),
            output: p.object({email: p.string()}),
            errors: err,
            meta: {summary: 'Get user', description: 'Get user', tags: ['users']},
            auth: 'none',
            handler: async (input, _ctx) => ({email: input.email}),
        }),
    }, {title: 'Errors API', version: '1.0.0'});

    const generated = generateClientSource(doc);

    assert.equal(generated.includes('{ code: "NOT_FOUND"; data?: GetUserNotFoundData }'), true);
    assert.equal(generated.includes('data: GetUserUserExistsData'), true);
    assert.equal(generated.includes('GetUserError'), true);
    assert.equal(generated.includes('GetUserResult = CallspecRouteResult<GetUserOutput, GetUserError>'), true);
    assert.equal(generated.includes('allowedErrorCodes: ["FORBIDDEN","NOT_FOUND","SERVICE_UNAVAILABLE","TOO_MANY_REQUESTS","USER_EXISTS"]'), true);
    assert.equal(generated.includes('"USER_EXISTS": { data:'), true);
    assert.equal(generated.includes('"TOO_MANY_REQUESTS": { data:'), true);
    assert.equal(/"TOO_MANY_REQUESTS": \{ data: .*, dataRequired: false \}/.test(generated), true);

});

test('generateClientSource: escapes malicious route names in runtime.call', (assert) => {

    const doc = emitCallspec({
        "evil'); throw new Error('pwn": route({
            input: p.object({}),
            output: p.string(),
            meta: {summary: 'Evil', description: 'Evil', tags: ['x']},
            auth: 'none',
            handler: async (_input, _ctx) => 'ok',
        }),
    }, {title: 'Evil API', version: '1.0.0'});

    const generated = generateClientSource(doc);

    assert.equal(
        generated.includes("this.runtime.callResult<EvilThrowNewErrorPwnOutput, EvilThrowNewErrorPwnError>(\"evil'); throw new Error('pwn\", input, { allowedErrorCodes:"),
        true,
    );
    assert.equal(
        generated.includes('output: schemas.'),
        true,
    );

});
