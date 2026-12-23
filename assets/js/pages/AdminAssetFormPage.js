import { getInventoryData } from "../services/AssetService.js";
import { createAdminAsset, updateAdminAsset } from "../services/AdminAssetService.js";
import { getAdminSession } from "../services/AuthService.js";

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[char]);
}

function renderForm(categories, asset = null) {
  const editing = Boolean(asset);
  const value = (key) => escapeHtml(asset?.[key] ?? "");
  const dateStatus = asset?.acquisition_date_status || "Unknown";
  return `
    <section class="page-heading">
      <p class="eyebrow">Area administrasi</p>
      <h1>${editing ? "Edit Aset" : "Tambah Aset"}</h1>
      <p>${editing ? "Perbarui informasi aset. Kode aset akan tetap dipertahankan." : "Catat aset baru milik Masjid Al-Kautsar ke dalam inventaris."}</p>
    </section>
    <section class="admin-form-card">
      <form id="admin-asset-form" novalidate>
        <div class="admin-form-grid">
          <div class="admin-form-field admin-form-field--full">
            <label for="asset_name">Nama aset <span aria-hidden="true">*</span></label>
            <input id="asset_name" name="asset_name" type="text" maxlength="200" required value="${value("asset_name")}" placeholder="Contoh: Speaker aktif">
          </div>
          <div class="admin-form-field">
            <label for="category_id">Kategori <span aria-hidden="true">*</span></label>
            <select id="category_id" name="category_id" required>
              <option value="">Pilih kategori</option>
              ${categories.map((category) => `<option value="${escapeHtml(category.category_id)}" ${String(asset?.category_id) === String(category.category_id) ? "selected" : ""}>${escapeHtml(category.category_name || category.name || "Kategori")}</option>`).join("")}
            </select>
          </div>
          <div class="admin-form-field">
            <label for="asset_code">Kode aset</label>
            <input id="asset_code" name="asset_code" type="text" value="${value("asset_code")}" readonly>
            <small>Kode aset tidak berubah saat data diperbarui.</small>
          </div>
          <div class="admin-form-field">
            <label for="location">Lokasi <span aria-hidden="true">*</span></label>
            <input id="location" name="location" type="text" maxlength="200" required value="${value("location")}" placeholder="Contoh: Ruang utama">
          </div>
          <div class="admin-form-field">
            <label for="condition">Kondisi aset <span aria-hidden="true">*</span></label>
            <select id="condition" name="condition" required>
              <option value="">Pilih kondisi</option>
              ${["Baik","Perlu Perbaikan","Rusak Ringan","Rusak Berat"].map((v) => `<option value="${v}" ${asset?.condition === v ? "selected" : ""}>${v}</option>`).join("")}
            </select>
          </div>
          <div class="admin-form-field">
            <label for="acquisition_date_status">Informasi tanggal perolehan <span aria-hidden="true">*</span></label>
            <select id="acquisition_date_status" name="acquisition_date_status" required>
              <option value="Unknown" ${dateStatus === "Unknown" ? "selected" : ""}>Tidak diketahui</option>
              <option value="Known" ${dateStatus === "Known" ? "selected" : ""}>Diketahui</option>
            </select>
          </div>
          <div class="admin-form-field" id="acquisition-date-field" ${dateStatus !== "Known" ? "hidden" : ""}>
            <label for="acquisition_date">Tanggal perolehan <span aria-hidden="true">*</span></label>
            <input id="acquisition_date" name="acquisition_date" type="date" value="${value("acquisition_date")}" ${dateStatus !== "Known" ? "disabled" : ""}>
          </div>
          <div class="admin-form-field">
            <label for="current_value">Nilai saat ini (Rp) <span aria-hidden="true">*</span></label>
            <input id="current_value" name="current_value" type="number" min="0" step="1" inputmode="numeric" required value="${value("current_value")}" placeholder="Contoh: 1500000">
          </div>
          <div class="admin-form-field admin-form-field--full">
            <label for="description">Keterangan <span class="admin-form-optional">(opsional)</span></label>
            <textarea id="description" name="description" rows="4" maxlength="2000" placeholder="Informasi tambahan mengenai aset...">${value("description")}</textarea>
          </div>
        </div>
        <p class="admin-form-required-note"><span aria-hidden="true">*</span> Wajib diisi.</p>
        <p class="admin-form-message" id="admin-asset-message" role="alert" aria-live="polite"></p>
        <div class="admin-form-actions">
          <button class="button button--outline" type="button" id="cancel-add-asset">Batal</button>
          <button class="button button--primary" type="submit" id="save-add-asset">${editing ? "Simpan perubahan" : "Simpan aset"}</button>
        </div>
      </form>
    </section>
  `;
}

export async function renderAdminAssetFormPage(assetId = null) {
  const content = document.getElementById("app-content");
  if (!content) return;
  if (!getAdminSession()) {
    content.className = "site-main";
    content.innerHTML = '<section class="surface-card error-state"><h2>Sesi Admin diperlukan</h2><p>Silakan login kembali.</p></section>';
    return;
  }
  content.className = "site-main";
  content.innerHTML = '<section class="loading-panel">Menyiapkan formulir aset...</section>';

  try {
    const { categories, assets } = await getInventoryData();
    const asset = assetId ? assets.find((item) => String(item.asset_id || item.id) === String(assetId)) : null;
    if (assetId && !asset) throw new Error("Data aset tidak ditemukan. Muat ulang inventaris dan coba kembali.");
    if (!getAdminSession()) throw new Error("Sesi Admin berakhir. Silakan login kembali.");
    content.innerHTML = renderForm(categories, asset);

    const form = content.querySelector("#admin-asset-form");
    const message = content.querySelector("#admin-asset-message");
    const submit = content.querySelector("#save-add-asset");
    const dateStatus = form.elements.acquisition_date_status;
    const dateField = content.querySelector("#acquisition-date-field");
    const dateInput = form.elements.acquisition_date;
    const syncDateField = () => {
      const known = dateStatus.value === "Known";
      dateField.hidden = !known;
      dateInput.disabled = !known;
      dateInput.required = known;
      if (!known) dateInput.value = "";
    };
    dateStatus.addEventListener("change", syncDateField);
    syncDateField();

    content.querySelector("#cancel-add-asset").addEventListener("click", () => {
      window.dispatchEvent(new CustomEvent("alkautsar:show-inventory"));
    });

    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      message.textContent = "";
      message.className = "admin-form-message";
      if (!form.reportValidity()) return;
      const data = new FormData(form);
      const currentValue = Number(data.get("current_value"));
      const payload = {
        asset_code: asset?.asset_code || "",
        asset_name: String(data.get("asset_name") || "").trim(),
        category_id: String(data.get("category_id") || ""),
        location: String(data.get("location") || "").trim(),
        acquisition_date: dateStatus.value === "Known" ? String(data.get("acquisition_date") || "") : "",
        acquisition_date_status: dateStatus.value,
        condition: String(data.get("condition") || ""),
        current_value: currentValue,
        description: String(data.get("description") || "").trim()
      };
      if (!Number.isFinite(currentValue) || currentValue < 0) {
        message.textContent = "Nilai saat ini harus berupa angka nol atau lebih.";
        message.classList.add("is-error");
        return;
      }
      if (dateStatus.value === "Known" && !payload.acquisition_date) {
        message.textContent = "Tanggal perolehan wajib diisi jika statusnya diketahui.";
        message.classList.add("is-error");
        dateInput.focus();
        return;
      }
      submit.disabled = true;
      submit.textContent = asset ? "Menyimpan perubahan..." : "Menyimpan...";
      try {
        if (asset) await updateAdminAsset(asset.asset_id || asset.id, payload);
        else await createAdminAsset(payload);
        message.className = "admin-form-message is-success";
        message.textContent = asset ? "Perubahan aset berhasil disimpan." : "Aset berhasil disimpan.";
        submit.disabled = true;
        const actions = document.createElement("div");
        actions.className = "admin-form-success-actions";
        actions.innerHTML = '<button class="button button--primary" type="button">Kembali ke inventaris</button>';
        actions.querySelector("button").addEventListener("click", () => window.dispatchEvent(new CustomEvent("alkautsar:show-inventory")));
        form.after(actions);
      } catch (error) {
        message.className = "admin-form-message is-error";
        message.textContent = error.message || "Aset gagal disimpan. Silakan coba kembali.";
        submit.disabled = false;
        submit.textContent = asset ? "Simpan perubahan" : "Simpan aset";
      }
    });
  } catch (error) {
    content.innerHTML = `<section class="surface-card error-state" role="alert"><h2>Formulir belum dapat dimuat</h2><p>${escapeHtml(error.message)}</p><button class="button button--primary" id="retry-admin-asset-form" type="button">Coba lagi</button></section>`;
    content.querySelector("#retry-admin-asset-form")?.addEventListener("click", () => renderAdminAssetFormPage(assetId));
  }
}
