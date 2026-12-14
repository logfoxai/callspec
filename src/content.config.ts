import {defineCollection} from 'astro:content';
import {docsSchema} from '@astrojs/starlight/schema';
import {githubFriendlyDocsLoader} from '@logfox/oss-docs/content';

export const collections = {
    docs: defineCollection({loader: githubFriendlyDocsLoader(), schema: docsSchema()}),
};
