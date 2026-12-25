import { getInventoryData } from "../services/AssetService.js";
import { getAdminSession } from "../services/AuthService.js";
import { deleteAdminAsset } from "../services/AdminAssetService.js";

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[char]);
}

function formatCurrency(value) {
  const amount = Number(value);
  if (!Number.isFinite(amount)) return "Rp0";
  return new Intl.NumberFormat("id-ID", {
    style: "currency", currency: "IDR", maximumFractionDigits: 0
  }).format(amount);
}

function getAssetValue(asset) {
  const value = Number(asset?.current_value);
  return Number.isFinite(value) && value >= 0 ? value : 0;
}

function categoryLabel(asset, categories) {
  const category = categories.find((item) =>
    String(item.category_id ?? "") === String(asset.category_id ?? "")
  );
  return category?.category_name || category?.name || "Tanpa kategori";
}

function renderDetail(asset, categories) {
  const rows = [
    ["Kode aset", asset.asset_code],
    ["Kategori", categoryLabel(asset, categories)],
    ["Lokasi", asset.location],
    ["Kondisi", asset.condition],
    ["Tanggal perolehan", asset.acquisition_date],
    ["Status tanggal", asset.acquisition_date_status],
    ["Nilai aset", formatCurrency(asset.current_value)],
    ["Keterangan", asset.description]
  ].filter(([, value]) => value !== undefined && value !== null && value !== "");

  return `
    <dialog class="asset-dialog" id="asset-detail-dialog" aria-labelledby="asset-detail-title">
      <div class="asset-dialog__header">
        <div><p class="eyebrow">Informasi inventaris</p><h2 id="asset-detail-title">${escapeHtml(asset.asset_name || asset.name || "Detail aset")}</h2></div>
        <button class="icon-button" type="button" data-close-detail aria-label="Tutup detail">×</button>
      </div>
      <dl class="asset-detail-list">
        ${rows.map(([label, value]) => `
          <div class="asset-detail-list__row"><dt>${escapeHtml(label)}</dt><dd>${escapeHtml(value)}</dd></div>
        `).join("")}
      </dl>
      <div class="asset-dialog__footer"><button class="button button--primary" type="button" data-close-detail>Tutup</button></div>
    </dialog>
  `;
}

function safeSpreadsheetText(value) {
  const text = String(value ?? "");
  return /^[=+@\\-\\t\\r]/.test(text) ? "'" + text : text;
}

function downloadAssetsXlsx(assets, categories) {
  const XLSX = window.XLSX;
  if (!XLSX) {
    window.alert("Komponen ekspor Excel belum berhasil dimuat. Periksa koneksi internet lalu muat ulang halaman.");
    return;
  }
  const headers = ["Kode Aset", "Nama Aset", "Kategori", "Lokasi", "Kondisi", "Tanggal Perolehan", "Status Tanggal", "Nilai Saat Ini", "Keterangan"];
  const rows = assets.map((asset) => [
    safeSpreadsheetText(asset.asset_code),
    safeSpreadsheetText(asset.asset_name || asset.name),
    safeSpreadsheetText(categoryLabel(asset, categories)),
    safeSpreadsheetText(asset.location),
    safeSpreadsheetText(asset.condition),
    safeSpreadsheetText(asset.acquisition_date),
    safeSpreadsheetText(asset.acquisition_date_status),
    getAssetValue(asset),
    safeSpreadsheetText(asset.description)
  ]);
  const worksheet = XLSX.utils.aoa_to_sheet([headers, ...rows]);
  worksheet["!cols"] = [
    { wch: 8.43 }, { wch: 18.00 }, { wch: 20.44 }, { wch: 20.44 },
    { wch: 8.43 }, { wch: 16.67 }, { wch: 13.00 }, { wch: 20.44 }, { wch: 32.56 }
  ];
  const range = XLSX.utils.decode_range(worksheet["!ref"]);
  for (let row = range.s.r; row <= range.e.r; row += 1) {
    for (let col = range.s.c; col <= range.e.c; col += 1) {
      const cell = worksheet[XLSX.utils.encode_cell({ r: row, c: col })];
      if (!cell) continue;
      cell.s = { alignment: { vertical: "top", wrapText: col === 3 || col === 8 }, ...(row === 0 ? { font: { bold: true } } : {}) };
    }
  }
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, "Inventaris Aset");
  XLSX.writeFile(workbook, `inventaris-aset-al-kautsar-${new Date().toISOString().slice(0, 10)}.xlsx`);
}

export async function renderAssetsPage() {
  const content = document.getElementById("app-content");
  if (!content) return;
  content.className = "site-main";
  content.innerHTML = `
    <section class="page-heading">
      <p class="eyebrow">Masjid Al-Kautsar</p>
      <h1>Inventaris Aset</h1>
      <p>Rekapitulasi nilai dan daftar aset milik Masjid Al-Kautsar.</p>
    </section>
    <section id="inventory-panel" aria-live="polite"><div class="loading-panel">Memuat data inventaris...</div></section>
  `;

  const panel = document.getElementById("inventory-panel");
  try {
    const data = await getInventoryData();
    const { categories, assets } = data;
    const isAdmin = Boolean(getAdminSession());
    const state = { search: "", category: "all", condition: "all", location: "all" };
    const normalize = (value) => String(value ?? "").trim().toLocaleLowerCase("id");
    const conditions = [...new Set(assets.map((asset) => String(asset.condition ?? "").trim()).filter(Boolean))].sort((a,b) => a.localeCompare(b,"id"));
    const locations = [...new Set(assets.map((asset) => String(asset.location ?? "").trim()).filter(Boolean))].sort((a,b) => a.localeCompare(b,"id"));
    const categoryRows = categories.map((category) => {
      const id = String(category.category_id ?? "");
      const items = assets.filter((asset) => String(asset.category_id ?? "") === id);
      return {
        name: category.category_name || category.name || "Tanpa kategori",
        count: items.length,
        value: items.reduce((sum, asset) => sum + getAssetValue(asset), 0)
      };
    });
    const totalValue = assets.reduce((sum, asset) => sum + getAssetValue(asset), 0);

    const renderList = () => {
      const query = normalize(state.search);
      const filtered = assets.filter((asset) => {
        const matchesCategory = state.category === "all" || String(asset.category_id) === String(state.category);
        const matchesCondition = state.condition === "all" || normalize(asset.condition) === normalize(state.condition);
        const matchesLocation = state.location === "all" || normalize(asset.location) === normalize(state.location);
        const searchable = [asset.asset_name, asset.name, asset.asset_code, asset.location, asset.description].filter(Boolean).join(" ").toLocaleLowerCase("id");
        return matchesCategory && matchesCondition && matchesLocation && searchable.includes(query);
      });

      const rows = filtered.length ? filtered.map((asset) => {
        const id = asset.asset_id || asset.id || asset.asset_code;
        return `
          <tr>
            <td><span class="asset-table__category">${escapeHtml(categoryLabel(asset, categories))}</span></td>
            <td><strong class="asset-table__name">${escapeHtml(asset.asset_name || asset.name || "Aset tanpa nama")}</strong></td>
            <td class="asset-table__value">${formatCurrency(getAssetValue(asset))}</td>
            <td><button class="button button--outline asset-table__detail" type="button" data-asset-detail="${escapeHtml(id)}">Detail</button></td>
            ${isAdmin ? `<td class="asset-table__admin-actions">
              <button class="button button--outline" type="button" data-asset-edit="${escapeHtml(id)}">Edit</button>
              <button class="button button--danger" type="button" data-asset-delete="${escapeHtml(id)}">Delete</button>
            </td>` : ""}
          </tr>
        `;
      }).join("") : `<tr><td colspan="${isAdmin ? 5 : 4}" class="asset-table__empty">${assets.length ? "Aset tidak ditemukan. Coba ubah pencarian atau filter." : "Belum ada data aset yang tercatat."}</td></tr>`;

      panel.innerHTML = `
        <section class="inventory-overview" aria-label="Rekapitulasi inventaris">
          <div class="inventory-total-cards">
            <article class="inventory-total-card"><span>Total kategori</span><strong>${categories.length}</strong></article>
            <article class="inventory-total-card inventory-total-card--highlight"><span>Total seluruh aset</span><strong>${assets.length}</strong></article>
            <article class="inventory-total-card inventory-total-card--value"><span>Total nilai seluruh aset</span><strong>${formatCurrency(totalValue)}</strong></article>
          </div>
          <div class="inventory-category-summary">
            <div class="inventory-section-heading"><div><h2>Rekapitulasi per kategori</h2><p>Jumlah dan akumulasi nilai aset pada setiap kategori.</p></div></div>
            <div class="inventory-category-grid">
              ${categoryRows.map((row) => `
                <article class="inventory-category-card">
                  <span class="inventory-category-card__name">${escapeHtml(row.name)}</span>
                  <strong>${formatCurrency(row.value)}</strong>
                  <small>${row.count} aset</small>
                </article>
              `).join("")}
              <article class="inventory-category-card inventory-category-card--grand">
                <span class="inventory-category-card__name">Total keseluruhan</span>
                <strong>${formatCurrency(totalValue)}</strong>
                <small>${assets.length} aset · ${categories.length} kategori</small>
              </article>
            </div>
          </div>
        </section>
        <section class="inventory-list-section">
          <div class="inventory-list-heading">
            <div><h2>Daftar Aset</h2><p>${filtered.length} dari ${assets.length} aset ditampilkan</p></div>
            ${isAdmin ? '<button class="button button--primary" id="inventory-add-asset" type="button">+ Tambah Aset</button>' : ""}
          </div>
          ${isAdmin ? `<div class="inventory-export-actions" aria-label="Ekspor inventaris">
            <button class="button button--outline" id="inventory-export-xlsx" type="button">Export Excel (.xlsx)</button>
            <button class="button button--outline" id="inventory-export-pdf" type="button">Export PDF</button>
          </div>` : ""}
          <div class="inventory-toolbar">
            <label class="search-field"><span class="sr-only">Cari aset</span><span class="search-field__icon" aria-hidden="true">⌕</span>
              <input id="asset-search" type="search" value="${escapeHtml(state.search)}" placeholder="Cari nama, kode, lokasi, atau keterangan..." autocomplete="off">
            </label>
            <label class="filter-field"><span class="sr-only">Filter kategori</span><select id="category-filter" aria-label="Filter kategori">
              <option value="all">Semua kategori</option>${categories.map((category) => `<option value="${escapeHtml(category.category_id)}" ${String(category.category_id) === String(state.category) ? "selected" : ""}>${escapeHtml(category.category_name || category.name || "Kategori")}</option>`).join("")}
            </select></label>
            <label class="filter-field"><span class="sr-only">Filter kondisi</span><select id="condition-filter" aria-label="Filter kondisi">
              <option value="all">Semua kondisi</option>${conditions.map((value) => `<option value="${escapeHtml(value)}" ${value === state.condition ? "selected" : ""}>${escapeHtml(value)}</option>`).join("")}
            </select></label>
            <label class="filter-field"><span class="sr-only">Filter lokasi</span><select id="location-filter" aria-label="Filter lokasi">
              <option value="all">Semua lokasi</option>${locations.map((value) => `<option value="${escapeHtml(value)}" ${value === state.location ? "selected" : ""}>${escapeHtml(value)}</option>`).join("")}
            </select></label>
            <button class="button button--outline inventory-filter-reset" id="reset-asset-filters" type="button">Reset</button>
          </div>
          <div class="asset-table-wrap">
            <table class="asset-table">
              <thead><tr><th>Kategori</th><th>Nama Barang</th><th>Nilai Aset</th><th>Detail</th>${isAdmin ? "<th>Aksi Admin</th>" : ""}</tr></thead>
              <tbody>${rows}</tbody>
            </table>
          </div>
        </section>
      `;

      panel.querySelector("#inventory-add-asset")?.addEventListener("click", () => {
        if (getAdminSession()) window.dispatchEvent(new CustomEvent("alkautsar:show-add-asset"));
      });
      panel.querySelector("#inventory-export-xlsx")?.addEventListener("click", () => {
        if (getAdminSession()) downloadAssetsXlsx(assets, categories);
      });
      panel.querySelector("#inventory-export-pdf")?.addEventListener("click", () => {
        if (!getAdminSession()) return;
        const previousState = { ...state };
        state.search = ""; state.category = "all"; state.condition = "all"; state.location = "all";
        renderList();
        window.addEventListener("afterprint", () => {
          Object.assign(state, previousState);
          renderList();
        }, { once: true });
        window.print();
      });
      panel.querySelector("#asset-search")?.addEventListener("input", (event) => {
        state.search = event.target.value;
        const cursor = event.target.selectionStart;
        renderList();
        const input = panel.querySelector("#asset-search");
        input?.focus();
        input?.setSelectionRange(cursor, cursor);
      });
      panel.querySelector("#category-filter")?.addEventListener("change", (event) => { state.category = event.target.value; renderList(); });
      panel.querySelector("#condition-filter")?.addEventListener("change", (event) => { state.condition = event.target.value; renderList(); });
      panel.querySelector("#location-filter")?.addEventListener("change", (event) => { state.location = event.target.value; renderList(); });
      panel.querySelector("#reset-asset-filters")?.addEventListener("click", () => {
        state.search = ""; state.category = "all"; state.condition = "all"; state.location = "all"; renderList();
      });

      panel.querySelectorAll("[data-asset-edit]").forEach((button) => button.addEventListener("click", () => {
        if (getAdminSession()) window.dispatchEvent(new CustomEvent("alkautsar:edit-asset", { detail: { assetId: button.dataset.assetEdit } }));
      }));
      panel.querySelectorAll("[data-asset-delete]").forEach((button) => button.addEventListener("click", async () => {
        if (!getAdminSession()) return;
        const asset = assets.find((item) => String(item.asset_id || item.id || item.asset_code) === button.dataset.assetDelete);
        if (!asset) return;
        const name = asset.asset_name || asset.name || asset.asset_code || "aset ini";
        if (!window.confirm(`Hapus "${name}" dari inventaris? Data akan dihapus secara soft delete.`)) return;
        button.disabled = true; button.textContent = "Menghapus...";
        try { await deleteAdminAsset(asset.asset_id || asset.id); await renderAssetsPage(); }
        catch (error) { window.alert(error.message || "Aset gagal dihapus."); button.disabled = false; button.textContent = "Delete"; }
      }));
      panel.querySelectorAll("[data-asset-detail]").forEach((button) => button.addEventListener("click", () => {
        const asset = assets.find((item) => String(item.asset_id || item.id || item.asset_code) === button.dataset.assetDetail);
        if (!asset) return;
        panel.querySelector("#asset-detail-dialog")?.remove();
        panel.insertAdjacentHTML("beforeend", renderDetail(asset, categories));
        const dialog = panel.querySelector("#asset-detail-dialog");
        dialog?.showModal();
        dialog?.querySelectorAll("[data-close-detail]").forEach((closeButton) => closeButton.addEventListener("click", () => dialog.close()));
        dialog?.addEventListener("click", (event) => { if (event.target === dialog) dialog.close(); });
        dialog?.addEventListener("close", () => dialog.remove(), { once: true });
      }));
    };

    renderList();
  } catch (error) {
    console.error("Gagal memuat inventaris:", error);
    panel.innerHTML = `<div class="surface-card error-state" role="alert"><h2>Data belum dapat dimuat</h2><p>${escapeHtml(error.message || "Terjadi kesalahan koneksi.")}</p><button class="button button--primary" id="retry-inventory" type="button">Coba lagi</button></div>`;
    panel.querySelector("#retry-inventory")?.addEventListener("click", renderAssetsPage);
  }
}
