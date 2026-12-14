import type { I18n } from './routes';

export const BLOG_CATEGORIES: Record<'hardness' | 'ndt' | 'coating', I18n> = {
  hardness: { ro: 'Durimetrie', hu: 'Keménységmérés', en: 'Hardness testing' },
  ndt: { ro: 'Control nedistructiv', hu: 'Roncsolásmentes vizsgálat', en: 'Non-destructive testing' },
  coating: { ro: 'Grosime de strat', hu: 'Rétegvastagság-mérés', en: 'Coating thickness' },
};
