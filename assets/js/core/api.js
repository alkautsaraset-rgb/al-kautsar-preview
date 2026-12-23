/**
 * Al-Kautsar API Service
 * Komunikasi GET publik menggunakan JSONP.
 *
 * Catatan:
 * - JSONP hanya dipakai untuk endpoint GET publik.
 * - Password dan token tidak pernah dikirim melalui URL.
 * - Operasi POST/Admin akan ditambahkan setelah kontrak doPost dan
 *   pengujian CORS browser terkonfirmasi.
 */

export const API_BASE_URL =
  "https://script.google.com/macros/s/AKfycbyXs316ssvQa3ltyjrA7A9u0Md1GL-vfiMbMinz8vkXYRJPfXOBRgjieJsJ8lhT61IZ/exec";

let callbackSequence = 0;

function jsonpRequest(action, params = {}) {
  return new Promise((resolve, reject) => {
    const callbackName = `__alkautsarJsonp_${Date.now()}_${++callbackSequence}`;
    const script = document.createElement("script");
    const url = new URL(API_BASE_URL);

    url.searchParams.set("action", action);
    url.searchParams.set("callback", callbackName);

    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    });

    let timeoutId;

    const cleanup = () => {
      window.clearTimeout(timeoutId);
      delete window[callbackName];
      script.remove();
    };

    window[callbackName] = (response) => {
      cleanup();

      if (response && response.ok === true) {
        resolve(response.data);
        return;
      }

      reject(new Error(response?.error || "Permintaan API gagal."));
    };

    script.onerror = () => {
      cleanup();
      reject(new Error("Tidak dapat terhubung ke layanan Al-Kautsar."));
    };

    timeoutId = window.setTimeout(() => {
      cleanup();
      reject(new Error("Waktu tunggu API habis. Silakan coba kembali."));
    }, 15000);

    script.src = url.toString();
    script.async = true;
    document.head.appendChild(script);
  });
}

/**
 * Mengambil konfigurasi publik, kategori, dan statistik aplikasi.
 */
export function getPublicBootstrap() {
  return jsonpRequest("publicBootstrap");
}

/**
 * Mengambil daftar aset publik.
 * Nama parameter filter dikirim apa adanya; backend menentukan filter yang dipakai.
 */
export function listAssets(filters = {}) {
  return jsonpRequest("listAssets", filters);
}
