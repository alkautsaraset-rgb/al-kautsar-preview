import { listAdminContents, createAdminContent, updateAdminContent, setAdminContentStatus, deleteAdminContent, uploadAdminContentMedia, discardAdminContentMedia } from "../services/AdminContentService.js";
import { getAdminSession } from "../services/AuthService.js";

const TYPES = [
  ["ANNOUNCEMENT", "Pengumuman"],
  ["NEWS", "Berita & Informasi"],
  ["EVENT", "Agenda Kegiatan"],
  ["FRIDAY_KHATIB", "Khatib Jumat"],
  ["OTHER", "Informasi Lainnya"]
];
const typeLabel = (type) => TYPES.find(([key]) => key === type)?.[1] || type;
const esc = (value) => String(value ?? "").replace(/[&<>"']/g, (c) => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" })[c]);
const dateLabel = (value) => value ? new Date(String(value).slice(0,10)+"T00:00:00").toLocaleDateString("id-ID",{day:"numeric",month:"long",year:"numeric"}) : "-";

function formMarkup(item = null) {
  const type = item?.content_type || "ANNOUNCEMENT";
  const val = (key) => esc(item?.[key] || "");
  const event = type === "EVENT", friday = type === "FRIDAY_KHATIB";
  return `
    <dialog class="content-dialog" id="content-edit-dialog">
      <form id="content-edit-form" class="content-form">
        <header class="content-dialog__head"><div><p class="eyebrow">Dashboard Admin</p><h2>${item ? "Edit Informasi" : "Tambah Informasi"}</h2></div><button type="button" class="icon-button" data-close-content aria-label="Tutup">×</button></header>
        <div class="content-form__body">
          ${item ? `<input type="hidden" name="content_type" value="${esc(type)}">` : `<label>Jenis informasi<select name="content_type" id="content-type" required>${TYPES.map(([k,l])=>`<option value="${k}">${l}</option>`).join("")}</select></label>`}
          <div id="content-standard-fields" ${friday ? "hidden" : ""}>
            <label>Judul / nama kegiatan <input name="title" maxlength="200" value="${val("title")}" ${friday ? "" : "required"}></label>
            <label id="content-summary-field" ${event || friday ? "hidden" : ""}>Ringkasan <textarea name="summary" rows="2" maxlength="500">${val("summary")}</textarea></label>
            <label id="content-body-field" ${friday ? "hidden" : ""}>Isi / deskripsi lengkap <textarea name="body" rows="5" maxlength="10000" ${friday ? "" : "required"}>${val("body")}</textarea></label>
          </div>
          <div id="content-event-fields" ${event ? "" : "hidden"}>
            <label>Lokasi <input name="location" maxlength="200" value="${val("location")}"></label>
            <div class="content-form__row"><label>Tanggal kegiatan <input type="date" name="event_date" value="${val("event_date")}"></label><label>Mulai <input type="time" name="start_time" value="${val("start_time")}"></label><label>Selesai <input type="time" name="end_time" value="${val("end_time")}"></label></div>
          </div>
          <div id="content-friday-fields" ${friday ? "" : "hidden"}>
            <label>Tanggal Jumat <input type="date" name="friday_date" value="${val("friday_date")}"></label>
            <label>Nama khatib <input name="khatib_name" maxlength="200" value="${val("khatib_name")}"></label>
          </div>
          <label class="content-media-field">Poster / foto <span>(opsional, JPG/PNG/WEBP maks. 5 MB)</span><input type="file" name="media" accept="image/jpeg,image/png,image/webp"><small>${item?.media_file_id ? "Media saat ini tersimpan. Pilih file baru jika ingin menggantinya." : "Belum ada media terpilih."}</small></label>
          <p class="content-form__error" id="content-form-error" role="alert"></p>
        </div>
        <footer class="content-dialog__foot"><button type="button" class="button button--outline" data-close-content>Batal</button><button type="submit" class="button button--primary" id="content-save">Simpan</button></footer>
      </form>
    </dialog>`;
}

function dataUrl(file) {
  return new Promise((resolve,reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error("File media tidak dapat dibaca."));
    reader.readAsDataURL(file);
  });
}

export async function renderAdminContentDashboard() {
  const root = document.getElementById("app-content");
  if (!root) return;
  if (!getAdminSession()) {
    root.innerHTML = '<section class="error-state"><h2>Sesi Admin diperlukan</h2><p>Silakan login kembali.</p></section>';
    return;
  }
  root.className = "site-main";
  root.innerHTML = '<section class="loading-panel">Memuat Dashboard Admin...</section>';
  try {
    const contents = await listAdminContents();
    if (!getAdminSession()) throw new Error("Sesi Admin berakhir. Silakan login kembali.");
    const rows = Array.isArray(contents) ? contents : [];
    root.innerHTML = `
      <section class="page-heading"><p class="eyebrow">Area administrasi</p><h1>Dashboard Admin</h1><p>Kelola seluruh informasi publik Masjid Al-Kautsar dari satu tempat.</p></section>
      <section class="content-dashboard">
        <div class="content-dashboard__top"><div><h2>Daftar Informasi</h2><p>${rows.length} data tersimpan · Konten nonaktif tetap dapat dikelola dan diterbitkan kembali.</p></div><button class="button button--primary" id="content-add">+ Tambah Informasi</button></div>
        <div class="content-dashboard__filters"><label>Jenis <select id="content-filter-type"><option value="">Semua jenis</option>${TYPES.map(([k,l])=>`<option value="${k}">${l}</option>`).join("")}</select></label><label>Status <select id="content-filter-status"><option value="">Semua status</option><option value="PUBLISHED">Aktif / Terbit</option><option value="INACTIVE">Nonaktif</option></select></label></div>
        <div class="content-table-wrap"><table class="content-table"><thead><tr><th>Jenis</th><th>Judul / Informasi</th><th>Tanggal</th><th>Status</th><th>Aksi</th></tr></thead><tbody id="content-table-body"></tbody></table></div>
      </section>`;
    const body = root.querySelector("#content-table-body");
    const renderRows = () => {
      const t = root.querySelector("#content-filter-type").value, s = root.querySelector("#content-filter-status").value;
      const filtered = rows.filter(x => (!t || x.content_type === t) && (!s || x.status === s));
      body.innerHTML = filtered.length ? filtered.map(x => `<tr><td>${esc(typeLabel(x.content_type))}</td><td><strong>${esc(x.title || x.khatib_name || "Tanpa judul")}</strong><small>${esc(x.summary || x.location || "")}</small></td><td>${esc(dateLabel(x.event_date || x.friday_date || String(x.created_at || "").slice(0,10)))}</td><td><span class="content-status ${x.status === "PUBLISHED" ? "is-published" : "is-inactive"}">${x.status === "PUBLISHED" ? "Aktif" : "Nonaktif"}</span></td><td class="content-row-actions"><button class="button button--outline" data-edit-content="${esc(x.content_id)}">Edit</button><button class="button button--outline" data-toggle-content="${esc(x.content_id)}" data-next-status="${x.status === "PUBLISHED" ? "INACTIVE" : "PUBLISHED"}">${x.status === "PUBLISHED" ? "Nonaktifkan" : "Terbitkan"}</button><button class="button button--danger" data-delete-content="${esc(x.content_id)}">Hapus</button></td></tr>`).join("") : '<tr><td colspan="5" class="content-empty">Belum ada informasi pada pilihan ini.</td></tr>';
      body.querySelectorAll("[data-edit-content]").forEach(b=>b.addEventListener("click",()=>openForm(rows.find(x=>x.content_id===b.dataset.editContent))));
      body.querySelectorAll("[data-toggle-content]").forEach(b=>b.addEventListener("click",async()=>{b.disabled=true;try{await setAdminContentStatus(b.dataset.toggleContent,b.dataset.nextStatus);await renderAdminContentDashboard();}catch(e){alert(e.message);b.disabled=false;}}));
      body.querySelectorAll("[data-delete-content]").forEach(b=>b.addEventListener("click",async()=>{const x=rows.find(v=>v.content_id===b.dataset.deleteContent);if(!confirm(`Hapus "${x?.title || x?.khatib_name || "informasi ini"}"? Data akan disimpan sebagai soft delete.`))return;b.disabled=true;try{await deleteAdminContent(b.dataset.deleteContent);await renderAdminContentDashboard();}catch(e){alert(e.message);b.disabled=false;}}));
    };
    root.querySelector("#content-filter-type").addEventListener("change",renderRows);
    root.querySelector("#content-filter-status").addEventListener("change",renderRows);
    root.querySelector("#content-add").addEventListener("click",()=>openForm(null));
    function openForm(item) {
      document.getElementById("content-edit-dialog")?.remove();
      document.body.insertAdjacentHTML("beforeend",formMarkup(item));
      const dialog=document.getElementById("content-edit-dialog"), form=dialog.querySelector("form"), error=dialog.querySelector("#content-form-error"), save=dialog.querySelector("#content-save");
      const close=()=>dialog.close();
      dialog.querySelectorAll("[data-close-content]").forEach(b=>b.addEventListener("click",close));
      dialog.addEventListener("close",()=>dialog.remove(),{once:true});
      dialog.addEventListener("click",e=>{if(e.target===dialog)close();});
      const syncType=()=>{
        const type=form.elements.content_type.value, event=type==="EVENT", friday=type==="FRIDAY_KHATIB";
        dialog.querySelector("#content-standard-fields").hidden=friday;
        dialog.querySelector("#content-event-fields").hidden=!event;
        dialog.querySelector("#content-friday-fields").hidden=!friday;
        dialog.querySelector("#content-summary-field").hidden=event||friday;
        dialog.querySelector("#content-body-field").hidden=friday;
        form.elements.title.required=!friday;form.elements.body.required=!friday;
        form.elements.location.required=event;form.elements.event_date.required=event;form.elements.start_time.required=event;form.elements.end_time.required=event;
        form.elements.friday_date.required=friday;form.elements.khatib_name.required=friday;
      };
      form.elements.content_type?.addEventListener("change",syncType);syncType();
      form.addEventListener("submit",async e=>{
        e.preventDefault();error.textContent="";if(!form.reportValidity())return;
        const d=new FormData(form), type=String(d.get("content_type")), file=form.elements.media.files[0];
        if(file && (!/^image\/(jpeg|png|webp)$/.test(file.type)||file.size>5*1024*1024)){error.textContent="Pilih gambar JPG, PNG, atau WEBP maksimal 5 MB.";return;}
        const payload={content_type:type,title:String(d.get("title")||"").trim(),summary:String(d.get("summary")||"").trim(),body:String(d.get("body")||"").trim(),location:String(d.get("location")||"").trim(),event_date:d.get("event_date")||"",start_time:d.get("start_time")||"",end_time:d.get("end_time")||"",friday_date:d.get("friday_date")||"",khatib_name:String(d.get("khatib_name")||"").trim(),media_file_id:item?.media_file_id||""};
        save.disabled=true;save.textContent="Menyimpan...";let uploadedId="";
        try{
          if(file){const uploaded=await uploadAdminContentMedia(type,await dataUrl(file),file.name);uploadedId=uploaded?.fileId||uploaded?.file_id||uploaded?.id||"";if(!uploadedId)throw new Error("Server tidak mengembalikan ID media.");payload.media_file_id=uploadedId;}
          if(item)await updateAdminContent(item.content_id,payload);else await createAdminContent(payload);
          if(file&&item?.media_file_id)try{await discardAdminContentMedia(type,item.media_file_id);}catch(cleanError){console.warn("Media lama belum dibersihkan:",cleanError);}
          dialog.close();await renderAdminContentDashboard();
        }catch(err){if(uploadedId)try{await discardAdminContentMedia(type,uploadedId);}catch(cleanError){console.warn("Media unggahan belum dapat dibersihkan:",cleanError);}error.textContent=err.message||"Informasi gagal disimpan.";save.disabled=false;save.textContent="Simpan";}
      });
      dialog.showModal();
    }
    renderRows();
  } catch(error) {
    root.innerHTML=`<section class="error-state"><h2>Dashboard Admin belum dapat dimuat</h2><p>${esc(error.message)}</p><button class="button button--primary" id="retry-content-dashboard">Coba lagi</button></section>`;
    root.querySelector("#retry-content-dashboard")?.addEventListener("click",renderAdminContentDashboard);
  }
}
