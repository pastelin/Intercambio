import { randomUUID, randomBytes, randomInt, scryptSync, timingSafeEqual, createHmac, createHash } from 'node:crypto';
export class GameError extends Error { constructor(message,status=400){super(message);this.status=status;} }
const fail=(message,status)=>{throw new GameError(message,status)};
const hashToken=t=>createHash('sha256').update(t).digest('hex');
const safeEqual=(a,b)=>{ const x=Buffer.from(a),y=Buffer.from(b);return x.length===y.length&&timingSafeEqual(x,y); };
function passwordHash(p,salt){return scryptSync(p,salt,32).toString('hex');}
function checkPassword(s,p){if(typeof p!=='string'||p.length>100||!safeEqual(passwordHash(p,s.salt),s.passwordHash))fail('Contraseña de administración incorrecta.',403);}
function namesFrom(input){if(!Array.isArray(input)||input.length<2||input.length>80)fail('Agrega entre 2 y 80 nombres.');const names=input.map(n=>typeof n==='string'?n.normalize('NFC').trim().replace(/\s+/g,' '):'');if(names.some(n=>!n||n.length>60))fail('Cada nombre debe tener entre 1 y 60 caracteres.');if(new Set(names.map(n=>n.toLocaleLowerCase('es'))).size!==names.length)fail('Hay nombres repetidos. Usa un apellido o inicial para distinguirlos.');return names.map(name=>({id:randomUUID(),name}));}
function newRound(s,people){return {...s,people,round:randomUUID(),secret:randomBytes(32).toString('hex'),assignments:[]};}
function active(s){return s.people.filter(p=>!s.assignments.some(a=>a.target===p.id));}
function pending(s){return s.people.filter(p=>!s.assignments.some(a=>a.giver===p.id));}
// In a complete bipartite graph minus self edges, a perfect matching exists
// whenever at least two people remain; for one, the IDs must be different.
export function canAccept(s,giver,target){if(giver===target||!pending(s).some(p=>p.id===giver)||!active(s).some(p=>p.id===target))return false;const g=pending(s).filter(p=>p.id!==giver),t=active(s).filter(p=>p.id!==target);return g.length!==1||g[0].id!==t[0].id;}
export function candidates(s,giver){return active(s).filter(p=>p.id===giver||canAccept(s,giver,p.id));}
function view(s,token){if(!s.round)return {configured:false,people:[],active:[],completed:[],mine:[]};return {configured:true,round:s.round,people:s.people,active:active(s),completed:s.assignments.map(a=>a.giver),mine:s.assignments.filter(a=>a.owner===hashToken(token)).map(a=>({giver:a.giver,target:a.target}))};}
function sign(s,data){const body=Buffer.from(JSON.stringify(data)).toString('base64url');return body+'.'+createHmac('sha256',s.secret).update(body).digest('base64url');}
function verify(s,ticket){try{if(typeof ticket!=='string'||ticket.length>2000)throw Error();const [body,sig,...rest]=ticket.split('.');if(rest.length||!body||!sig||!safeEqual(sig,createHmac('sha256',s.secret).update(body).digest('base64url')))throw Error();return JSON.parse(Buffer.from(body,'base64url').toString());}catch{fail('El giro ya no es válido. Vuelve a girar.',409);}}
export async function execute(repo,input){
 const {action,token}=input||{};if(typeof token!=='string'||!/^[a-f0-9]{64}$/.test(token))fail('Identificador de dispositivo no válido.');
 for(let attempt=0;attempt<12;attempt++){
  const {version,payload:s}=await repo.read();let next,result;
  if(action==='state')return view(s,token);
  if(action==='setup'){
   if(s.round)fail('El intercambio ya fue configurado.',409);
   if(typeof input.password!=='string'||input.password.length<8||input.password.length>100)fail('Crea una contraseña de 8 a 100 caracteres.');
   const salt=randomBytes(16).toString('hex');next=newRound({salt,passwordHash:passwordHash(input.password,salt)},namesFrom(input.names));
  }else{
   if(!s.round)fail('Primero configura el intercambio.',409);
   if(input.round!==s.round)fail('El intercambio se reinició. Actualiza e inténtalo de nuevo.',409);
   if(action==='reset'||action==='replace'){
    checkPassword(s,input.password);next=newRound(s,action==='replace'?namesFrom(input.names):s.people);
   }else if(action==='spin'){
    const giver=input.giver;if(!pending(s).some(p=>p.id===giver))fail('Esa persona ya participó o no existe.',409);
    const options=candidates(s,giver);if(!options.some(p=>p.id!==giver))fail('No hay una opción válida. Contacta al organizador.',409);
    let pool=options;
    if(input.previous&&options.length>1)pool=options.filter(p=>p.id!==input.previous);
    const target=pool[randomInt(pool.length)].id;
    return {...view(s,token),spin:{giver,target,options,ticket:sign(s,{round:s.round,giver,target,owner:hashToken(token),expires:Date.now()+15*60*1000})}};
   }else if(action==='accept'){
    const t=verify(s,input.ticket);if(t.round!==s.round||t.owner!==hashToken(token)||t.expires<Date.now())fail('El giro caducó o pertenece a otro dispositivo. Vuelve a girar.',409);
    const existing=s.assignments.find(a=>a.giver===t.giver);
    if(existing){if(existing.owner===t.owner&&existing.target===t.target)return view(s,token);fail('Esa persona ya confirmó su intercambio.',409);}
    if(t.giver===t.target)fail('No puedes elegirte a ti mismo. Vuelve a girar.',409);
    if(!canAccept(s,t.giver,t.target))fail('Ese nombre ya no está disponible para ti. Vuelve a girar.',409);
    next={...s,assignments:[...s.assignments,{giver:t.giver,target:t.target,owner:t.owner}]};
   }else fail('Acción desconocida.');
  }
  if(await repo.write(version,next))return view(next,token);
 }
 fail('Hay varios cambios simultáneos. Inténtalo nuevamente.',409);
}
export function createHandler(repo){return async req=>{
 const headers={'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'};
 const respond=(body,status=200)=>new Response(JSON.stringify(body),{status,headers});
 if(req.method!=='POST')return respond({error:'Método no permitido.'},405);
 try{if(!req.headers.get('content-type')?.includes('application/json'))return respond({error:'Formato no válido.'},415);const text=await req.text();if(text.length>20000)return respond({error:'Solicitud demasiado grande.'},413);let input;try{input=JSON.parse(text)}catch{return respond({error:'JSON inválido.'},400)};return respond(await execute(repo,input));}
 catch(e){if(e instanceof GameError)return respond({error:e.message},e.status);console.error(e);return respond({error:'No se pudo conectar al almacenamiento. Intenta de nuevo.'},500);}
};}
export function memoryRepo(){let version=0,payload={};return {async read(){return {version,payload:structuredClone(payload)}},async write(expected,next){if(expected!==version)return false;payload=structuredClone(next);version++;return true;}};}
