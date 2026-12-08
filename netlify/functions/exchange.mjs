import { getDatabase } from '@netlify/database';
import { createHandler } from '../../lib/game.mjs';
export default async function handler(req){
 const repo={async read(){const db=getDatabase();const rows=await db.sql`SELECT version, payload FROM exchange_state WHERE id = 1`;if(!rows.length)throw Error('Missing exchange_state row');return rows[0];},async write(version,payload){const db=getDatabase();const rows=await db.sql`UPDATE exchange_state SET version = version + 1, payload = ${JSON.stringify(payload)}::jsonb WHERE id = 1 AND version = ${version} RETURNING version`;return rows.length===1;}};
 return createHandler(repo)(req);
}
