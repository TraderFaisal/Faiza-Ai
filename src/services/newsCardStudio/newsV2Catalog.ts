import type { NewsCardTemplateRecord } from '../../types/newsCardStudio.ts';
import { NEWS_V2_DATA_A } from './newsV2DataA.ts';
import { NEWS_V2_DATA_B } from './newsV2DataB.ts';
export {
  NEWS_V2_CATEGORIES,
  DEFAULT_NEWS_BRAND_PROFILE,
  NEWS_BRAND_STORAGE_KEY,
  loadNewsBrandProfile,
  saveNewsBrandProfile,
  applyBrandProfileToDocument,
} from './newsV2Engine.ts';

export const NEWS_V2_TEMPLATES: NewsCardTemplateRecord[] = [
  ...NEWS_V2_DATA_A,
  ...NEWS_V2_DATA_B,
];

export function getNewsV2TemplateById(id: string): NewsCardTemplateRecord | undefined {
  return NEWS_V2_TEMPLATES.find((t) => t.id === id);
}
