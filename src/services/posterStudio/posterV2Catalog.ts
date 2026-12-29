import type { PosterTemplate } from '../../types/posterStudio.ts';
import { POSTER_V2_DATA_A } from './posterV2DataA.ts';
import { POSTER_V2_DATA_B } from './posterV2DataB.ts';
export { POSTER_V2_CATEGORIES } from './posterV2Engine.ts';

export const POSTER_V2_TEMPLATES: PosterTemplate[] = [
  ...POSTER_V2_DATA_A,
  ...POSTER_V2_DATA_B,
];

export function getPosterV2TemplateById(id: string): PosterTemplate | undefined {
  return POSTER_V2_TEMPLATES.find((t) => t.id === id);
}
