import { API_BASE_URL } from "../core/api.js";

const SESSION_KEY = "alkautsar_admin_session";

async function postAction(action, payload = {}) {
  const response = await fetch(API_BASE_URL, {
    method: "POST",
    headers: { "Content-Type": "text/plain;charset=utf-8" },
    body: JSON.stringify({ action, payload })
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
    throw new Error(result?.error || "Permintaan Admin gagal.");
  }

  return result.data;
}

export async function loginAdmin(username, password) {
  const data = await postAction("adminLogin", { username, password });
  if (!data?.token || !data?.expiresInSeconds) {
    throw new Error("Server tidak mengembalikan sesi Admin yang valid.");
  }

  const session = {
    token: data.token,
    username: data.username || username,
    expiresAt: Date.now() + Number(data.expiresInSeconds) * 1000
  };

  // Token disimpan hanya selama tab/sesi browser masih hidup.
  sessionStorage.setItem(SESSION_KEY, JSON.stringify(session));
  return session;
}

export function getAdminSession() {
  try {
    const raw = sessionStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const session = JSON.parse(raw);
    if (!session.token || !session.expiresAt || Date.now() >= session.expiresAt) {
      clearAdminSession();
      return null;
    }
    return session;
  } catch {
    clearAdminSession();
    return null;
  }
}

export function clearAdminSession() {
  sessionStorage.removeItem(SESSION_KEY);
}

export async function logoutAdmin() {
  const session = getAdminSession();
  if (!session) {
    clearAdminSession();
    return;
  }

  try {
    await postAction("adminLogout", { token: session.token });
  } finally {
    clearAdminSession();
  }
}
