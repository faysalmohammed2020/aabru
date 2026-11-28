import Link from "next/link";
import Form from "next/form";
import { ChevronRight, X, SearchX } from "lucide-react";
import { catalogUrl, type StorefrontCatalogData } from "@/lib/storefront-catalog";
import { AabruProductCard } from "./aabru/AabruProductCard";
import { CatalogSortSelect } from "./aabru/CatalogSortSelect";
import { CatalogFilterClose, CatalogFilterDrawer } from "./CatalogFilterDrawer";
import { storefrontPaginationItems } from "@/lib/storefront-pagination";

const SORTS = [
  ["relevance", "Recommended"], ["newest", "New arrivals"], ["popular", "Best selling"],
  ["price-asc", "Price: low to high"], ["price-desc", "Price: high to low"], ["name-asc", "Name A–Z"],
] as const;

type Data = StorefrontCatalogData;

function FilterForm({ data, idPrefix, inDrawer = false }: { data: Data; idPrefix: string; inDrawer?: boolean }) {
  const { filters, facets } = data;
  return <Form action="/ecommerce/products" className="aabru-filters">
    <input type="hidden" name="sort" value={filters.sort} />
    <div className="aabru-filter-group">
      <label htmlFor={`${idPrefix}-q`}>Search</label>
      <input id={`${idPrefix}-q`} name="q" type="search" defaultValue={filters.q} placeholder="Abaya, panjabi, thobe…" />
    </div>
    <div className="aabru-filter-group">
      <label htmlFor={`${idPrefix}-category`}>Category</label>
      <select id={`${idPrefix}-category`} name="category" defaultValue={filters.category}><option value="">All categories</option>{facets.categories.map(category => <option key={category.id} value={category.slug}>{category.parentId ? "— " : ""}{category.name}</option>)}</select>
    </div>
    <fieldset className="aabru-filter-group">
      <legend>Price range</legend>
      <div className="aabru-filter-price">
        <input type="number" name="minPrice" min="0" step="1" aria-label="Minimum price" placeholder="Min" defaultValue={filters.minPrice ?? ""} />
        <span aria-hidden="true">–</span>
        <input type="number" name="maxPrice" min="0" step="1" aria-label="Maximum price" placeholder="Max" defaultValue={filters.maxPrice ?? ""} />
      </div>
    </fieldset>
    {facets.variantOptions.map(group => <fieldset key={group.name} className="aabru-filter-group">
      <legend>{group.name}</legend>
      <div className="aabru-filter-pills"><label className="aabru-pill-check"><input type="radio" name={`variant_${group.name}`} value="" defaultChecked={!filters.variants[group.name]?.length} /><span>All</span></label>{group.values.map(value => <label key={value.value} className="aabru-pill-check"><input type="radio" name={`variant_${group.name}`} value={value.value} defaultChecked={filters.variants[group.name]?.[0] === value.value} /><span>{value.value}</span></label>)}</div>
    </fieldset>)}
    {facets.brands.length ? <fieldset className="aabru-filter-group">
      <legend>Brand</legend>
      <div className="aabru-filter-checks">{facets.brands.map(brand => <label key={brand.id}><input type="checkbox" name="brand" value={brand.slug} defaultChecked={filters.brands.includes(brand.slug)} /> {brand.name}</label>)}</div>
    </fieldset> : null}
    {facets.attributes.map(group => <fieldset key={`attr_${group.id}`} className="aabru-filter-group">
      <legend>{group.name}</legend>
      <div className="aabru-filter-checks">{group.values.map(value => <label key={value.value}><input type="checkbox" name={`attr_${group.id}`} value={value.value} defaultChecked={(filters.attributes[String(group.id)] || []).includes(value.value)} /> {value.value} <small>({value.productCount})</small></label>)}</div>
    </fieldset>)}
    {facets.specificationGroups.map(group => <fieldset key={group.key} className="aabru-filter-group">
      <legend>{group.label}</legend>
      <div className="aabru-filter-checks">{group.values.map(value => <label key={value.value}><input type="checkbox" name={`spec_${group.key}`} value={value.value} defaultChecked={(filters.specifications[group.key] || []).includes(value.value)} /> {value.value} <small>({value.productCount})</small></label>)}</div>
    </fieldset>)}
    <fieldset className="aabru-filter-group">
      <legend>Availability</legend>
      <div className="aabru-filter-checks">
        <label><input type="checkbox" name="inStock" value="1" defaultChecked={filters.inStock} /> In stock only</label>
        <label><input type="checkbox" name="featured" value="1" defaultChecked={filters.featured} /> Featured pieces</label>
      </div>
    </fieldset>
    <div className="aabru-filter-actions">
      <button type="submit" className="aabru-btn aabru-btn-primary">Apply filters</button>
      {inDrawer ? <CatalogFilterClose asChild><Link className="aabru-btn aabru-btn-ghost" href="/ecommerce/products">Clear all</Link></CatalogFilterClose> : <Link className="aabru-btn aabru-btn-ghost" href="/ecommerce/products">Clear all</Link>}
    </div>
  </Form>;
}

export function EditorialCatalog({ data }: { data: Data }) {
  const { products, filters, facets, pagination } = data;
  const selected = facets.categories.find(category => category.slug === filters.category);
  const parent = selected?.parentId ? facets.categories.find(category => category.id === selected.parentId) : undefined;
  const chipSource = selected
    ? facets.categories.filter(category => category.parentId === selected.id).length
      ? facets.categories.filter(category => category.parentId === selected.id)
      : facets.categories.filter(category => category.parentId === selected.parentId && category.showInHeader)
    : facets.categories.filter(category => category.parentId === null && category.showInHeader);
  const title = filters.q ? `Results for “${filters.q}”` : selected?.name || "All products";

  const active: Array<{ label: string; href: string }> = [];
  if (filters.q) active.push({ label: `“${filters.q}”`, href: catalogUrl(filters, { q: "", page: 1 }) });
  if (selected) active.push({ label: selected.name, href: catalogUrl(filters, { category: "", page: 1 }) });
  if (filters.minPrice !== null || filters.maxPrice !== null) active.push({ label: `৳${filters.minPrice ?? 0} – ${filters.maxPrice ?? "∞"}`, href: catalogUrl(filters, { minPrice: null, maxPrice: null, page: 1 }) });
  for (const brand of filters.brands) active.push({ label: facets.brands.find(item => item.slug === brand)?.name || brand, href: catalogUrl(filters, { brands: filters.brands.filter(item => item !== brand), page: 1 }) });
  for (const [name, values] of Object.entries(filters.variants)) for (const value of values) active.push({ label: `${name}: ${value}`, href: catalogUrl(filters, { variants: { ...filters.variants, [name]: values.filter(item => item !== value) }, page: 1 }) });
  if (filters.inStock) active.push({ label: "In stock", href: catalogUrl(filters, { inStock: false, page: 1 }) });
  if (filters.featured) active.push({ label: "Featured", href: catalogUrl(filters, { featured: false, page: 1 }) });

  const sortOptions = SORTS.map(([value, label]) => ({ value, label, href: catalogUrl(filters, { sort: value, page: 1 }) }));
  const from = pagination.total ? (pagination.page - 1) * filters.perPage + 1 : 0;
  const to = Math.min(pagination.total, pagination.page * filters.perPage);

  return <main className="aabru-catalog">
    <header className="aabru-catalog-hero">
      <div className="aabru-container">
        <nav className="aabru-breadcrumb" aria-label="Breadcrumb">
          <Link href="/">Home</Link><ChevronRight size={13} aria-hidden="true" />
          <Link href="/ecommerce/products">Shop</Link>
          {parent ? <><ChevronRight size={13} aria-hidden="true" /><Link href={`/ecommerce/collections/${parent.slug}`}>{parent.name}</Link></> : null}
          {selected ? <><ChevronRight size={13} aria-hidden="true" /><span aria-current="page">{selected.name}</span></> : null}
        </nav>
        <h1>{title}</h1>
        <p>{pagination.total} {pagination.total === 1 ? "piece" : "pieces"} · Modest fashion, thoughtfully made</p>
        {chipSource.length ? <nav className="aabru-chips" aria-label="Categories">
          <Link href={selected?.parentId && parent ? `/ecommerce/collections/${parent.slug}` : "/ecommerce/products"} aria-current={!selected ? "page" : undefined}>All</Link>
          {chipSource.map(category => <Link key={category.id} href={`/ecommerce/collections/${category.slug}`} aria-current={selected?.id === category.id ? "page" : undefined}>{category.image ? <img src={category.image} alt="" loading="lazy" /> : null}{category.name}</Link>)}
        </nav> : null}
      </div>
    </header>

    <div className="aabru-container aabru-catalog-body">
      <aside className="aabru-filter-aside" aria-label="Product filters">
        <h2>Filters</h2>
        <FilterForm data={data} idPrefix="aside" />
      </aside>

      <section aria-label="Products">
        <div className="aabru-toolbar">
          <CatalogFilterDrawer><FilterForm data={data} idPrefix="drawer" inDrawer /></CatalogFilterDrawer>
          <span className="aabru-toolbar-count">{pagination.total ? `Showing ${from}–${to} of ${pagination.total}` : "No products"}</span>
          <CatalogSortSelect value={filters.sort} options={sortOptions} />
        </div>

        {active.length ? <div className="aabru-active-filters">
          {active.map(item => <Link key={item.label} href={item.href} aria-label={`Remove filter ${item.label}`}>{item.label} <X size={13} aria-hidden="true" /></Link>)}
          <Link className="aabru-link" href="/ecommerce/products">Clear all</Link>
        </div> : null}

        {products.length ? <div className="aabru-product-grid aabru-product-grid-catalog">{products.map((product, index) => <AabruProductCard key={product.id} product={product} priority={index < 4} />)}</div>
          : <div className="aabru-empty"><SearchX size={40} aria-hidden="true" /><h2>No products found</h2><p>Try a different category or adjust your filters.</p><Link className="aabru-btn aabru-btn-primary" href="/ecommerce/products">Browse all products</Link></div>}

        {pagination.totalPages > 1 ? <nav className="aabru-pagination" aria-label="Pagination">
          {pagination.page > 1 ? <Link rel="prev" href={catalogUrl(filters, { page: pagination.page - 1 })}>Previous</Link> : <span aria-disabled="true">Previous</span>}
          {storefrontPaginationItems(pagination.page, pagination.totalPages).map(item => typeof item === "number"
            ? <Link key={item} href={catalogUrl(filters, { page: item })} aria-label={`Page ${item}`} aria-current={item === pagination.page ? "page" : undefined}>{item}</Link>
            : <span key={item} className="aabru-pagination-gap" aria-hidden="true">…</span>)}
          {pagination.page < pagination.totalPages ? <Link rel="next" href={catalogUrl(filters, { page: pagination.page + 1 })}>Next</Link> : <span aria-disabled="true">Next</span>}
        </nav> : null}
      </section>
    </div>
  </main>;
}
