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
type Acao = "listar_condominios"|"listar_unidades"|"listar_ocorrencias"|"listar_reservas_pendentes"|"listar_documentos";
type Auditoria<A extends Acao> = {usuario:string;acao:A;resultado:Resultado;quantidade:number};
type ConsultaBaseDeps<A extends Acao> = {
  // Prazo por etapa somente de configuração confiável do servidor.
  prazoEtapaMs?:number;
  verificar(token:string):Promise<unknown>;
  limitar(usuario:string):Promise<unknown>;
  auditar(evento:Auditoria<A>):Promise<unknown>;
};
type ConsultaDeps = ConsultaBaseDeps<"listar_condominios"> & {
  // Consulta transacional autoritativa: sessão ativa, vinculação explícita de
  // empresa/condomínio e papel/permissão, recursos ativos, RLS e limite. Retorna
  // apenas a prova normalizada e campos mínimos; nunca linhas completas.
  consultar(ctx:Contexto,limite:number):Promise<unknown>;
};
type ConsultaUnidadesDeps = ConsultaBaseDeps<"listar_unidades"> & {
  // Seletor de recurso, nunca autorização. Rechecar sessão, empresa/condomínio
  // e permissão efetiva por unidade na mesma operação autoritativa.
  consultar(ctx:Contexto,condominio:string,limite:number):Promise<unknown>;
};
type ConsultaComUnidadeOpcionalDeps<A extends Acao> = ConsultaBaseDeps<A> & {
  // O recurso pode ser geral ou vinculado a uma unidade. O banco deve
  // revalidar a sessão, o condomínio e, quando houver unidade, a autorização
  // individual no mesmo snapshot. Nenhum texto livre sai dessa porta.
  consultar(ctx:Contexto,condominio:string,limite:number):Promise<unknown>;
};
const uuid=(v:unknown):v is string=>typeof v==="string"&&v.length===36&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
const bearer=(v:unknown):v is string=>typeof v==="string"&&v.length<=8192&&!/\s/.test(v)&&/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(v);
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
const PRAZO_PADRAO_MS=4000;
const PRAZO_ESGOTADO=Symbol("prazo_esgotado");
// Limita espera local, não cancela SQL/Auth/RPC subjacentes. O adaptador
// real deve impor cancelamento e deadlines próprios; não reutilizar para escrita.
async function comPrazo<T>(executar:()=>Promise<T>,ms:number):Promise<T>{
 let timer:ReturnType<typeof setTimeout>|undefined;
 try{
  return await Promise.race([
   Promise.resolve().then(executar),
   new Promise<never>((_,reject)=>{timer=setTimeout(()=>reject(PRAZO_ESGOTADO),ms)})
  ]);
 }finally{clearTimeout(timer)}
}
export async function bodyJson(req:Request,prazo:number):Promise<{ok:true;value:unknown}|{ok:false;status:number}>{
 const length=Number(req.headers.get("content-length")||0);
 if(Number.isFinite(length)&&length>MAX_BODY)return {ok:false,status:413};
 if(!req.body)return {ok:false,status:422};
 const reader=req.body.getReader(), decoder=new TextDecoder("utf-8",{fatal:true});
 let size=0,text="";
 // Cancelar é melhor esforço: a fonte pode não resolver sua promessa.
 const cancelar=()=>{void reader.cancel().catch(()=>{})};
 try{
  return await comPrazo(async()=>{
   while(true){
    const {done,value}=await reader.read();
    if(done)break;
    size+=value.byteLength;
    if(size>MAX_BODY){cancelar();return {ok:false,status:413} as const}
    text+=decoder.decode(value,{stream:true});
   }
   text+=decoder.decode();
   return {ok:true,value:JSON.parse(text)} as const;
  },prazo);
 }catch(e){cancelar();return {ok:false,status:e===PRAZO_ESGOTADO?408:422}}
 finally{reader.releaseLock()}
}
const safeName=(v:unknown):v is string=>typeof v==="string"&&v===v.trim()&&v.length>0&&v.length<=120&&!/[<>\x00-\x1f\x7f-\x9f\u202a-\u202e\u2066-\u2069]/u.test(v);
type Vinculo = {
 usuario:string;empresa:string;condominio:string;papel:"sindico"|"administradora";
 ativo:true;podeConsultar:true;empresaAtiva:true;
};
const vinculoValido=(v:unknown,ctx:Contexto):v is Vinculo=>
 exact(v,["usuario","empresa","condominio","papel","ativo","podeConsultar","empresaAtiva"])&&
 v.usuario===ctx.usuario&&uuid(v.empresa)&&uuid(v.condominio)&&
 (v.papel==="sindico"||v.papel==="administradora")&&v.ativo===true&&v.podeConsultar===true&&v.empresaAtiva===true;
function projetar(rows:unknown,ctx:Contexto,limite:number){
 if(!Array.isArray(rows)||rows.length>limite)return null;
 const seen=new Set<string>();
 const condos:Array<{id:string;nome:string}>=[];
 for(const row of rows){
  if(!exact(row,["vinculo","recurso"]))return null;
  const v=row.vinculo,r=row.recurso;
  if(!vinculoValido(v,ctx)||!exact(r,["id","empresa","nome","ativo"])||
     !uuid(r.id)||r.id!==v.condominio||r.empresa!==v.empresa||r.ativo!==true||!safeName(r.nome)||seen.has(r.id.toLowerCase()))return null;
  seen.add(r.id.toLowerCase());
  condos.push({id:r.id,nome:r.nome});
 }
 return condos;
}
// Mesmo canal de segurança, sem adicionar ações de escrita ou roteamento por prompt.
type PedidoBase={limite:number};
type Fronteira<A extends Acao,P extends PedidoBase,R>={
 acao:A;
 validar(body:unknown):P|null;
 executar(ctx:Contexto,pedido:P):Promise<R[]|null>;
 resposta(rows:R[]):unknown;
};
function criarFronteira<A extends Acao,P extends PedidoBase,R>(deps:ConsultaBaseDeps<A>,spec:Fronteira<A,P,R>){
 const prazo=deps.prazoEtapaMs===undefined?PRAZO_PADRAO_MS:deps.prazoEtapaMs;
 if(!Number.isSafeInteger(prazo)||prazo<1||prazo>5000)throw new TypeError("Prazo de consulta inválido");
 return async(req:Request):Promise<Response>=>{
  if(req.method!=="POST")return response(405,{erro:"metodo_invalido"});
  if(req.headers.get("content-type")?.split(";")[0].trim().toLowerCase()!=="application/json")return response(415,{erro:"tipo_invalido"});
  const authorization=req.headers.get("authorization")||"";
  const token=authorization.startsWith("Bearer ")?authorization.slice(7):"";
  if(!bearer(token))return response(401,{erro:"sessao_invalida"});
  let ctx:Contexto;
  try{
   const verified=await comPrazo(()=>deps.verificar(token),prazo);
   if(!context(verified))return response(401,{erro:"sessao_invalida"});
   ctx=Object.freeze({usuario:verified.usuario,sessao:verified.sessao});
  }catch{return unavailable()}
  const concluir=async(status:number,body:unknown,resultado:Resultado,quantidade=0)=>{
   try{
    if(await comPrazo(()=>deps.auditar({usuario:ctx.usuario,acao:spec.acao,resultado,quantidade}),prazo)!==true)return unavailable();
    return response(status,body);
   }catch{return unavailable()}
  };
  try{
   const allowed=await comPrazo(()=>deps.limitar(ctx.usuario),prazo);
   if(allowed!==true)return allowed===false?concluir(429,{erro:"limite_atingido"},"limite"):concluir(503,{erro:"indisponivel"},"indisponivel");
   const result=await bodyJson(req,prazo);
   if(!result.ok)return concluir(result.status,{erro:result.status===413?"corpo_grande":result.status===408?"prazo_corpo":"invalido"},"invalido");
   const pedido=spec.validar(result.value);
   if(!pedido)return concluir(422,{erro:"invalido"},"invalido");
   const rows=await comPrazo(()=>spec.executar(ctx,pedido),prazo);
   if(!rows)return concluir(503,{erro:"indisponivel"},"indisponivel");
   return concluir(200,spec.resposta(rows),"consultado",rows.length);
  }catch{return concluir(503,{erro:"indisponivel"},"indisponivel")}
 };
}


function lerLimite(b:Record<string,unknown>):number|null{
 const limite=Object.hasOwn(b,"limite")?b.limite:MAX_ROWS;
 return typeof limite==="number"&&Number.isInteger(limite)&&limite>=1&&limite<=MAX_ROWS?limite:null;
}
export function criarConsultaCondominios(deps:ConsultaDeps){
 return criarFronteira<"listar_condominios",PedidoBase,{id:string;nome:string}>(deps,{
  acao:"listar_condominios",
  validar(b){
   if(!record(b)||b.acao!=="listar_condominios"||!Object.hasOwn(b,"acao")||
      Object.keys(b).some(k=>k!=="acao"&&k!=="limite"))return null;
   const limite=lerLimite(b);
   return limite===null?null:{limite};
  },
  executar:async(ctx,pedido)=>projetar(await deps.consultar(ctx,pedido.limite),ctx,pedido.limite),
  // Names are untrusted data, not model instructions.
  resposta:condominios=>({condominios})
 });
}

const TIPOS_UNIDADE=["apartamento","casa","loja","sala"] as const;
type TipoUnidade=typeof TIPOS_UNIDADE[number];
const tipoUnidade=(v:unknown):v is TipoUnidade=>typeof v==="string"&&TIPOS_UNIDADE.some(t=>t===v);
type PedidoUnidades=PedidoBase & {condominio:string};
type UnidadeMinima={id:string;tipo:TipoUnidade};
function projetarUnidades(rows:unknown,ctx:Contexto,pedido:PedidoUnidades):UnidadeMinima[]|null{
 if(!Array.isArray(rows)||rows.length>pedido.limite)return null;
 const seen=new Set<string>(), unidades:UnidadeMinima[]=[];
 let escopo:Pick<Vinculo,"empresa"|"papel">|undefined;
 for(const row of rows){
  if(!exact(row,["vinculo","condominioAtivo","autorizacaoUnidade","recurso"])||row.condominioAtivo!==true)return null;
  const v=row.vinculo,a=row.autorizacaoUnidade,r=row.recurso;
  if(!vinculoValido(v,ctx)||v.condominio!==pedido.condominio||
     !exact(a,["usuario","empresa","condominio","unidade","ativo","podeConsultar"])||
     !exact(r,["id","empresa","condominio","tipo","ativo"])||
     a.usuario!==ctx.usuario||a.empresa!==v.empresa||a.condominio!==v.condominio||
     a.ativo!==true||a.podeConsultar!==true||!uuid(a.unidade)||
     !uuid(r.id)||r.id!==a.unidade||r.empresa!==v.empresa||r.condominio!==v.condominio||
     r.ativo!==true||!tipoUnidade(r.tipo)||seen.has(r.id.toLowerCase()))return null;
  if(escopo&&(escopo.empresa!==v.empresa||escopo.papel!==v.papel))return null;
  escopo={empresa:v.empresa,papel:v.papel};
  seen.add(r.id.toLowerCase());
  unidades.push({id:r.id,tipo:r.tipo});
 }
 return unidades;
}
export function criarConsultaUnidades(deps:ConsultaUnidadesDeps){
 return criarFronteira<"listar_unidades",PedidoUnidades,UnidadeMinima>(deps,{
  acao:"listar_unidades",
  validar(b){
   if(!record(b)||b.acao!=="listar_unidades"||!Object.hasOwn(b,"acao")||
      !Object.hasOwn(b,"condominio_id")||!uuid(b.condominio_id)||
      Object.keys(b).some(k=>k!=="acao"&&k!=="condominio_id"&&k!=="limite"))return null;
   const limite=lerLimite(b);
   return limite===null?null:{limite,condominio:b.condominio_id.toLowerCase()};
  },
  executar:async(ctx,pedido)=>projetarUnidades(await deps.consultar(ctx,pedido.condominio,pedido.limite),ctx,pedido),
  // Não retornar identificação livre, bloco, nomes ou dados dos residentes.
  resposta:unidades=>({unidades})
 });
}

const PRIORIDADES=["baixa","normal","alta","urgente"] as const;
type Prioridade=typeof PRIORIDADES[number];
const prioridade=(v:unknown):v is Prioridade=>typeof v==="string"&&PRIORIDADES.some(p=>p===v);
const estadoTecnico=(v:unknown):v is string=>
 typeof v==="string"&&v.length>=1&&v.length<=32&&/^[a-z0-9_-]+$/.test(v);
type PedidoOcorrencias=PedidoBase & {condominio:string};
type OcorrenciaMinima={id:string;status:string;prioridade:Prioridade;unidade_id:string|null};
function unidadeOpcionalAutorizada(a:unknown,unidade:unknown,v:Vinculo,ctx:Contexto):boolean{
 if(unidade===null)return a===null;
 return uuid(unidade)&&exact(a,["usuario","empresa","condominio","unidade","ativo","podeConsultar"])&&
  a.usuario===ctx.usuario&&a.empresa===v.empresa&&a.condominio===v.condominio&&
  a.unidade===unidade&&a.ativo===true&&a.podeConsultar===true;
}
function projetarOcorrencias(rows:unknown,ctx:Contexto,pedido:PedidoOcorrencias):OcorrenciaMinima[]|null{
 if(!Array.isArray(rows)||rows.length>pedido.limite)return null;
 const seen=new Set<string>(), ocorrencias:OcorrenciaMinima[]=[];
 let escopo:Pick<Vinculo,"empresa"|"papel">|undefined;
 for(const row of rows){
  if(!exact(row,["vinculo","condominioAtivo","autorizacaoUnidade","recurso"])||row.condominioAtivo!==true)return null;
  const v=row.vinculo,a=row.autorizacaoUnidade,r=row.recurso;
  if(!vinculoValido(v,ctx)||v.condominio!==pedido.condominio||
     !exact(r,["id","empresa","condominio","unidade","status","prioridade","ativo"])||
     !uuid(r.id)||r.empresa!==v.empresa||r.condominio!==v.condominio||r.ativo!==true||
     !estadoTecnico(r.status)||!prioridade(r.prioridade)||seen.has(r.id.toLowerCase()))return null;
  if((r.unidade!==null&&!uuid(r.unidade))||!unidadeOpcionalAutorizada(a,r.unidade,v,ctx))return null;
  if(escopo&&(escopo.empresa!==v.empresa||escopo.papel!==v.papel))return null;
  escopo={empresa:v.empresa,papel:v.papel};
  seen.add(r.id.toLowerCase());
  ocorrencias.push({id:r.id,status:r.status,prioridade:r.prioridade,unidade_id:r.unidade});
 }
 return ocorrencias;
}
export function criarConsultaOcorrencias(deps:ConsultaComUnidadeOpcionalDeps<"listar_ocorrencias">){
 return criarFronteira<"listar_ocorrencias",PedidoOcorrencias,OcorrenciaMinima>(deps,{
  acao:"listar_ocorrencias",
  validar(b){
   if(!record(b)||b.acao!=="listar_ocorrencias"||!Object.hasOwn(b,"acao")||
      !Object.hasOwn(b,"condominio_id")||!uuid(b.condominio_id)||
      Object.keys(b).some(k=>k!=="acao"&&k!=="condominio_id"&&k!=="limite"))return null;
   const limite=lerLimite(b);
   return limite===null?null:{limite,condominio:b.condominio_id.toLowerCase()};
  },
  executar:async(ctx,pedido)=>projetarOcorrencias(await deps.consultar(ctx,pedido.condominio,pedido.limite),ctx,pedido),
  resposta:ocorrencias=>({ocorrencias})
 });
}

type ReservaMinima={id:string;inicio_em:string;fim_em:string};
function instanteUtc(v:unknown):v is string{
 if(typeof v!=="string"||v.length!==24||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(v))return false;
 const ms=Date.parse(v);
 return Number.isFinite(ms)&&new Date(ms).toISOString()===v;
}
function projetarReservasPendentes(rows:unknown,ctx:Contexto,pedido:PedidoUnidades):ReservaMinima[]|null{
 if(!Array.isArray(rows)||rows.length>pedido.limite)return null;
 const reservas:ReservaMinima[]=[], vistos=new Set<string>();
 let escopo:Pick<Vinculo,"empresa"|"papel">|undefined;
 for(const row of rows){
  if(!exact(row,["vinculo","condominioAtivo","autorizacaoUnidade","recurso"])||row.condominioAtivo!==true)return null;
  const v=row.vinculo,r=row.recurso;
  if(!vinculoValido(v,ctx)||v.condominio!==pedido.condominio||
     !exact(r,["id","empresa","condominio","unidade","status","inicio_em","fim_em"])||
     !uuid(r.id)||r.empresa!==v.empresa||r.condominio!==v.condominio||r.status!=="pendente"||
     !unidadeOpcionalAutorizada(row.autorizacaoUnidade,r.unidade,v,ctx)||
     !instanteUtc(r.inicio_em)||!instanteUtc(r.fim_em)||r.inicio_em>=r.fim_em)return null;
  if(escopo&&(escopo.empresa!==v.empresa||escopo.papel!==v.papel))return null;
  escopo={empresa:v.empresa,papel:v.papel};
  const id=r.id.toLowerCase();
  if(vistos.has(id))return null;
  vistos.add(id);
  reservas.push({id,inicio_em:r.inicio_em,fim_em:r.fim_em});
 }
 return reservas;
}
export function criarConsultaReservasPendentes(deps:ConsultaComUnidadeOpcionalDeps<"listar_reservas_pendentes">){
 const acao="listar_reservas_pendentes";
 return criarFronteira<typeof acao,PedidoUnidades,ReservaMinima>(deps,{
  acao,
  validar(b){
   if(!record(b)||b.acao!==acao||!Object.hasOwn(b,"acao")||
      !Object.hasOwn(b,"condominio_id")||!uuid(b.condominio_id)||
      Object.keys(b).some(k=>k!=="acao"&&k!=="condominio_id"&&k!=="limite"))return null;
   const limite=lerLimite(b);
   return limite===null?null:{limite,condominio:b.condominio_id.toLowerCase()};
  },
  executar:async(ctx,pedido)=>projetarReservasPendentes(await deps.consultar(ctx,pedido.condominio,pedido.limite),ctx,pedido),
  resposta:reservas=>({reservas})
 });
}

// Candidato de documentos: escopo geral comprovado, autorização específica
// e projeção só de UUID. Não inferir permissão da ausência de unidade na UI.
type DocumentoMinimo={id:string};
function projetarDocumentos(rows:unknown,ctx:Contexto,pedido:PedidoUnidades):DocumentoMinimo[]|null{
 if(!Array.isArray(rows)||rows.length>pedido.limite)return null;
 const documentos:DocumentoMinimo[]=[], vistos=new Set<string>();
 let escopo:Pick<Vinculo,"empresa"|"papel">|undefined;
 for(const row of rows){
  if(!exact(row,["vinculo","condominioAtivo","autorizacaoDocumento","recurso"])||row.condominioAtivo!==true)return null;
  const v=row.vinculo,r=row.recurso,a=row.autorizacaoDocumento;
  if(!vinculoValido(v,ctx)||v.condominio!==pedido.condominio||
     !exact(r,["id","empresa","condominio","escopo","ativo"])||
     !uuid(r.id)||r.empresa!==v.empresa||r.condominio!==v.condominio||
     r.escopo!=="condominio"||r.ativo!==true||
     !exact(a,["usuario","empresa","condominio","documento","ativo","podeConsultar"])||
     a.usuario!==ctx.usuario||a.empresa!==v.empresa||a.condominio!==v.condominio||
     a.documento!==r.id||a.ativo!==true||a.podeConsultar!==true)return null;
  if(escopo&&(escopo.empresa!==v.empresa||escopo.papel!==v.papel))return null;
  escopo={empresa:v.empresa,papel:v.papel};
  const id=r.id.toLowerCase();
  if(vistos.has(id))return null;
  vistos.add(id);
  documentos.push({id});
 }
 return documentos;
}
export function criarConsultaDocumentos(deps:ConsultaBaseDeps<"listar_documentos"> & {
 // Porta deve confirmar autorização específica e escopo geral de cada
 // documento sob RLS, na mesma operação da revalidação de sessão/vínculo.
 // Não retorna título, URL, conteúdo, pessoa, unidade ou observações.
 consultar(ctx:Contexto,condominio:string,limite:number):Promise<unknown>;
}){
 const acao="listar_documentos";
 return criarFronteira<typeof acao,PedidoUnidades,DocumentoMinimo>(deps,{
  acao,
  validar(b){
   if(!record(b)||b.acao!==acao||!Object.hasOwn(b,"acao")||
      !Object.hasOwn(b,"condominio_id")||!uuid(b.condominio_id)||
      Object.keys(b).some(k=>k!=="acao"&&k!=="condominio_id"&&k!=="limite"))return null;
   const limite=lerLimite(b);
   return limite===null?null:{limite,condominio:b.condominio_id.toLowerCase()};
  },
  executar:async(ctx,pedido)=>projetarDocumentos(await deps.consultar(ctx,pedido.condominio,pedido.limite),ctx,pedido),
  resposta:documentos=>({documentos})
 });
}
