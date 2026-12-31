// Candidato server-only, não é rota ou capacidade de modelo. O host deve
// montar exclusivamente na interface humana, com a role restrita de revisão.
// Origin/Fetch Metadata protegem navegador; não provam presença humana.
import {bodyJson} from "./consultaCondominios";
type Contexto=Readonly<{usuario:string;sessao:string}>;
type Deps={
 origem:string;
 verificar(token:string):Promise<unknown>;
 limitar(usuario:string):Promise<unknown>;
 // A porta revalida ator, sessão, vínculo, empresa, condomínio, permissão,
 // expiração e auditoria na transação. Nenhum seletor confere autorização.
 revisar(ctx:Contexto,proposta:string):Promise<unknown>;
};
const uuid=(v:unknown):v is string=>typeof v==="string"&&v.length===36&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
const exact=(v:unknown,keys:string[]):v is Record<string,unknown>=>v!==null&&typeof v==="object"&&Object.getPrototypeOf(v)===Object.prototype&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
const texto=(v:unknown,max:number):v is string=>typeof v==="string"&&v.length<=max&&v.trim().length>0&&!/[<>\x00-\x1f\x7f-\x9f\u061c\u200b-\u200f\u202a-\u202e\u2060-\u206f\ufeff]|https?:\/\/|www\./iu.test(v);
const originValid=(v:string)=>{try{const u=new URL(v);return u.protocol==="https:"&&u.origin===v}catch{return false}};
const reply=(http:number,body:unknown)=>new Response(JSON.stringify(body),{status:http,headers:{"content-type":"application/json; charset=utf-8","cache-control":"no-store","x-content-type-options":"nosniff","referrer-policy":"no-referrer"}});
const fail=(http:number,status:string)=>reply(http,{status});
const unavailable=()=>fail(503,"indisponivel");
export function criarGatewayRevisaoOcorrencia(deps:Deps){
 if(!originValid(deps.origem))throw new TypeError("Origem de revisão inválida");
 return async(req:Request):Promise<Response>=>{
  try{
   if(req.method!=="POST")return fail(405,"metodo_invalido");
   const u=new URL(req.url);
   if(u.origin!==deps.origem||req.headers.get("origin")!==deps.origem||req.headers.get("sec-fetch-site")!=="same-origin")return fail(403,"origem_invalida");
   if(u.search)return fail(422,"dados_invalidos");
   if(req.headers.get("content-type")?.split(";")[0].trim().toLowerCase()!=="application/json")return fail(415,"tipo_invalido");
   const auth=req.headers.get("authorization")||"";
   const token=auth.startsWith("Bearer ")?auth.slice(7):"";
   if(token.length>8192||!/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(token)||/\s/.test(token))return fail(401,"sessao_invalida");
   if(req.signal.aborted)return fail(408,"tempo_esgotado");
   const v=await deps.verificar(token);
   if(!exact(v,["usuario","sessao"])||!uuid(v.usuario)||!uuid(v.sessao))return fail(401,"sessao_invalida");
   const ctx=Object.freeze({usuario:v.usuario,sessao:v.sessao});
   const allowed=await deps.limitar(ctx.usuario);
   if(allowed!==true)return allowed===false?fail(429,"limite_atingido"):unavailable();
   const body=await bodyJson(req,4000);
   if(!body.ok)return fail(body.status,body.status===413?"corpo_grande":body.status===408?"tempo_esgotado":"dados_invalidos");
   if(req.signal.aborted)return fail(408,"tempo_esgotado");
   const b=body.value;
   if(!exact(b,["proposta_id","condominio_id"])||!uuid(b.proposta_id)||!uuid(b.condominio_id))return fail(422,"dados_invalidos");
   const proposta=b.proposta_id.toLowerCase(), condominio=b.condominio_id.toLowerCase();
   // A auditoria pode escrever: não repetir ou usar Promise.race como rollback.
   const r=await deps.revisar(ctx,proposta);
   if(req.signal.aborted)return fail(408,"tempo_esgotado");
   if(exact(r,["status"])){
    if(r.status==="nao_encontrada")return fail(404,"nao_encontrada");
    if(r.status==="expirada")return fail(409,"expirada");
    return unavailable();
   }
   if(!exact(r,["status","proposta_id","condominio_id","titulo","descricao","categoria","prioridade"])||
    r.status!=="pendente_revisao"||!uuid(r.proposta_id)||r.proposta_id.toLowerCase()!==proposta||
    !uuid(r.condominio_id)||!texto(r.titulo,120)||!texto(r.descricao,1000)||r.categoria!=="geral"||r.prioridade!=="normal")return unavailable();
   // O condomínio vem da porta; comparar com a tela é apenas consistência.
   if(r.condominio_id.toLowerCase()!==condominio)return fail(404,"nao_encontrada");
   return reply(200,{status:"pendente_revisao",proposta_id:proposta,condominio_id:condominio,titulo:r.titulo,descricao:r.descricao,categoria:"geral",prioridade:"normal"});
  }catch{return unavailable()}
 };
}
