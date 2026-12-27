import {
  DEFAULT_FILTER_STATE,
  hasActiveFilters,
  type CategoryMeta,
  type ProviderFilterState,
  type SortOption,
} from '../data/sahaayfixData';
import { t, translateCategoryTitle } from '../lib/i18n';

interface FilterBarProps {
  language: string;
  filters: ProviderFilterState;
  onChange: (next: ProviderFilterState) => void;
  priceOptions: Array<{ value: string; label: string; max: number }>;
  searchPlaceholder: string;
  resultCount: number;
  categoryOptions?: CategoryMeta[];
  selectedCategorySlug?: string;
  onSelectCategory?: (slug: string) => void;
  allCategoriesLabel?: string;
}

export function FilterBar({
  language,
  filters,
  onChange,
  priceOptions,
  searchPlaceholder,
  resultCount,
  categoryOptions,
  selectedCategorySlug,
  onSelectCategory,
  allCategoriesLabel,
}: FilterBarProps) {
  const dirty = hasActiveFilters(filters);

  return (
    <div className="filter-bar-wrap">
      <div className="listing-tools">
        <input
          type="search"
          placeholder={searchPlaceholder}
          aria-label={searchPlaceholder}
          value={filters.query}
          onChange={(e) => onChange({ ...filters, query: e.target.value })}
        />

        {categoryOptions && onSelectCategory && (
          <select
            aria-label={allCategoriesLabel || t(language, 'all30Categories')}
            value={selectedCategorySlug || 'all'}
            onChange={(e) => onSelectCategory(e.target.value)}
          >
            <option value="all">{allCategoriesLabel || t(language, 'all30Categories')}</option>
            {categoryOptions.map((cat) => (
              <option key={cat.slug} value={cat.slug}>
                {cat.icon} {translateCategoryTitle(language, cat.slug, cat.title)}
              </option>
            ))}
          </select>
        )}

        <select
          aria-label={t(language, 'anyDistance')}
          value={filters.maxDistance}
          onChange={(e) => onChange({ ...filters, maxDistance: e.target.value })}
        >
          <option value="all">{t(language, 'anyDistance')}</option>
          <option value="2">{t(language, 'within2km')}</option>
          <option value="5">{t(language, 'within5km')}</option>
          <option value="10">{t(language, 'within10km')}</option>
        </select>

        <select
          aria-label={t(language, 'anyPrice')}
          value={filters.maxPrice}
          onChange={(e) => onChange({ ...filters, maxPrice: e.target.value })}
        >
          {priceOptions.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.value === 'all'
                ? t(language, 'anyPrice')
                : t(language, 'upToPrice', { price: opt.max.toLocaleString('en-IN') })}
            </option>
          ))}
        </select>

        <select
          aria-label={t(language, 'anyRating')}
          value={filters.minRating}
          onChange={(e) => onChange({ ...filters, minRating: e.target.value })}
        >
          <option value="all">{t(language, 'anyRating')}</option>
          <option value="4.5">{t(language, 'ratingPlus', { rating: '4.5' })}</option>
          <option value="4.0">{t(language, 'ratingPlus', { rating: '4.0' })}</option>
          <option value="3.5">{t(language, 'ratingPlus', { rating: '3.5' })}</option>
        </select>

        <select
          aria-label={t(language, 'allAvailability')}
          value={filters.availability}
          onChange={(e) =>
            onChange({
              ...filters,
              availability: e.target.value as 'all' | 'available',
            })
          }
        >
          <option value="all">{t(language, 'allAvailability')}</option>
          <option value="available">{t(language, 'availableNow')}</option>
        </select>

        <select
          aria-label={t(language, 'sortNearest')}
          value={filters.sort}
          onChange={(e) => onChange({ ...filters, sort: e.target.value as SortOption })}
        >
          <option value="distance">{t(language, 'sortNearest')}</option>
          <option value="recommended">{t(language, 'sortRecommended')}</option>
          <option value="price-asc">{t(language, 'sortLowestPrice')}</option>
          <option value="rating">{t(language, 'sortTopRated')}</option>
        </select>
      </div>

      <div className="filter-summary">
        <span>
          {t(language, resultCount === 1 ? 'showingCountOne' : 'showingCountMany', {
            count: resultCount,
          })}
        </span>
        {dirty && (
          <button
            type="button"
            className="filter-reset-btn"
            onClick={() => onChange({ ...DEFAULT_FILTER_STATE })}
          >
            {t(language, 'clearFilters')}
          </button>
        )}
      </div>
    </div>
  );
}

