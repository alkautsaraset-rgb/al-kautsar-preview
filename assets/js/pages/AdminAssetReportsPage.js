import { getInventoryData } from "../services/AssetService.js";
import { getAdminSession } from "../services/AuthService.js";

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[char]);
}

function formatCurrency(value) {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0
  }).format(value);
}

function getAssetValue(asset) {
  const value = Number(asset?.current_value);
  return Number.isFinite(value) && value >= 0 ? value : 0;
}

function countBy(items, getLabel) {
  return items.reduce((result, item) => {
    const label = String(getLabel(item) || "Belum ditentukan").trim() || "Belum ditentukan";
    result[label] = (result[label] || 0) + 1;
    return result;
  }, {});
}

function categoryLabel(asset, categories) {
  const category = categories.find((item) =>
    String(item.category_id ?? "") === String(asset.category_id ?? "")
  );
  return category?.category_name || category?.name || "Tanpa kategori";
}

function csvCell(value) {
  let text = String(value ?? "");
  // Cegah isi sel yang diawali formula saat dibuka di aplikasi spreadsheet.
  if (/^[=+@\-\t\r]/.test(text)) text = "'" + text;
  return '"' + text.replace(/"/g, '""') + '"';
}

function downloadAssetsCsv(assets, categories) {
  const headers = [
    "Kode Aset", "Nama Aset", "Kategori", "Lokasi", "Kondisi",
    "Tanggal Perolehan", "Status Tanggal", "Nilai Saat Ini", "Keterangan"
  ];
  const rows = assets.map((asset) => [
    asset.asset_code,
    asset.asset_name || asset.name,
    categoryLabel(asset, categories),
    asset.location,
    asset.condition,
    asset.acquisition_date,
    asset.acquisition_date_status,
    getAssetValue(asset),
    asset.description
  ]);
  const csv = [headers, ...rows].map((row) => row.map(csvCell).join(";")).join("\r\n");
  const blob = new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  const date = new Date().toISOString().slice(0, 10);
  anchor.href = url;
  anchor.download = `laporan-aset-al-kautsar-${date}.csv`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

export async function renderAdminAssetReportsPage() {
  const content = document.getElementById("app-content");
  if (!content) return;

  if (!getAdminSession()) {
    window.dispatchEvent(new CustomEvent("alkautsar:show-inventory"));
    return;
  }

  content.className = "site-main";
  content.innerHTML = `
    <section class="page-heading">
      <p class="eyebrow">Area administrasi</p>
      <h1>Laporan Aset</h1>
      <p>Ringkasan jumlah, kondisi, kategori, dan nilai aset Masjid Al-Kautsar.</p>
    </section>
    <section class="loading-panel" aria-live="polite">Menyusun laporan aset...</section>
  `;

  try {
    const { categories, assets, stats } = await getInventoryData();
    if (!getAdminSession()) {
      window.dispatchEvent(new CustomEvent("alkautsar:show-inventory"));
      return;
    }

    const totalAssets = Number(stats?.totalAssets ?? assets.length);
    const safeTotalAssets = Number.isFinite(totalAssets) ? totalAssets : assets.length;
    const totalValue = assets.reduce((sum, asset) => sum + getAssetValue(asset), 0);
    const conditionCounts = countBy(assets, (asset) => asset.condition);
    const categoryRows = categories.map((category) => {
      const id = String(category.category_id ?? "");
      const matchingAssets = assets.filter((asset) => String(asset.category_id ?? "") === id);
      return {
        name: category.category_name || category.name || "Tanpa nama",
        count: matchingAssets.length,
        value: matchingAssets.reduce((sum, asset) => sum + getAssetValue(asset), 0)
      };
    });
    const reportDate = new Date().toLocaleString("id-ID", {
      dateStyle: "long", timeStyle: "short"
    });

    content.innerHTML = `
      <section class="page-heading">
        <p class="eyebrow">Area administrasi</p>
        <h1>Laporan Aset</h1>
        <p>Ringkasan jumlah, kondisi, kategori, dan nilai aset Masjid Al-Kautsar.</p>
      </section>

      <div class="asset-report__actions" aria-label="Unduh laporan">
        <button class="button button--outline" id="report-export-csv" type="button">Unduh Excel (CSV)</button>
        <button class="button button--primary" id="report-print-pdf" type="button">Cetak / Simpan PDF</button>
      </div>

      <section class="asset-report" aria-label="Laporan aset">
        <div class="asset-report__meta">
          <span>Laporan diperbarui</span>
          <strong>${escapeHtml(reportDate)}</strong>
        </div>

        <div class="asset-report__metrics">
          <article class="asset-report__metric">
            <span>Total aset aktif</span>
            <strong>${safeTotalAssets}</strong>
            <small>Berdasarkan statistik inventaris</small>
          </article>
          <article class="asset-report__metric">
            <span>Nilai aset tercatat</span>
            <strong>${formatCurrency(totalValue)}</strong>
            <small>Akumulasi nilai saat ini dari daftar aset</small>
          </article>
          <article class="asset-report__metric">
            <span>Kategori</span>
            <strong>${categories.length}</strong>
            <small>Kategori yang tersedia</small>
          </article>
        </div>

        <div class="asset-report__sections">
          <section class="asset-report__panel">
            <div class="asset-report__panel-heading">
              <h2>Rekap kondisi aset</h2>
              <span>${assets.length} data aset</span>
            </div>
            ${Object.keys(conditionCounts).length
              ? `<ul class="asset-report__list">${Object.entries(conditionCounts).map(([label, count]) => `
                  <li><span>${escapeHtml(label)}</span><strong>${count}</strong></li>
                `).join("")}</ul>`
              : '<p class="asset-report__empty">Belum ada data kondisi aset.</p>'}
          </section>

          <section class="asset-report__panel">
            <div class="asset-report__panel-heading">
              <h2>Rekap per kategori</h2>
              <span>${categoryRows.length} kategori</span>
            </div>
            ${categoryRows.length
              ? `<div class="asset-report__table-wrap">
                  <table class="asset-report__table">
                    <thead><tr><th>Kategori</th><th>Jumlah aset</th><th>Nilai tercatat</th></tr></thead>
                    <tbody>${categoryRows.map((row) => `
                      <tr>
                        <td>${escapeHtml(row.name)}</td>
                        <td>${row.count}</td>
                        <td>${formatCurrency(row.value)}</td>
                      </tr>
                    `).join("")}</tbody>
                    <tfoot><tr><th>Total pada kategori</th><th>${categoryRows.reduce((sum, row) => sum + row.count, 0)}</th><th>${formatCurrency(categoryRows.reduce((sum, row) => sum + row.value, 0))}</th></tr></tfoot>
                  </table>
                </div>`
              : '<p class="asset-report__empty">Belum ada kategori aset.</p>'}
          </section>
        </div>

        <div class="asset-report__footer">
          <p>Nilai laporan dihitung dari kolom nilai saat ini pada data aset yang berhasil dimuat. Aset tanpa nilai numerik dihitung Rp0.</p>
          <button class="button button--outline" id="report-back-dashboard" type="button">Kembali ke Dashboard</button>
        </div>
      </section>
    `;

    content.querySelector("#report-export-csv")?.addEventListener("click", () => {
      downloadAssetsCsv(assets, categories);
    });
    content.querySelector("#report-print-pdf")?.addEventListener("click", () => {
      window.print();
    });
    content.querySelector("#report-back-dashboard")?.addEventListener("click", () => {
      window.dispatchEvent(new CustomEvent("alkautsar:show-dashboard"));
    });
  } catch (error) {
    console.error("Gagal memuat Laporan Aset:", error);
    content.innerHTML = `
      <section class="page-heading"><p class="eyebrow">Area administrasi</p><h1>Laporan Aset</h1></section>
      <div class="surface-card error-state" role="alert">
        <h2>Laporan belum dapat dimuat</h2>
        <p>${escapeHtml(error.message || "Terjadi kesalahan koneksi.")}</p>
        <button class="button button--primary" id="retry-asset-report" type="button">Coba lagi</button>
      </div>
    `;
    content.querySelector("#retry-asset-report")?.addEventListener("click", renderAdminAssetReportsPage);
  }
}
