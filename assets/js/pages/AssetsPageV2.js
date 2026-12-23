import { getInventoryData } from "../services/AssetService.js";
import { renderAssetCard } from "../components/AssetCardV2.js";
import { renderAssetFilters } from "../components/AssetFilters.js";
import { getAdminSession } from "../services/AuthService.js";
import { deleteAdminAsset } from "../services/AdminAssetService.js";

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[char]);
}

function formatCurrency(value) {
  const amount = Number(value);
  if (!Number.isFinite(amount)) return "-";
  return new Intl.NumberFormat("id-ID", {
    style: "currency", currency: "IDR", maximumFractionDigits: 0
  }).format(amount);
}

function categoryLabel(asset, categories) {
  const category = categories.find((item) =>
    String(item.category_id) === String(asset.category_id)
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
    ["Nilai saat ini", formatCurrency(asset.current_value)],
    ["Keterangan", asset.description]
  ].filter(([, value]) => value !== undefined && value !== null && value !== "");

  return `
    <dialog class="asset-dialog" id="asset-detail-dialog" aria-labelledby="asset-detail-title">
      <div class="asset-dialog__header">
        <div>
          <p class="eyebrow">Informasi inventaris</p>
          <h2 id="asset-detail-title">${escapeHtml(asset.asset_name || asset.name || "Detail aset")}</h2>
        </div>
        <button class="icon-button" type="button" data-close-detail aria-label="Tutup detail">×</button>
      </div>
      <dl class="asset-detail-list">
        ${rows.map(([label, value]) => `
          <div class="asset-detail-list__row">
            <dt>${escapeHtml(label)}</dt>
            <dd>${escapeHtml(value)}</dd>
          </div>
        `).join("")}
      </dl>
      <div class="asset-dialog__footer">
        <button class="button button--primary" type="button" data-close-detail>Tutup</button>
      </div>
    </dialog>
  `;
}

export async function renderAssetsPage() {
  const content = document.getElementById("app-content");
  if (!content) return;

  content.className = "site-main";
  content.innerHTML = `
    <section class="page-heading">
      <p class="eyebrow">Masjid Al-Kautsar</p>
      <h1>Inventaris Aset</h1>
      <p>Jelajahi dan temukan informasi aset milik Masjid Al-Kautsar.</p>
    </section>
    <section id="inventory-panel" aria-live="polite">
      <div class="surface-card loading-panel">Memuat data inventaris...</div>
    </section>
  `;

  const panel = document.getElementById("inventory-panel");
  const isAdmin = Boolean(getAdminSession());

  try {
    const data = await getInventoryData();
    const { categories, assets } = data;
    const state = { search: "", category: "all", condition: "all", location: "all" };
    const normalize = (value) => String(value ?? "").trim().toLocaleLowerCase("id");
    const conditions = [...new Set(assets.map((asset) => String(asset.condition ?? "").trim()).filter(Boolean))]
      .sort((a, b) => a.localeCompare(b, "id"));
    const locations = [...new Set(assets.map((asset) => String(asset.location ?? "").trim()).filter(Boolean))]
      .sort((a, b) => a.localeCompare(b, "id"));

    const renderList = () => {
      const query = normalize(state.search);
      const filtered = assets.filter((asset) => {
        const matchesCategory = state.category === "all" ||
          String(asset.category_id) === String(state.category);
        const matchesCondition = state.condition === "all" ||
          normalize(asset.condition) === normalize(state.condition);
        const matchesLocation = state.location === "all" ||
          normalize(asset.location) === normalize(state.location);
        const searchable = [
          asset.asset_name, asset.name, asset.asset_code, asset.location, asset.description
        ].filter(Boolean).join(" ").toLocaleLowerCase("id");
        return matchesCategory && matchesCondition && matchesLocation && searchable.includes(query);
      });

      const listMarkup = filtered.length
        ? `<div class="asset-grid">${filtered.map((asset) =>
            renderAssetCard(asset, categoryLabel(asset, categories), isAdmin)
          ).join("")}</div>`
        : `
          <div class="empty-state">
            <div class="empty-state__icon" aria-hidden="true">▤</div>
            <h3>${assets.length ? "Aset tidak ditemukan" : "Belum ada data aset"}</h3>
            <p>${assets.length
              ? "Coba ubah kata pencarian atau pilih kategori lainnya."
              : "Data aset yang telah dicatat akan ditampilkan pada halaman ini."}</p>
          </div>
        `;

      const total = Number(data.stats?.totalAssets ?? assets.length);
      panel.innerHTML = `
        <div class="inventory-summary">
          <div class="summary-card">
            <span class="summary-card__label">Total aset</span>
            <strong>${total}</strong>
          </div>
          <div class="summary-card summary-card--accent">
            <span class="summary-card__label">Kategori</span>
            <strong>${categories.length}</strong>
          </div>
        </div>
        <div class="inventory-heading">
          <div>
            <h2>Daftar aset</h2>
            <p>${filtered.length} aset ditampilkan</p>
          </div>
        </div>
        ${renderAssetFilters(
          categories, state.category, state.search,
          conditions, state.condition, locations, state.location
        )}
        <div id="asset-results">${listMarkup}</div>
      `;

      panel.querySelector("#asset-search")?.addEventListener("input", (event) => {
        state.search = event.target.value;
        const cursor = event.target.selectionStart;
        renderList();
        const input = panel.querySelector("#asset-search");
        input?.focus();
        input?.setSelectionRange(cursor, cursor);
      });

      panel.querySelector("#category-filter")?.addEventListener("change", (event) => {
        state.category = event.target.value;
        renderList();
      });

      panel.querySelector("#condition-filter")?.addEventListener("change", (event) => {
        state.condition = event.target.value;
        renderList();
      });

      panel.querySelector("#location-filter")?.addEventListener("change", (event) => {
        state.location = event.target.value;
        renderList();
      });

      panel.querySelector("#reset-asset-filters")?.addEventListener("click", () => {
        state.search = "";
        state.category = "all";
        state.condition = "all";
        state.location = "all";
        renderList();
      });

      panel.querySelectorAll("[data-asset-edit]").forEach((button) => {
        button.addEventListener("click", () => {
          if (!getAdminSession()) return;
          window.dispatchEvent(new CustomEvent("alkautsar:edit-asset", { detail: { assetId: button.dataset.assetEdit } }));
        });
      });

      panel.querySelectorAll("[data-asset-delete]").forEach((button) => {
        button.addEventListener("click", async () => {
          if (!getAdminSession()) return;
          const asset = assets.find((item) => String(item.asset_id || item.id || item.asset_code) === button.dataset.assetDelete);
          if (!asset) return;
          const name = asset.asset_name || asset.name || asset.asset_code || "aset ini";
          if (!window.confirm('Hapus "' + name + '" dari inventaris? Data akan dihapus secara soft delete.')) return;
          button.disabled = true;
          button.textContent = "Menghapus...";
          try {
            await deleteAdminAsset(asset.asset_id || asset.id);
            await renderAssetsPage();
          } catch (error) {
            window.alert(error.message || "Aset gagal dihapus.");
            button.disabled = false;
            button.textContent = "Hapus";
          }
        });
      });
      panel.querySelectorAll("[data-asset-detail]").forEach((button) => {
        button.addEventListener("click", () => {
          const asset = assets.find((item) =>
            String(item.asset_id || item.id || item.asset_code) === button.dataset.assetDetail
          );
          if (!asset) return;
          panel.querySelector("#asset-detail-dialog")?.remove();
          panel.insertAdjacentHTML("beforeend", renderDetail(asset, categories));
          const dialog = panel.querySelector("#asset-detail-dialog");
          dialog?.showModal();
          dialog?.querySelectorAll("[data-close-detail]").forEach((closeButton) =>
            closeButton.addEventListener("click", () => dialog.close())
          );
          dialog?.addEventListener("click", (event) => {
            if (event.target === dialog) dialog.close();
          });
          dialog?.addEventListener("close", () => dialog.remove(), { once: true });
        });
      });
    };

    renderList();
  } catch (error) {
    console.error("Gagal memuat inventaris:", error);
    panel.innerHTML = `
      <div class="surface-card error-state" role="alert">
        <h2>Data belum dapat dimuat</h2>
        <p>${escapeHtml(error.message || "Terjadi kesalahan koneksi.")}</p>
        <button class="button button--primary" id="retry-inventory" type="button">Coba lagi</button>
      </div>
    `;
    panel.querySelector("#retry-inventory")?.addEventListener("click", renderAssetsPage);
  }
}
