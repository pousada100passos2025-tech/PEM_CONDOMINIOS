import {describe,it,expect} from "vitest";
import {avaliarPreflight,TABELAS_REFERENCIADAS,RPCS_REFERENCIADOS} from "../../server/ia/preflightHomologacao";
const projeto="condo-fixture";
const base=()=>({
 projetoObservado:projeto,status:"ACTIVE_HEALTHY",
 tabelas:TABELAS_REFERENCIADAS.map(nome=>({nome,rls:true,politicas:1,anonDireto:false})),
 rpcs:RPCS_REFERENCIADOS.map(nome=>({nome,quantidade:1,definer:false,anonExecuta:false}))
});
describe("pré-homologação offline de metadados",()=>{
 it("não autoriza produção nem com inventário completo",()=>{
  expect(avaliarPreflight(projeto,base())).toEqual({estado:"revisao_obrigatoria",bloqueios:[],revisoes:[]});
 });
 it("recusa projeto errado, inativo ou estado desconhecido antes de ler metadados",()=>{
  expect(avaliarPreflight(projeto,{...base(),projetoObservado:"eventos-fixture"}).bloqueios).toEqual(["projeto_incorreto"]);
  expect(avaliarPreflight(projeto,{...base(),status:"INACTIVE"}).bloqueios).toEqual(["projeto_inativo"]);
  expect(avaliarPreflight(projeto,{...base(),status:"RESTORING"}).estado).toBe("bloqueado");
 });
 it("sinaliza tabelas ausentes, RLS desligada e ausência de políticas",()=>{
  const f=base();f.tabelas=f.tabelas.filter(t=>t.nome!=="unidades");
  f.tabelas.find(t=>t.nome==="pessoas")!.rls=false;
  f.tabelas.find(t=>t.nome==="condominios")!.politicas=0;
  expect(avaliarPreflight(projeto,f).bloqueios).toEqual(expect.arrayContaining(["tabela_ausente:unidades","rls_desativada:pessoas","politica_ausente:condominios"]));
 });
 it("detecta RPC ausente e manda revisar privilégios sem assumir que liberam linhas",()=>{
  const f=base();f.rpcs=f.rpcs.filter(x=>x.nome!=="portal_criar_reserva");
  f.rpcs.find(x=>x.nome==="portal_condominio_dados")!.definer=true;
  f.rpcs.find(x=>x.nome==="portal_condominio_dados")!.anonExecuta=true;
  f.tabelas.find(x=>x.nome==="pessoas")!.anonDireto=true;
  const r=avaliarPreflight(projeto,f);
  expect(r.bloqueios).toContain("rpc_ausente:portal_criar_reserva");
  expect(r.revisoes).toEqual(expect.arrayContaining(["grants_anon:pessoas","rpc_definer:portal_condominio_dados","rpc_anon:portal_condominio_dados"]));
 });
 it("rejeita metadados malformados, duplicados, contagens negativas e campos de dados",()=>{
  for(const f of [null,{}, {...base(),tabelas:[...base().tabelas,base().tabelas[0]]}, {...base(),tabelas:[{...base().tabelas[0],politicas:-1}]},{...base(),tabelas:[{...base().tabelas[0],morador:"fixture"}]},{...base(),rpcs:[{...base().rpcs[0],quantidade:0}]}]){
   expect(avaliarPreflight(projeto,f).estado).toBe("bloqueado");
  }
 });
});
