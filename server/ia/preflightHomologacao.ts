// Offline, mantenedor confiável. Não participa de Auth/RLS, não monta rota.
// Os nomes abaixo são referências observadas no frontend, não esquema confirmado.
export const TABELAS_REFERENCIADAS = Object.freeze([
 "condominios","blocos","unidades","pessoas","unidade_pessoas",
 "condominio_responsaveis","veiculos","pets","areas_comuns","reservas",
 "movimentacoes_financeiras","cobrancas","comunicados","chamados","documentos"
]);
export const RPCS_REFERENCIADOS = Object.freeze([
 "bootstrap_empresa","portal_condominio_dados","portal_criar_reserva"
]);
type Tabela = {nome:string;rls:boolean;politicas:number;anonDireto:boolean};
type Rpc = {nome:string;quantidade:number;definer:boolean;anonExecuta:boolean};
type Relatorio = {
 estado:"bloqueado"|"revisao_obrigatoria";
 bloqueios:string[];
 revisoes:string[];
};
const record=(v:unknown):v is Record<string,unknown>=>v!==null&&typeof v==="object"&&Object.getPrototypeOf(v)===Object.prototype;
const exact=(v:unknown,keys:string[]):v is Record<string,unknown>=>record(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
const count=(v:unknown,min:number):v is number=>typeof v==="number"&&Number.isSafeInteger(v)&&v>=min;
const tabela=(v:unknown):v is Tabela=>exact(v,["nome","rls","politicas","anonDireto"])&&typeof v.nome==="string"&&TABELAS_REFERENCIADAS.includes(v.nome)&&typeof v.rls==="boolean"&&count(v.politicas,0)&&typeof v.anonDireto==="boolean";
const rpc=(v:unknown):v is Rpc=>exact(v,["nome","quantidade","definer","anonExecuta"])&&typeof v.nome==="string"&&RPCS_REFERENCIADOS.includes(v.nome)&&count(v.quantidade,1)&&typeof v.definer==="boolean"&&typeof v.anonExecuta==="boolean";
const unique=(xs:Array<{nome:string}>)=>new Set(xs.map(x=>x.nome)).size===xs.length;
const falhar=(codigo:string):Relatorio=>({estado:"bloqueado",bloqueios:[codigo],revisoes:[]});
export function avaliarPreflight(projetoEsperado:string,inventario:unknown):Relatorio{
 if(typeof projetoEsperado!=="string"||!projetoEsperado.trim()||!record(inventario))return falhar("inventario_invalido");
 if(inventario.projetoObservado!==projetoEsperado)return falhar("projeto_incorreto");
 if(inventario.status!=="ACTIVE_HEALTHY")return falhar("projeto_inativo");
 if(!exact(inventario,["projetoObservado","status","tabelas","rpcs"]))return falhar("inventario_invalido");
 const {tabelas,rpcs}=inventario;
 if(!Array.isArray(tabelas)||tabelas.length>TABELAS_REFERENCIADAS.length||!tabelas.every(tabela)||!unique(tabelas)||
    !Array.isArray(rpcs)||rpcs.length>RPCS_REFERENCIADOS.length||!rpcs.every(rpc)||!unique(rpcs))return falhar("inventario_invalido");
 const bloqueios:string[]=[],revisoes:string[]=[];
 for(const nome of TABELAS_REFERENCIADAS){
  const t=tabelas.find(t=>t.nome===nome);
  if(!t){bloqueios.push("tabela_ausente:"+nome);continue}
  if(!t.rls)bloqueios.push("rls_desativada:"+nome);
  if(!t.politicas)bloqueios.push("politica_ausente:"+nome);
  if(t.anonDireto)revisoes.push("grants_anon:"+nome);
 }
 for(const nome of RPCS_REFERENCIADOS){
  const r=rpcs.find(r=>r.nome===nome);
  if(!r){bloqueios.push("rpc_ausente:"+nome);continue}
  if(r.quantidade>1)revisoes.push("rpc_sobrecarga:"+nome);
  if(r.definer)revisoes.push("rpc_definer:"+nome);
  if(r.anonExecuta)revisoes.push("rpc_anon:"+nome);
 }
 // Mesmo sem bloqueios, a presença de RLS/policy não prova isolamento.
 return {estado:bloqueios.length?"bloqueado":"revisao_obrigatoria",bloqueios,revisoes};
}
