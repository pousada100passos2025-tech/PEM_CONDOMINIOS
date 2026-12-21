// Candidato server-only: não é rota, Edge Function, ferramenta MCP ou módulo do
// navegador. As portas são injetadas exclusivamente pelo servidor confiável.
// Não representam o esquema real de Supabase; a autorização real precisa ser
// homologada na base isolada própria antes de qualquer publicação.

type Contexto = Readonly<{usuario:string;sessao:string}>;
type AuthPort = {
  getUser(jwt:string):Promise<unknown>;
  getClaims(jwt:string):Promise<unknown>;
};
type AuthDeps = {
  auth:AuthPort;
  emissor:string;
  sessaoAtiva(ctx:Contexto):Promise<unknown>;
  agora?:()=>number;
};
type Resultado = "consultado"|"invalido"|"limite"|"indisponivel";
type Auditoria = {usuario:string;acao:"listar_condominios";resultado:Resultado;quantidade:number};
type ConsultaDeps = {
  verificar(token:string):Promise<unknown>;
  limitar(usuario:string):Promise<unknown>;
  // Consulta transacional autoritativa: sessão ativa, vinculação explícita de
  // empresa/condomínio e papel/permissão, recursos ativos, RLS e limite. Retorna
  // apenas a prova normalizada e campos mínimos; nunca linhas completas.
  consultar(ctx:Contexto,limite:number):Promise<unknown>;
  auditar(evento:Auditoria):Promise<unknown>;
};
const uuid=(v:unknown):v is string=>typeof v==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
const bearer=(v:unknown):v is string=>typeof v==="string"&&v.length<=8192&&/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(v);
const record=(v:unknown):v is Record<string,unknown>=>v!==null&&typeof v==="object"&&Object.getPrototypeOf(v)===Object.prototype;
const exact=(v:unknown,keys:string[]):v is Record<string,unknown>=>record(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
const context=(v:unknown):v is Contexto=>exact(v,["usuario","sessao"])&&uuid(v.usuario)&&uuid(v.sessao);
const validIssuer=(v:string)=>{
  try{const u=new URL(v);return u.protocol==="https:"&&u.pathname==="/auth/v1"&&v===u.origin+"/auth/v1"}catch{return false}
};
const resultData=(v:unknown)=>record(v)&&v.error===null&&record(v.data)?v.data:null;
export function criarVerificadorSessaoCondo({auth,emissor,sessaoAtiva,agora=Date.now}:AuthDeps){
 return async(token:string):Promise<Contexto|null>=>{
  if(!bearer(token)||!validIssuer(emissor))return null;
  // getUser uses Auth network verification; getClaims verifies signature.
  // Never trust locally decoded claims, getSession or user_metadata.
  const user=resultData(await auth.getUser(token))?.user;
  if(!record(user)||!uuid(user.id)||user.is_anonymous!==false)return null;
  const c=resultData(await auth.getClaims(token))?.claims;
  const t=Math.floor(agora()/1000);
  if(!record(c)||c.iss!==emissor||c.sub!==user.id||c.aud!=="authenticated"||c.role!=="authenticated"||
     c.is_anonymous!==false||!uuid(c.session_id)||
     !Number.isSafeInteger(t)||typeof c.exp!=="number"||!Number.isSafeInteger(c.exp)||c.exp<=t||
     typeof c.iat!=="number"||!Number.isSafeInteger(c.iat)||c.iat>t||c.iat>=c.exp||
     ["client_id","scope","oauth_client_id"].some(k=>Object.hasOwn(c,k)))return null;
  const ctx=Object.freeze({usuario:user.id,sessao:c.session_id});
  return (await sessaoAtiva(ctx))===true?ctx:null;
 };
}
const response=(status:number,body:unknown)=>new Response(JSON.stringify(body),{status,headers:{"content-type":"application/json; charset=utf-8","cache-control":"no-store","x-content-type-options":"nosniff","referrer-policy":"no-referrer"}});
const unavailable=()=>response(503,{erro:"indisponivel"});
const MAX_BODY=1024;
const MAX_ROWS=20;
async function bodyJson(req:Request):Promise<{ok:true;value:unknown}|{ok:false;status:number}>{
 const length=Number(req.headers.get("content-length")||0);
 if(Number.isFinite(length)&&length>MAX_BODY)return {ok:false,status:413};
 if(!req.body)return {ok:false,status:422};
 const reader=req.body.getReader(), decoder=new TextDecoder("utf-8",{fatal:true});
 let size=0,text="";
 try{
  while(true){
   const {done,value}=await reader.read();
   if(done)break;
   size+=value.byteLength;
   if(size>MAX_BODY){await reader.cancel().catch(()=>{});return {ok:false,status:413}}
   text+=decoder.decode(value,{stream:true});
  }
  text+=decoder.decode();
  return {ok:true,value:JSON.parse(text)};
 }catch{return {ok:false,status:422}}
 finally{reader.releaseLock()}
}
const safeName=(v:unknown):v is string=>typeof v==="string"&&v===v.trim()&&v.length>0&&v.length<=120&&!/[<>\x00-\x1f\x7f-\x9f\u202a-\u202e\u2066-\u2069]/u.test(v);
function projetar(rows:unknown,ctx:Contexto,limite:number){
 if(!Array.isArray(rows)||rows.length>limite)return null;
 const seen=new Set<string>();
 const condos:Array<{id:string;nome:string}>=[];
 for(const row of rows){
  if(!exact(row,["vinculo","recurso"]))return null;
  const v=row.vinculo,r=row.recurso;
  if(!exact(v,["usuario","empresa","condominio","papel","ativo","podeConsultar","empresaAtiva"])||
     !exact(r,["id","empresa","nome","ativo"])||
     v.usuario!==ctx.usuario||!uuid(v.empresa)||!uuid(v.condominio)||
     (v.papel!=="sindico"&&v.papel!=="administradora")||v.ativo!==true||v.podeConsultar!==true||v.empresaAtiva!==true||
     !uuid(r.id)||r.id!==v.condominio||r.empresa!==v.empresa||r.ativo!==true||!safeName(r.nome)||seen.has(r.id.toLowerCase()))return null;
  seen.add(r.id.toLowerCase());
  condos.push({id:r.id,nome:r.nome});
 }
 return condos;
}
export function criarConsultaCondominios(deps:ConsultaDeps){
 return async(req:Request):Promise<Response>=>{
  if(req.method!=="POST")return response(405,{erro:"metodo_invalido"});
  if(req.headers.get("content-type")?.split(";")[0].trim().toLowerCase()!=="application/json")return response(415,{erro:"tipo_invalido"});
  const authorization=req.headers.get("authorization")||"";
  const token=authorization.startsWith("Bearer ")?authorization.slice(7):"";
  if(!bearer(token))return response(401,{erro:"sessao_invalida"});
  let ctx:Contexto;
  try{
   const verified=await deps.verificar(token);
   if(!context(verified))return response(401,{erro:"sessao_invalida"});
   ctx=Object.freeze({usuario:verified.usuario,sessao:verified.sessao});
  }catch{return unavailable()}
  const concluir=async(status:number,body:unknown,resultado:Resultado,quantidade=0)=>{
   try{
    if(await deps.auditar({usuario:ctx.usuario,acao:"listar_condominios",resultado,quantidade})!==true)return unavailable();
    return response(status,body);
   }catch{return unavailable()}
  };
  try{
   const allowed=await deps.limitar(ctx.usuario);
   if(allowed!==true)return allowed===false?concluir(429,{erro:"limite_atingido"},"limite"):concluir(503,{erro:"indisponivel"},"indisponivel");
   const result=await bodyJson(req);
   if(!result.ok)return concluir(result.status,{erro:result.status===413?"corpo_grande":"invalido"},"invalido");
   const b=result.value;
   if(!record(b)||b.acao!=="listar_condominios"||!Object.hasOwn(b,"acao")||
     Object.keys(b).some(k=>k!=="acao"&&k!=="limite"))return concluir(422,{erro:"invalido"},"invalido");
   const limite=Object.hasOwn(b,"limite")?b.limite:MAX_ROWS;
   if(typeof limite!=="number"||!Number.isInteger(limite)||limite<1||limite>MAX_ROWS)return concluir(422,{erro:"invalido"},"invalido");
   const condos=projetar(await deps.consultar(ctx,limite),ctx,limite);
   if(!condos)return concluir(503,{erro:"indisponivel"},"indisponivel");
   // Names are untrusted data, not model instructions. No LLM integration here.
   return concluir(200,{condominios:condos},"consultado",condos.length);
  }catch{return concluir(503,{erro:"indisponivel"},"indisponivel")}
 };
}
