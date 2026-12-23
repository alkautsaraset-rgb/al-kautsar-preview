function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[char]);
}

function renderOptions(values, selected) {
  return values.map((value) => `
    <option value="${escapeHtml(value)}" ${String(value) === String(selected) ? "selected" : ""}>
      ${escapeHtml(value)}
    </option>
  `).join("");
}

export function renderAssetFilters(
  categories,
  selectedCategory = "all",
  searchTerm = "",
  conditions = [],
  selectedCondition = "all",
  locations = [],
  selectedLocation = "all"
) {
  const categoryOptions = categories.map((category) => {
    const value = category.category_id;
    return `
      <option value="${escapeHtml(value)}"
        ${String(value) === String(selectedCategory) ? "selected" : ""}>
        ${escapeHtml(category.category_name || category.name || "Kategori")}
      </option>
    `;
  }).join("");

  return `
    <section class="inventory-toolbar" aria-label="Pencarian dan filter aset">
      <label class="search-field">
        <span class="sr-only">Cari aset</span>
        <span class="search-field__icon" aria-hidden="true">⌕</span>
        <input id="asset-search" type="search" value="${escapeHtml(searchTerm)}"
          placeholder="Cari nama, kode, lokasi, atau keterangan..." autocomplete="off">
      </label>
      <label class="filter-field">
        <span class="sr-only">Filter kategori</span>
        <select id="category-filter" aria-label="Filter kategori">
          <option value="all" ${selectedCategory === "all" ? "selected" : ""}>Semua kategori</option>
          ${categoryOptions}
        </select>
      </label>
      <label class="filter-field">
        <span class="sr-only">Filter kondisi</span>
        <select id="condition-filter" aria-label="Filter kondisi">
          <option value="all" ${selectedCondition === "all" ? "selected" : ""}>Semua kondisi</option>
          ${renderOptions(conditions, selectedCondition)}
        </select>
      </label>
      <label class="filter-field">
        <span class="sr-only">Filter lokasi</span>
        <select id="location-filter" aria-label="Filter lokasi">
          <option value="all" ${selectedLocation === "all" ? "selected" : ""}>Semua lokasi</option>
          ${renderOptions(locations, selectedLocation)}
        </select>
      </label>
      <button class="button button--outline inventory-filter-reset" id="reset-asset-filters" type="button">
        Reset filter
      </button>
    </section>
  `;
}
