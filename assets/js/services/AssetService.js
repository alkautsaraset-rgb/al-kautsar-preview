import { getPublicBootstrap, listAssets } from "../core/api.js";

export async function getInventoryData() {
  const [bootstrap, assets] = await Promise.all([
    getPublicBootstrap(),
    listAssets()
  ]);

  return {
    categories: Array.isArray(bootstrap?.categories) ? bootstrap.categories : [],
    stats: bootstrap?.stats || {},
    assets: Array.isArray(assets) ? assets : []
  };
}
