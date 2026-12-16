import {defineConfig, mergeConfig} from 'astro/config';
import ossDocs from '@logfox/oss-docs';
import {devServerNoisePlugin} from './src/integrations/devServerNoise.mjs';
import {watchChirpDemoPlugin} from './src/integrations/watchChirpDemo.mjs';

export default defineConfig(
    mergeConfig(
        ossDocs({
            name: 'callspec',
            site: 'https://callspec.logfox.ai',
            repo: 'logfoxai/callspec',
            description:
                'Spec-first TypeScript RPC. Define a route once and get an API server, MCP, SDK, docs, and OpenAPI spec from the same contract.',
            ogImageAlt: 'Callspec — API server, MCP, SDK, docs, and OpenAPI spec from one route',
            search: {
                lead: 'Search the guides, the API, and more.',
                suggestions: ['route', 'mountSpec', 'SDK', 'MCP', 'auth', 'errors'],
            },
            sidebar: [
                {
                    label: 'Introduction',
                    items: [
                        {label: 'Single-file server example', slug: 'single-file-server-example'},
                        {label: 'Getting started', slug: 'getting-started'},
                        {label: 'Server layout', slug: 'server-layout'},
                        {label: 'Unit testing', slug: 'unit-testing'},
                        {label: 'Try the demo locally', slug: 'try-the-demo-locally'},
                    ],
                },
                {
                    label: 'API reference',
                    items: [
                        {label: 'route', slug: 'api-reference/route'},
                        {label: 'spec', slug: 'api-reference/spec'},
                        {label: 'mountSpec', slug: 'api-reference/mount-spec'},
                        {label: 'Auth and scope', slug: 'api-reference/auth-and-scope'},
                        {
                            label: 'Surfaces & exports',
                            slug: 'api-reference/surfaces-and-exports',
                        },
                        {label: 'Builtin errors', slug: 'builtin-errors'},
                    ],
                },
                {
                    label: 'Working with Coding Agents',
                    items: [{label: 'Skill & prompts', slug: 'coding-agents'}],
                },
                {
                    label: 'Server',
                    items: [
                        {label: 'Authentication', slug: 'authentication'},
                        {label: 'Request context', slug: 'request-context'},
                        {label: 'Error handling', slug: 'error-handling'},
                        {label: 'Observability', slug: 'observability'},
                        {label: 'File uploads', slug: 'file-uploads'},
                        {label: 'Outside Callspec', slug: 'outside-callspec'},
                    ],
                },
                {
                    label: 'Client',
                    items: [
                        {label: 'SDK generation', slug: 'sdk-generation'},
                        {label: 'Client usage', slug: 'client-usage'},
                        {label: 'Shared validation', slug: 'shared-validation'},
                    ],
                },
                {
                    label: 'Docs UI',
                    items: [
                        {label: 'Overview', slug: 'docs-ui'},
                        {label: 'Branding', slug: 'docs-ui-branding'},
                        {label: 'Hosting (CloudFront / Pages)', slug: 'hosting-cloudfront-pages'},
                    ],
                },
                {
                    label: 'MCP Server',
                    items: [{label: 'Overview', slug: 'mcp'}],
                },
                {
                    label: 'OpenAPI',
                    items: [
                        {label: 'Overview', slug: 'openapi'},
                        {label: 'Multi-language SDKs', slug: 'multi-language-sdks'},
                    ],
                },
                {
                    label: 'Project',
                    items: [{label: 'Development', slug: 'development'}],
                },
            ],
        }),
        {
            // Old thin API reference landing → first real page.
            redirects: {
                '/api-reference': '/api-reference/route',
                '/api-reference/handlers': '/api-reference/route',
                '/api-reference/route-and-spec': '/api-reference/route',
            },
            vite: {
                plugins: [devServerNoisePlugin(), watchChirpDemoPlugin()],
                server: {
                    watch: {
                        // Baked explorer lives in publicDir; ignore it so writes do not loop.
                        ignored: ['**/docs-site/**', '**/assets/demo/**', '**/coverage/**'],
                    },
                },
            },
        },
    ),
);
