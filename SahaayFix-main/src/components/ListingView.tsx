import {
  CATEGORIES_BY_VERTICAL,
  GLOBAL_PRICE_OPTIONS,
  VERTICAL_META,
  filterAndSortProviders,
  type CategoryMeta,
  type PageId,
  type ProviderFilterState,
  type ProviderProfileData,
  type VerticalId,
} from '../data/sahaayfixData';
import { t, translateCategoryTitle, translateVerticalLabel } from '../lib/i18n';
import { FilterBar } from './FilterBar';

export function ProviderCard({
  language,
  provider,
  onOpenProfile,
  onBook,
}: {
  language: string;
  provider: ProviderProfileData;
  onOpenProfile: (id: string) => void;
  onBook: (provider: ProviderProfileData) => void;
}) {
  const isRegistered = Boolean(provider.phone);
  return (
    <article className="provider listing-provider-card">
      <div className="provider-top">
        <img
          src={provider.photo}
          alt={provider.name}
          className="listing-provider-avatar"
          referrerPolicy="no-referrer"
        />
        <div className="listing-provider-heading">
          <h4>{provider.name}</h4>
          <small>
            {translateCategoryTitle(language, provider.categorySlug, provider.category)} ·{' '}
            {provider.experience}
          </small>
        </div>
      </div>

      <div className="provider-meta listing-provider-meta">
        <span className="star">
          ★ {provider.rating.toFixed(1)} <small>({provider.reviews})</small>
        </span>
        <span className={`source-chip${isRegistered ? ' is-live' : ''}`}>
          {isRegistered ? t(language, 'registeredBadge') : t(language, 'sampleBadge')}
        </span>
        <span>📍 {provider.distance}</span>
      </div>

      <div className="listing-provider-row">
        <span className="listing-price">{provider.priceLabel}</span>
        <span className={`avail-badge${provider.available ? ' is-open' : ' is-busy'}`}>
          <i className="avail-dot" />
          {provider.available ? t(language, 'availableNow') : t(language, 'currentlyBusy')}
        </span>
      </div>

      <div className="listing-card-actions">
        <button
          type="button"
          className="btn btn-outline"
          onClick={() => onOpenProfile(provider.id)}
        >
          {t(language, 'viewProfile')}
        </button>
        <button
          type="button"
          className="btn btn-primary"
          onClick={() => onBook(provider)}
        >
          {t(language, 'book')}
        </button>
      </div>
    </article>
  );
}

function getBannerStyle(vertical: VerticalId) {
  if (vertical === 'agriculture') {
    return {
      container: { background: '#056608', color: '#fff', border: '0' },
      eyebrow: { color: '#c9f1c8' },
      desc: { color: '#e0f1df' },
    };
  }
  if (vertical === 'construction') {
    return {
      container: { background: '#ffff00', color: '#252500', border: '1px solid #e9e900' },
      eyebrow: { color: '#6d6d00' },
      desc: { color: '#555500' },
    };
  }
  if (vertical === 'vehicles') {
    return {
      container: { background: '#eeeaff', color: '#142033', border: '1px solid #e2dafd' },
      eyebrow: { color: '#5b43bd' },
      desc: { color: '#5e557e' },
    };
  }
  return {
    container: undefined,
    eyebrow: undefined,
    desc: undefined,
  };
}

interface CategoryListingPageProps {
  language: string;
  active: boolean;
  category: CategoryMeta;
  siblingCategories?: CategoryMeta[];
  locationLabel: string;
  providers: ProviderProfileData[];
  filters: ProviderFilterState;
  catalogLoading?: boolean;
  catalogError?: string | null;
  onRetryCatalog?: () => void;
  onFiltersChange: (next: ProviderFilterState) => void;
  onSelectCategory: (slug: string) => void;
  onNavigateVertical: (page: PageId) => void;
  onOpenProfile: (id: string) => void;
  onBook: (provider: ProviderProfileData) => void;
  onResetFilters: () => void;
}

export function CategoryListingPage({
  language,
  active,
  category,
  siblingCategories: siblingCategoriesProp,
  locationLabel,
  providers,
  filters,
  catalogLoading,
  catalogError,
  onRetryCatalog,
  onFiltersChange,
  onSelectCategory,
  onNavigateVertical,
  onOpenProfile,
  onBook,
  onResetFilters,
}: CategoryListingPageProps) {
  const verticalMeta = VERTICAL_META[category.vertical];
  const siblingCategories = siblingCategoriesProp || CATEGORIES_BY_VERTICAL[category.vertical];
  const banner = getBannerStyle(category.vertical);
  const filtered = filterAndSortProviders(providers, filters);
  const catTitle = translateCategoryTitle(language, category.slug, category.title);
  const verticalLabel = translateVerticalLabel(language, category.vertical, category.verticalLabel);

  return (
    <section id="category" className={`page${active ? ' active' : ''}`}>
      <div className="page-title" style={banner.container}>
        <div className="breadcrumb-row">
          <button
            type="button"
            className="breadcrumb-link"
            style={banner.eyebrow}
            onClick={() => onNavigateVertical(category.verticalPage)}
          >
            {verticalLabel}
          </button>
          <span style={banner.eyebrow}>/</span>
          <span className="eyebrow" style={banner.eyebrow}>
            {catTitle}
          </span>
        </div>
        <h1>{t(language, 'nearLocation', { title: catTitle, loc: locationLabel })}</h1>
        <p style={banner.desc}>
          {category.subtitle} · {t(language, 'sampleDisclaimer')}
        </p>
      </div>

      {catalogLoading && (
        <div className="status-banner is-loading" role="status">
          <span>⏳ {t(language, 'loadingProviders')}</span>
        </div>
      )}
      {catalogError && (
        <div className="status-banner is-error" role="alert">
          <span>⚠️ {t(language, 'errorLoadProviders')}</span>
          {onRetryCatalog && (
            <button type="button" className="btn btn-outline" onClick={onRetryCatalog}>
              {t(language, 'retry')}
            </button>
          )}
        </div>
      )}

      <FilterBar
        language={language}
        filters={filters}
        onChange={onFiltersChange}
        priceOptions={verticalMeta.priceOptions}
        searchPlaceholder={t(language, 'searchPlaceholder')}
        resultCount={filtered.length}
        categoryOptions={siblingCategories}
        selectedCategorySlug={category.slug}
        onSelectCategory={(slug) => {
          if (slug === 'all') {
            onNavigateVertical(category.verticalPage);
          } else {
            onSelectCategory(slug);
          }
        }}
        allCategoriesLabel={verticalLabel}
      />

      {filtered.length > 0 ? (
        <div className="listing-provider-grid">
          {filtered.map((prov) => (
            <ProviderCard
              key={prov.id}
              language={language}
              provider={prov}
              onOpenProfile={onOpenProfile}
              onBook={onBook}
            />
          ))}
        </div>
      ) : (
        <div className="empty-filter-card">
          <div style={{ fontSize: 40 }}>🔎</div>
          <h3>{t(language, 'noMatches')}</h3>
          <p>{t(language, 'adjustFiltersHint')}</p>
          <button type="button" className="btn btn-primary" onClick={onResetFilters}>
            {t(language, 'resetFilters')}
          </button>
        </div>
      )}

      <div className="section">
        <div className="section-head">
          <div>
            <h2>{t(language, 'moreInVertical', { vertical: verticalLabel })}</h2>
            <p>{t(language, 'browseOtherCategories')}</p>
          </div>
        </div>
        <div className="category-grid">
          {siblingCategories
            .filter((c) => c.slug !== category.slug)
            .map((cat) => (
              <button
                key={cat.slug}
                type="button"
                className="category"
                onClick={() => onSelectCategory(cat.slug)}
              >
                <span className="cat-icon">
                  <img
                    src={cat.photo}
                    alt={translateCategoryTitle(language, cat.slug, cat.title)}
                    referrerPolicy="no-referrer"
                  />
                </span>
                <span>
                  <strong>{translateCategoryTitle(language, cat.slug, cat.title)}</strong>
                  <small>{cat.subtitle}</small>
                </span>
              </button>
            ))}
        </div>
      </div>
    </section>
  );
}

interface SearchResultsPageProps {
  language: string;
  active: boolean;
  locationLabel: string;
  allCategories: CategoryMeta[];
  allProviders: ProviderProfileData[];
  filters: ProviderFilterState;
  catalogLoading?: boolean;
  catalogError?: string | null;
  onRetryCatalog?: () => void;
  onFiltersChange: (next: ProviderFilterState) => void;
  onSelectCategory: (slug: string) => void;
  onOpenProfile: (id: string) => void;
  onBook: (provider: ProviderProfileData) => void;
  onResetFilters: () => void;
}

export function SearchResultsPage({
  language,
  active,
  locationLabel,
  allCategories,
  allProviders,
  filters,
  catalogLoading,
  catalogError,
  onRetryCatalog,
  onFiltersChange,
  onSelectCategory,
  onOpenProfile,
  onBook,
  onResetFilters,
}: SearchResultsPageProps) {
  const q = filters.query.trim().toLowerCase();
  const matchedCategories = q
    ? allCategories.filter((c) =>
        `${c.title} ${translateCategoryTitle(language, c.slug, c.title)} ${c.shortTitle} ${c.subtitle} ${c.verticalLabel} ${c.keywords.join(' ')}`
          .toLowerCase()
          .includes(q)
      )
    : [];

  const filteredProviders = filterAndSortProviders(allProviders, filters);

  return (
    <section id="search" className={`page${active ? ' active' : ''}`}>
      <div className="page-title">
        <div className="eyebrow">{t(language, 'searchMarketplace', { loc: locationLabel })}</div>
        <h1>
          {q
            ? t(language, 'resultsFor', { query: filters.query.trim() })
            : t(language, 'browseAllServices')}
        </h1>
        <p>{t(language, 'searchSubtitle')}</p>
      </div>

      {catalogLoading && (
        <div className="status-banner is-loading" role="status">
          <span>⏳ {t(language, 'loadingProviders')}</span>
        </div>
      )}
      {catalogError && (
        <div className="status-banner is-error" role="alert">
          <span>⚠️ {t(language, 'errorLoadProviders')}</span>
          {onRetryCatalog && (
            <button type="button" className="btn btn-outline" onClick={onRetryCatalog}>
              {t(language, 'retry')}
            </button>
          )}
        </div>
      )}

      <FilterBar
        language={language}
        filters={filters}
        onChange={onFiltersChange}
        priceOptions={GLOBAL_PRICE_OPTIONS}
        searchPlaceholder={t(language, 'searchPlaceholder')}
        resultCount={filteredProviders.length}
        categoryOptions={allCategories}
        selectedCategorySlug="all"
        onSelectCategory={(slug) => {
          if (slug !== 'all') onSelectCategory(slug);
        }}
        allCategoriesLabel={t(language, 'all30Categories')}
      />

      {matchedCategories.length > 0 && (
        <div className="section" style={{ marginTop: 18 }}>
          <div className="section-head">
            <div>
              <h2>{t(language, 'matchingCategories')}</h2>
              <p>{t(language, 'jumpCategory')}</p>
            </div>
          </div>
          <div className="category-grid">
            {matchedCategories.map((cat) => (
              <button
                key={cat.slug}
                type="button"
                className="category"
                onClick={() => onSelectCategory(cat.slug)}
              >
                <span className="cat-icon">
                  <img
                    src={cat.photo}
                    alt={translateCategoryTitle(language, cat.slug, cat.title)}
                    referrerPolicy="no-referrer"
                  />
                </span>
                <span>
                  <strong>{translateCategoryTitle(language, cat.slug, cat.title)}</strong>
                  <small>
                    {translateVerticalLabel(language, cat.vertical, cat.verticalLabel)} ·{' '}
                    {cat.subtitle}
                  </small>
                </span>
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="section" style={{ marginTop: 22 }}>
        {filteredProviders.length > 0 ? (
          <div className="listing-provider-grid">
            {filteredProviders.map((prov) => (
              <ProviderCard
                key={prov.id}
                language={language}
                provider={prov}
                onOpenProfile={onOpenProfile}
                onBook={onBook}
              />
            ))}
          </div>
        ) : (
          <div className="empty-filter-card">
            <div style={{ fontSize: 40 }}>🔎</div>
            <h3>{t(language, 'noMatches')}</h3>
            <p>{t(language, 'tryOtherKeyword')}</p>
            <button type="button" className="btn btn-primary" onClick={onResetFilters}>
              {t(language, 'resetFilters')}
            </button>
          </div>
        )}
      </div>
    </section>
  );
}

