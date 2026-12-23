import { loginAdmin } from "../services/AuthService.js";

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[char]);
}

export function openLoginDialog(onSuccess = () => {}) {
  document.getElementById("admin-login-dialog")?.remove();

  document.body.insertAdjacentHTML("beforeend", `
    <dialog class="asset-dialog admin-login-dialog" id="admin-login-dialog" aria-labelledby="admin-login-title">
      <form class="admin-login-form" id="admin-login-form">
        <div class="asset-dialog__header">
          <div>
            <p class="eyebrow">Area terbatas</p>
            <h2 id="admin-login-title">Login Admin</h2>
          </div>
          <button class="icon-button" type="button" data-login-close aria-label="Tutup">×</button>
        </div>
        <div class="admin-login-form__body">
          <label for="admin-username">Username</label>
          <input id="admin-username" name="username" type="text" autocomplete="username" required maxlength="100">
          <label for="admin-password">Password</label>
          <input id="admin-password" name="password" type="password" autocomplete="current-password" required>
          <p class="admin-login-message" id="admin-login-message" role="alert" aria-live="polite"></p>
        </div>
        <div class="asset-dialog__footer">
          <button class="button button--outline" type="button" data-login-close>Batal</button>
          <button class="button button--primary" type="submit" id="admin-login-submit">Masuk</button>
        </div>
      </form>
    </dialog>
  `);

  const dialog = document.getElementById("admin-login-dialog");
  const form = document.getElementById("admin-login-form");
  const message = document.getElementById("admin-login-message");
  const submit = document.getElementById("admin-login-submit");

  dialog.querySelectorAll("[data-login-close]").forEach((button) =>
    button.addEventListener("click", () => dialog.close())
  );
  dialog.addEventListener("close", () => dialog.remove(), { once: true });
  dialog.addEventListener("click", (event) => {
    if (event.target === dialog) dialog.close();
  });

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    message.textContent = "";
    submit.disabled = true;
    submit.textContent = "Memeriksa...";
    const formData = new FormData(form);

    try {
      const session = await loginAdmin(
        String(formData.get("username") || "").trim(),
        String(formData.get("password") || "")
      );
      form.reset();
      dialog.close();
      onSuccess(session);
    } catch (error) {
      message.textContent = escapeHtml(error.message || "Login tidak berhasil.");
      form.elements.password.value = "";
      form.elements.password.focus();
    } finally {
      submit.disabled = false;
      submit.textContent = "Masuk";
    }
  });

  dialog.showModal();
  dialog.querySelector("#admin-username").focus();
}
