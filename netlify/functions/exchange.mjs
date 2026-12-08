import { getStore } from '@netlify/blobs';
import { createHandler } from '../../lib/game.mjs';
import { blobRepo } from '../../lib/blob-repo.mjs';
export default async function handler(req) {
  try {
    const store = getStore({name:'ruleta-intercambio-v2',consistency:'strong'});
    return await createHandler(blobRepo(store))(req);
  } catch (error) {
    console.error(error);
    return new Response(JSON.stringify({error:'No se pudo conectar a Netlify Blobs. Revisa el registro de la funcion.'}),{status:500,headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'}});
  }
}
