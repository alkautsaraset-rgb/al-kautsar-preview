import { renderAssetsPage } from "../pages/AssetsPageV2.js";
import { renderAdminDashboardPage } from "../pages/AdminDashboardPageV2.js";
import { renderAdminAssetFormPage } from "../pages/AdminAssetFormPageV2.js";
import { renderAdminAssetReportsPage } from "../pages/AdminAssetReportsPage.js";
import { openLoginDialog } from "../pages/LoginPage.js";
import { getAdminSession, logoutAdmin } from "../services/AuthService.js";

function renderApplicationShell() {
  const header = document.getElementById("app-header");
  const content = document.getElementById("app-content");
  const footer = document.getElementById("app-footer");
  if (!header || !content || !footer) {
    console.error("Struktur elemen aplikasi tidak lengkap.");
    return;
  }

  header.className = "site-header";
  header.innerHTML = `
    <div class="site-header__inner">
      <a class="site-brand" href="./" aria-label="Al-Kautsar, beranda">
        <span class="site-brand__mark" aria-hidden="true">AK</span>
        <span class="site-brand__text">
          <span class="site-brand__name">Al-Kautsar</span>
          <span class="site-brand__caption">Manajemen Aset Masjid</span>
        </span>
      </a>
      <div class="header-actions" id="header-actions"></div>
    </div>
  `;

  footer.className = "site-footer";
  footer.innerHTML = `<div class="site-footer__inner">© ${new Date().getFullYear()} Masjid Al-Kautsar · Sistem Informasi Manajemen Aset</div>`;

  renderHeaderActions();
  if (getAdminSession()) renderAdminDashboardPage();
  else renderAssetsPage();

  window.addEventListener("alkautsar:show-inventory", renderAssetsPage);
  window.addEventListener("alkautsar:show-dashboard", renderAdminDashboardPage);
  window.addEventListener("alkautsar:show-reports", renderAdminAssetReportsPage);
  window.addEventListener("alkautsar:show-add-asset", () => renderAdminAssetFormPage());
  window.addEventListener("alkautsar:edit-asset", (event) => renderAdminAssetFormPage(event.detail?.assetId));
}

function renderHeaderActions() {
  const actions = document.getElementById("header-actions");
  if (!actions) return;

  const session = getAdminSession();
  if (session) {
    const safeUsername = String(session.username).replace(/[&<>"']/g, (char) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    })[char]);
    actions.innerHTML = `
      <span class="admin-session-label">Admin: ${safeUsername}</span>
      <button class="header-tag header-tag--button" type="button" id="admin-dashboard">Dashboard</button>
      <button class="header-tag header-tag--button" type="button" id="admin-inventory">Inventaris</button>
      <button class="header-tag header-tag--button" type="button" id="admin-reports">Laporan</button>
      <button class="header-tag header-tag--button" type="button" id="admin-logout">Keluar</button>
    `;
    actions.querySelector("#admin-dashboard").addEventListener("click", renderAdminDashboardPage);
    actions.querySelector("#admin-inventory").addEventListener("click", renderAssetsPage);
    actions.querySelector("#admin-reports").addEventListener("click", renderAdminAssetReportsPage);
    actions.querySelector("#admin-logout").addEventListener("click", async (event) => {
      const button = event.currentTarget;
      button.disabled = true;
      button.textContent = "Keluar...";
      try {
        await logoutAdmin();
      } catch (error) {
        console.error("Logout Admin:", error);
        window.alert("Sesi lokal dihapus, tetapi server tidak dapat dikonfirmasi. Silakan coba lagi.");
      }
      renderHeaderActions();
      renderAssetsPage();
    });
  } else {
    actions.innerHTML = `
      <span class="header-tag">Sistem Inventaris</span>
      <button class="header-tag header-tag--button" type="button" id="admin-login">Login Admin</button>
    `;
    actions.querySelector("#admin-login").addEventListener("click", () => {
      openLoginDialog(() => {
        renderHeaderActions();
        renderAdminDashboardPage();
      });
    });
  }
}

document.addEventListener("DOMContentLoaded", renderApplicationShell);
