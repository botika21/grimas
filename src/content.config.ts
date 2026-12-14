import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

/**
 * Knowledge base articles: src/content/blog/{ro|hu|en}/*.md
 * The same article in different languages shares a `translationKey` (used for hreflang + language switcher).
 */
const blog = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/blog' }),
  schema: z.object({
    title: z.string(),
    description: z.string(),
    date: z.coerce.date(),
    lang: z.enum(['ro', 'hu', 'en']),
    translationKey: z.string(),
    urlSlug: z.string(),
    category: z.enum(['hardness', 'ndt', 'coating']),
    cover: z.string().optional(), // path relative to src/assets
    readingMinutes: z.number().default(5),
    reviewRequired: z.boolean().default(true),
    relatedProducts: z.array(z.string()).default([]),
    relatedCategories: z.array(z.string()).default([]),
  }),
});

export const collections = { blog };
