import { API_BASE_URL } from "../core/api.js";
import { getAdminSession } from "./AuthService.js";

async function postContentAction(action,payload={}) {
  const session=getAdminSession();
  if(!session?.token) throw new Error("Sesi Admin tidak tersedia. Silakan login kembali.");
  const response=await fetch(API_BASE_URL,{method:"POST",headers:{"Content-Type":"text/plain;charset=utf-8"},body:JSON.stringify({action,payload:{...payload,token:session.token}})});
  if(!response.ok) throw new Error(`Layanan API merespons HTTP ${response.status}.`);
  let result;try{result=await response.json();}catch{throw new Error("Respons server tidak dapat dibaca.");}
  if(!result||result.ok!==true) throw new Error(result?.error||"Operasi konten gagal.");
  return result.data;
}
export const listAdminContents=(filters={})=>postContentAction("adminListContents",{filters});
export const createAdminContent=(content)=>postContentAction("createContent",{content});
export const updateAdminContent=(id,content)=>postContentAction("updateContent",{id,content});
export const setAdminContentStatus=(id,status)=>postContentAction("setContentStatus",{id,status});
export const deleteAdminContent=(id)=>postContentAction("deleteContent",{id});
export const uploadAdminContentMedia=(contentType,dataUrl,fileName)=>postContentAction("uploadContentMedia",{contentType,dataUrl,fileName});
export const discardAdminContentMedia=(contentType,fileId)=>postContentAction("discardContentMedia",{contentType,fileId});
