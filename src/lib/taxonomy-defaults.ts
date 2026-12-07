import type { Taxonomy } from './types'

/** KEEP IN SYNC with backend/src/services/taxonomy.ts (DEFAULT_TAXONOMY). Used until the API answers, and in demo mode. */
export const DEFAULT_TAXONOMY: Taxonomy = {
  sections: [
    { slug: 'tops', label: 'Tops', blurb: 'Heavyweight tees, armless tees and hoodies in dense cotton that holds its shape.', sizes: ['XS', 'S', 'M', 'L', 'XL', 'XXL'] },
    { slug: 'bottoms', label: 'Bottoms', blurb: 'Cargos, joggers, straight pants and jorts, cut relaxed for Lagos heat.', sizes: ['28', '30', '32', '34', '36', '38'] },
  ],
  types: [
    { slug: 'tee', label: 'Tees', section: 'tops', shape: 'tee' },
    { slug: 'armless', label: 'Armless', section: 'tops', shape: 'armless' },
    { slug: 'hoodie', label: 'Hoodies', section: 'tops', shape: 'hoodie' },
    { slug: 'cargo', label: 'Cargos', section: 'bottoms', shape: 'cargo' },
    { slug: 'jogger', label: 'Joggers', section: 'bottoms', shape: 'jogger' },
    { slug: 'pants', label: 'Pants', section: 'bottoms', shape: 'pants' },
    { slug: 'jorts', label: 'Jorts', section: 'bottoms', shape: 'jorts' },
  ],
}
