
import { API_BASE_URL } from "../core/api.js";
import { getAdminSession } from "./AuthService.js";

/**
 * POST khusus operasi pengelolaan aset Admin.
 */
async function postAdminAction(action, payload = {}) {
  const session = getAdminSession();

  if (!session?.token) {
    throw new Error("Sesi Admin tidak tersedia. Silakan login kembali.");
  }

  const response = await fetch(API_BASE_URL, {
    method: "POST",
    headers: {
      "Content-Type": "text/plain;charset=utf-8"
    },
    body: JSON.stringify({
      action,
      payload: {
        ...payload,
        token: session.token
      }
    })
  });

  if (!response.ok) {
    throw new Error(`Layanan API merespons HTTP ${response.status}.`);
  }

  let result;

  try {
    result = await response.json();
  } catch {
    throw new Error("Respons server tidak dapat dibaca.");
  }

  if (!result || result.ok !== true) {
    throw new Error(result?.error || "Operasi Admin gagal.");
  }

  return result.data;
}

/**
 * Membuat aset baru.
 */
export function createAdminAsset(asset) {
  return postAdminAction("createAsset", { asset });
}

/**
 * Memperbarui aset.
 */
export function updateAdminAsset(id, asset) {
  if (!id) {
    throw new Error("ID aset wajib diisi.");
  }

  return postAdminAction("updateAsset", { id, asset });
}

/**
 * Menghapus aset secara soft delete.
 */
export function deleteAdminAsset(id) {
  if (!id) {
    throw new Error("ID aset wajib diisi.");
  }

  return postAdminAction("deleteAsset", { id });
}
