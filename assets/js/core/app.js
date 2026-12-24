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
      <button
        class="menu-toggle"
        id="menu-toggle"
        type="button"
        aria-label="Buka menu navigasi"
        aria-controls="app-navigation"
        aria-expanded="false"
      >
        <span></span><span></span><span></span>
      </button>
      <a class="site-brand" href="./" aria-label="Al-Kautsar, beranda">
        <span class="site-brand__mark" aria-hidden="true">AK</span>
        <span class="site-brand__text">
          <span class="site-brand__name">Al-Kautsar</span>
          <span class="site-brand__caption">Manajemen Aset Masjid</span>
        </span>
      </a>
    </div>
  `;

  header.insertAdjacentHTML("afterend", `
    <div class="navigation-layer" id="app-navigation" aria-hidden="true">
      <button class="navigation-backdrop" id="navigation-backdrop" type="button" aria-label="Tutup menu"></button>
      <aside class="navigation-sidebar" aria-label="Menu navigasi">
        <div class="navigation-sidebar__heading">
          <div>
            <p class="navigation-sidebar__eyebrow">Navigasi</p>
            <h2>Menu Utama</h2>
          </div>
          <button class="navigation-close" id="navigation-close" type="button" aria-label="Tutup menu">&times;</button>
        </div>
        <nav class="navigation-menu" id="navigation-menu" aria-label="Menu utama"></nav>
      </aside>
    </div>
  `);

  footer.className = "site-footer";
  footer.innerHTML = `<div class="site-footer__inner">© ${new Date().getFullYear()} Masjid Al-Kautsar · Sistem Informasi Manajemen Aset</div>`;

  document.getElementById("menu-toggle")?.addEventListener("click", toggleNavigation);
  document.getElementById("navigation-close")?.addEventListener("click", closeNavigation);
  document.getElementById("navigation-backdrop")?.addEventListener("click", closeNavigation);
  document.addEventListener("keydown", handleNavigationKeydown);

  renderSidebarMenu();
  if (getAdminSession()) renderAdminDashboardPage();
  else renderAssetsPage();

  window.addEventListener("alkautsar:show-inventory", renderAssetsPage);
  window.addEventListener("alkautsar:show-dashboard", renderAdminDashboardPage);
  window.addEventListener("alkautsar:show-reports", renderAdminAssetReportsPage);
  window.addEventListener("alkautsar:show-add-asset", () => renderAdminAssetFormPage());
  window.addEventListener("alkautsar:edit-asset", (event) => renderAdminAssetFormPage(event.detail?.assetId));
}

function toggleNavigation() {
  const layer = document.getElementById("app-navigation");
  if (layer?.classList.contains("is-open")) closeNavigation();
  else openNavigation();
}

function openNavigation() {
  const layer = document.getElementById("app-navigation");
  const toggle = document.getElementById("menu-toggle");
  if (!layer || !toggle) return;

  layer.classList.add("is-open");
  layer.setAttribute("aria-hidden", "false");
  toggle.setAttribute("aria-expanded", "true");
  toggle.setAttribute("aria-label", "Tutup menu navigasi");
  document.body.classList.add("navigation-open");
  document.getElementById("navigation-close")?.focus();
}

function closeNavigation() {
  const layer = document.getElementById("app-navigation");
  const toggle = document.getElementById("menu-toggle");
  if (!layer || !toggle) return;

  layer.classList.remove("is-open");
  layer.setAttribute("aria-hidden", "true");
  toggle.setAttribute("aria-expanded", "false");
  toggle.setAttribute("aria-label", "Buka menu navigasi");
  document.body.classList.remove("navigation-open");
}

function handleNavigationKeydown(event) {
  if (event.key === "Escape") closeNavigation();
}

function renderSidebarMenu() {
  const menu = document.getElementById("navigation-menu");
  if (!menu) return;

  const session = getAdminSession();
  if (session) {
    const safeUsername = String(session.username ?? "Admin").replace(/[&<>"']/g, (char) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    })[char]);

    menu.innerHTML = `
      <div class="navigation-user">
        <span class="navigation-user__avatar" aria-hidden="true">A</span>
        <span><strong>Admin</strong><small>${safeUsername}</small></span>
      </div>
      <button class="navigation-item" type="button" data-navigation-action="dashboard">
        <span class="navigation-item__icon" aria-hidden="true">▦</span><span>Dashboard</span>
      </button>
      <button class="navigation-item" type="button" data-navigation-action="inventory">
        <span class="navigation-item__icon" aria-hidden="true">▤</span><span>Inventaris Aset</span>
      </button>
      <button class="navigation-item" type="button" data-navigation-action="reports">
        <span class="navigation-item__icon" aria-hidden="true">▥</span><span>Laporan Aset</span>
      </button>
      <div class="navigation-menu__divider"></div>
      <button class="navigation-item navigation-item--danger" type="button" data-navigation-action="logout">
        <span class="navigation-item__icon" aria-hidden="true">↪</span><span>Keluar</span>
      </button>
    `;
  } else {
    menu.innerHTML = `
      <button class="navigation-item" type="button" data-navigation-action="inventory">
        <span class="navigation-item__icon" aria-hidden="true">▤</span><span>Inventaris Aset</span>
      </button>
      <div class="navigation-menu__divider"></div>
      <button class="navigation-item" type="button" data-navigation-action="login">
        <span class="navigation-item__icon" aria-hidden="true">⇥</span><span>Login Admin</span>
      </button>
    `;
  }

  menu.querySelectorAll("[data-navigation-action]").forEach((button) => {
    button.addEventListener("click", () => handleNavigationAction(button.dataset.navigationAction, button));
  });
}

async function handleNavigationAction(action, button) {
  closeNavigation();

  if (action === "dashboard") renderAdminDashboardPage();
  if (action === "inventory") renderAssetsPage();
  if (action === "reports") renderAdminAssetReportsPage();

  if (action === "login") {
    openLoginDialog(() => {
      renderSidebarMenu();
      renderAdminDashboardPage();
    });
  }

  if (action === "logout") {
    button.disabled = true;
    button.querySelector("span:last-child").textContent = "Keluar...";
    try {
      await logoutAdmin();
    } catch (error) {
      console.error("Logout Admin:", error);
      window.alert("Sesi lokal dihapus, tetapi server tidak dapat dikonfirmasi. Silakan coba lagi.");
    }
    renderSidebarMenu();
    renderAssetsPage();
  }
}

document.addEventListener("DOMContentLoaded", renderApplicationShell);
