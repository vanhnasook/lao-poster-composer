import type { PosterTemplate } from '../domain/poster';
import { PRICE_TEMPLATES } from './templates/price';
import { PROMO_TEMPLATES } from './templates/promo';
import { HIRING_TEMPLATES } from './templates/hiring';

export const POSTER_TEMPLATES: PosterTemplate[] = [
  ...PRICE_TEMPLATES,
  ...PROMO_TEMPLATES,
  ...HIRING_TEMPLATES,
];
