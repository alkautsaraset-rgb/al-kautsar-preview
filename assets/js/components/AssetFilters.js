function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[char]);
}

export function renderAssetFilters(categories, selectedCategory = "all", searchTerm = "") {
  const options = categories.map((category) => `
    <option value="${escapeHtml(category.category_id)}"
      ${String(category.category_id) === String(selectedCategory) ? "selected" : ""}>
      ${escapeHtml(category.category_name || category.name || "Kategori")}
    </option>
  `).join("");

  return `
    <section class="inventory-toolbar" aria-label="Pencarian dan filter aset">
      <label class="search-field">
        <span class="sr-only">Cari aset</span>
        <span class="search-field__icon" aria-hidden="true">⌕</span>
        <input id="asset-search" type="search" value="${escapeHtml(searchTerm)}"
          placeholder="Cari nama, kode, atau lokasi aset..." autocomplete="off">
      </label>
      <label class="filter-field">
        <span class="sr-only">Filter kategori</span>
        <select id="category-filter" aria-label="Filter kategori">
          <option value="all" ${selectedCategory === "all" ? "selected" : ""}>Semua kategori</option>
          ${options}
        </select>
      </label>
    </section>
  `;
}
