import { renderAssetsPage } from "../pages/AssetsPageV2.js";
import { renderAdminAssetFormPage } from "../pages/AdminAssetFormPageV2.js";
import { openLoginDialog } from "../pages/LoginPage.js";
import { getAdminSession, logoutAdmin } from "../services/AuthService.js";
import { renderAdminContentDashboard } from "../pages/AdminContentDashboard.js";

const NAV_ITEMS = [
  { id: "home", label: "Beranda", icon: "⌂", ready: false },
  { id: "agenda", label: "Agenda Kegiatan", icon: "▦", ready: false },
  { id: "news", label: "Berita dan Informasi", icon: "▤", ready: false },
  { id: "inventory", label: "Inventaris Aset", icon: "▧", ready: true },
  { id: "finance", label: "Laporan Keuangan", icon: "▥", ready: false },
  { id: "profile", label: "Profil Masjid", icon: "ⓘ", ready: false }
];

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
      <button class="menu-toggle" id="menu-toggle" type="button"
        aria-label="Buka menu navigasi" aria-controls="app-navigation" aria-expanded="false">
        <span></span><span></span><span></span>
      </button>
      <a class="site-brand" href="./" aria-label="Al-Kautsar, beranda">
        <span class="site-brand__mark" aria-hidden="true">AK</span>
        <span class="site-brand__text">
          <span class="site-brand__name">Al-Kautsar</span>
          <span class="site-brand__caption">e-Masjid</span>
        </span>
      </a>
      <div class="header-actions" id="header-actions"></div>
    </div>
  `;

  header.insertAdjacentHTML("afterend", `
    <div class="navigation-layer" id="app-navigation" aria-hidden="true">
      <button class="navigation-backdrop" id="navigation-backdrop" type="button" aria-label="Tutup menu"></button>
      <aside class="navigation-sidebar" aria-label="Menu navigasi">
        <div class="navigation-sidebar__heading">
          <div><p class="navigation-sidebar__eyebrow">e-Masjid Al-Kautsar</p><h2>Menu Utama</h2></div>
          <button class="navigation-close" id="navigation-close" type="button" aria-label="Tutup menu">&times;</button>
        </div>
        <nav class="navigation-menu" id="navigation-menu" aria-label="Menu utama"></nav>
      </aside>
    </div>
  `);

  footer.className = "site-footer";
  footer.innerHTML = `<div class="site-footer__inner">© ${new Date().getFullYear()} Masjid Al-Kautsar · e-Masjid</div>`;

  document.getElementById("menu-toggle")?.addEventListener("click", toggleNavigation);
  document.getElementById("navigation-close")?.addEventListener("click", closeNavigation);
  document.getElementById("navigation-backdrop")?.addEventListener("click", closeNavigation);
  document.addEventListener("keydown", handleNavigationKeydown);

  renderSidebarMenu();
  renderHeaderActions();
  if (getAdminSession()) renderAdminContentDashboard();
  else renderAssetsPage();

  window.addEventListener("alkautsar:show-admin-dashboard", renderAdminContentDashboard);
  window.addEventListener("alkautsar:show-inventory", renderAssetsPage);
  window.addEventListener("alkautsar:show-add-asset", () => renderAdminAssetFormPage());
  window.addEventListener("alkautsar:edit-asset", (event) => renderAdminAssetFormPage(event.detail?.assetId));
}

function renderHeaderActions() {
  const actions = document.getElementById("header-actions");
  if (!actions) return;
  const session = getAdminSession();

  if (!session) {
    actions.innerHTML = '<button class="header-tag header-tag--button" id="header-login" type="button">Login Admin</button>';
    actions.querySelector("#header-login")?.addEventListener("click", () => {
      openLoginDialog(() => {
        renderHeaderActions();
        renderSidebarMenu();
        renderAdminContentDashboard();
      });
    });
    return;
  }

  const username = String(session.username || "Admin").replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[char]);
  actions.innerHTML = `
    <span class="admin-session-label"><strong>Admin</strong> · ${username}</span>
    <button class="header-tag header-tag--button" id="header-logout" type="button">Logout</button>
  `;
  actions.querySelector("#header-logout")?.addEventListener("click", async (event) => {
    const button = event.currentTarget;
    button.disabled = true;
    button.textContent = "Logout...";
    try {
      await logoutAdmin();
    } catch (error) {
      console.error("Logout Admin:", error);
      window.alert("Sesi lokal telah diakhiri, tetapi server tidak dapat dikonfirmasi.");
    }
    renderHeaderActions();
    renderSidebarMenu();
    renderAssetsPage();
  });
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

  menu.innerHTML = NAV_ITEMS.map((item) => `
    <button class="navigation-item ${item.ready ? "is-active" : "is-upcoming"}"
      type="button" data-navigation-action="${item.id}" ${item.ready ? "" : 'disabled aria-disabled="true"'}>
      <span class="navigation-item__icon" aria-hidden="true">${item.icon}</span>
      <span>${item.label}</span>
      ${item.ready ? "" : '<small class="navigation-item__status">Segera hadir</small>'}
    </button>
  `).join("");

  menu.querySelector('[data-navigation-action="inventory"]')?.addEventListener("click", () => {
    closeNavigation();
    renderAssetsPage();
  });
}

document.addEventListener("DOMContentLoaded", renderApplicationShell);
