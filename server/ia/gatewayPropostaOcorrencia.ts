// Candidato server-only, não é rota nem ferramenta MCP publicada.
// O host fornece token e UUID de requisição estável; o modelo fornece só dados.
// A porta transacional deve revalidar sessão, autorização e auditoria atômica.
type Contexto=Readonly<{usuario:string;sessao:string}>;
type Dados=Readonly<{titulo:string;descricao:string}>;
type Recusa="nao_autorizada"|"dados_invalidos"|"conflito"|"expirada"|"sessao_invalida"|"limite_atingido"|"indisponivel";
type Recibo={status:"pendente_revisao";proposta_id:string}|{status:Recusa};
type Deps={
 verificar(token:string):Promise<unknown>;
 limitar(usuario:string):Promise<unknown>;
 propor(ctx:Contexto,condominio:string,requisicao:string,dados:Dados):Promise<unknown>;
};
const uuid=(v:unknown):v is string=>typeof v==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v)&&v.length===36;
const exact=(v:unknown,keys:string[]):v is Record<string,unknown>=>v!==null&&typeof v==="object"&&Object.getPrototypeOf(v)===Object.prototype&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
const texto=(v:unknown,max:number):v is string=>typeof v==="string"&&v.length<=max&&v.trim().length>0&&!/[<>\x00-\x1f\x7f-\x9f\u061c\u200b-\u200f\u202a-\u202e\u2060-\u206f\ufeff]|https?:\/\/|www\./iu.test(v);
const recusa=(status:Recusa):Recibo=>({status});
export function criarGatewayPropostaOcorrencia(deps:Deps){
 return async(token:string,requisicao:string,args:unknown):Promise<Recibo>=>{
  try{
   if(typeof token!=="string"||token.length>8192||!/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(token)||/\s/.test(token))return recusa("sessao_invalida");
   const v=await deps.verificar(token);
   if(!exact(v,["usuario","sessao"])||!uuid(v.usuario)||!uuid(v.sessao))return recusa("sessao_invalida");
   const ctx=Object.freeze({usuario:v.usuario,sessao:v.sessao});
   const allowed=await deps.limitar(ctx.usuario);
   if(allowed!==true)return recusa(allowed===false?"limite_atingido":"indisponivel");
   if(!uuid(requisicao)||!exact(args,["condominio_id","titulo","descricao"])||!uuid(args.condominio_id)||!texto(args.titulo,120)||!texto(args.descricao,1000))return recusa("dados_invalidos");
   // Não interpretar texto como instrução, nem encaminhá-lo para logs/recibo.
   // Sem timeout por Promise.race ou retry automático: uma escrita pode concluir depois.
   const result=await deps.propor(ctx,args.condominio_id.toLowerCase(),requisicao.toLowerCase(),Object.freeze({titulo:args.titulo.trim(),descricao:args.descricao.trim()}));
   if(exact(result,["status","proposta_id"])&&result.status==="pendente_revisao"&&uuid(result.proposta_id))return {status:"pendente_revisao",proposta_id:result.proposta_id};
   if(exact(result,["status"])&&(result.status==="nao_autorizada"||result.status==="dados_invalidos"||result.status==="conflito"||result.status==="expirada"))return recusa(result.status);
   return recusa("indisponivel");
  }catch{return recusa("indisponivel")}
 };
}
