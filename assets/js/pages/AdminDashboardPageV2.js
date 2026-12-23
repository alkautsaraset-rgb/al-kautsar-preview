import { getInventoryData } from "../services/AssetService.js";

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[char]);
}

function countBy(items, key) {
  return items.reduce((counts, item) => {
    const label = String(item?.[key] || "Belum ditentukan").trim() || "Belum ditentukan";
    counts[label] = (counts[label] || 0) + 1;
    return counts;
  }, {});
}

export async function renderAdminDashboardPage() {
  const content = document.getElementById("app-content");
  if (!content) return;

  content.className = "site-main";
  content.innerHTML = `
    <section class="page-heading">
      <p class="eyebrow">Area administrasi</p>
      <h1>Dashboard Admin</h1>
      <p>Ringkasan informasi aset Masjid Al-Kautsar.</p>
    </section>
    <section class="loading-panel" aria-live="polite">Memuat ringkasan aset...</section>
  `;

  try {
    const { categories, assets, stats } = await getInventoryData();
    const totalAssets = Number(stats?.totalAssets ?? assets.length);
    const conditionCounts = countBy(assets, "condition");
    const categoryCounts = categories.map((category) => {
      const id = String(category.category_id);
      return {
        name: category.category_name || category.name || "Kategori",
        count: assets.filter((asset) => String(asset.category_id) === id).length
      };
    });

    content.innerHTML = `
      <section class="page-heading">
        <p class="eyebrow">Area administrasi</p>
        <h1>Dashboard Admin</h1>
        <p>Ringkasan informasi aset Masjid Al-Kautsar.</p>
      </section>
      <section class="admin-dashboard" aria-label="Ringkasan aset">
        <div class="admin-dashboard__cards">
          <article class="admin-metric">
            <span class="admin-metric__label">Total aset</span>
            <strong>${Number.isFinite(totalAssets) ? totalAssets : assets.length}</strong>
            <span class="admin-metric__note">Aset tercatat</span>
          </article>
          <article class="admin-metric admin-metric--accent">
            <span class="admin-metric__label">Kategori</span>
            <strong>${categories.length}</strong>
            <span class="admin-metric__note">Kategori tersedia</span>
          </article>
          <article class="admin-metric">
            <span class="admin-metric__label">Data aset termuat</span>
            <strong>${assets.length}</strong>
            <span class="admin-metric__note">Data pada daftar inventaris</span>
          </article>
        </div>

        <div class="admin-dashboard__sections">
          <section class="admin-panel">
            <div class="admin-panel__heading">
              <h2>Kondisi aset</h2>
              <span>Berdasarkan data aset</span>
            </div>
            ${Object.keys(conditionCounts).length
              ? `<ul class="admin-breakdown">${Object.entries(conditionCounts).map(([label, count]) => `
                  <li><span>${escapeHtml(label)}</span><strong>${count}</strong></li>
                `).join("")}</ul>`
              : '<p class="admin-panel__empty">Belum ada data kondisi aset.</p>'}
          </section>
          <section class="admin-panel">
            <div class="admin-panel__heading">
              <h2>Aset per kategori</h2>
              <span>${categories.length} kategori</span>
            </div>
            ${categoryCounts.length
              ? `<ul class="admin-breakdown">${categoryCounts.map(({ name, count }) => `
                  <li><span>${escapeHtml(name)}</span><strong>${count}</strong></li>
                `).join("")}</ul>`
              : '<p class="admin-panel__empty">Belum ada kategori.</p>'}
          </section>
        </div>
        <div class="admin-dashboard__footer">
          <p>Kelola pencatatan aset Masjid Al-Kautsar.</p>
          <div class="admin-dashboard__actions">
            <button class="button button--primary" id="admin-add-asset" type="button">+ Tambah aset</button>
            <button class="button button--outline" id="admin-view-inventory" type="button">Lihat inventaris publik</button>
          </div>
        </div>
      </section>
    `;

    content.querySelector("#admin-add-asset")?.addEventListener("click", () => {
      window.dispatchEvent(new CustomEvent("alkautsar:show-add-asset"));
    });
    content.querySelector("#admin-view-inventory")?.addEventListener("click", () => {
      window.dispatchEvent(new CustomEvent("alkautsar:show-inventory"));
    });
  } catch (error) {
    console.error("Gagal memuat Dashboard Admin:", error);
    content.insertAdjacentHTML("beforeend", `
      <div class="surface-card error-state" role="alert">
        <h2>Dashboard belum dapat dimuat</h2>
        <p>${escapeHtml(error.message || "Terjadi kesalahan koneksi.")}</p>
        <button class="button button--primary" id="retry-admin-dashboard" type="button">Coba lagi</button>
      </div>
    `);
    content.querySelector("#retry-admin-dashboard")?.addEventListener("click", renderAdminDashboardPage);
  }
}
