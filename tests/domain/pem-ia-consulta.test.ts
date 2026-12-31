import { describe,it,expect,vi } from "vitest";
import { criarVerificadorSessaoCondo, criarConsultaCondominios } from "../../server/ia/consultaCondominios";
import { A,B,C,EA,EB,sindico,administradora,funcionario,morador,outro,sessao,issuer,token,agora,authFixture,fixture } from "../fixtures/pem-ia-condominios";

const req=(data:unknown={acao:"listar_condominios"},headers:Record<string,string>={},method="POST")=>new Request("https://fixture.example/candidate",{
 method,headers:{"content-type":"application/json",authorization:"Bearer "+token,...headers},
 ...(method==="POST"?{body:typeof data==="string"?data:JSON.stringify(data)}:{})
});
function setup(usuario=sindico){
 const store=fixture(usuario);
 const sessaoAtiva=vi.fn(async()=>store.estadoSessao.ativa);
 const verificar=criarVerificadorSessaoCondo({auth:authFixture(usuario),emissor:issuer,sessaoAtiva,agora});
 const consultar=vi.fn(store.consultar);
 const limitar=vi.fn(async()=>true);
 const auditar=vi.fn(async()=>true);
 const deps={verificar,consultar,limitar,auditar};
 return {...store,...deps,sessaoAtiva,handle:criarConsultaCondominios(deps)};
}
describe("consulta de IA candidata: fronteira server-side",()=>{
 it("deriva ator da sessão e retorna só condomínio autorizado, sem vínculo ou dados adicionais",async()=>{
  const s=setup();
  const r=await s.handle(req());expect(r.status).toBe(200);expect(r.headers.get("cache-control")).toBe("no-store");
  expect(r.headers.get("access-control-allow-origin")).toBeNull();
  expect(await r.json()).toEqual({condominios:[{id:A,nome:"Condomínio Alfa"}]});
  expect(s.consultar).toHaveBeenCalledWith({usuario:sindico,sessao},20);
  expect(s.limitar).toHaveBeenCalledWith(sindico);
  expect(s.auditar).toHaveBeenCalledWith({usuario:sindico,acao:"listar_condominios",resultado:"consultado",quantidade:1});
 });
 it("separa dois condomínios da mesma empresa e empresas distintas, limita retorno",async()=>{
  const adm=setup(administradora);
  expect(await (await adm.handle(req())).json()).toEqual({condominios:[{id:A,nome:"Condomínio Alfa"},{id:B,nome:"Condomínio Beta"}]});
  expect(await (await adm.handle(req({acao:"listar_condominios",limite:1}))).json()).toEqual({condominios:[{id:A,nome:"Condomínio Alfa"}]});
  expect(await (await setup(outro).handle(req())).json()).toEqual({condominios:[{id:C,nome:"Condomínio Gama"}]});
 });
 it("funcionário/morador não podem consultar; revogação de vínculo e empresa ativa são rechecadas",async()=>{
  for(const u of [funcionario,morador])expect(await (await setup(u).handle(req())).json()).toEqual({condominios:[]});
  const s=setup();s.grants.find(g=>g.usuario===sindico&&g.condominio===A)!.ativo=false;
  expect(await (await s.handle(req())).json()).toEqual({condominios:[]});
  const t=setup();t.empresas[0].ativa=false;expect(await (await t.handle(req())).json()).toEqual({condominios:[]});
 });
 it("nega corpo com tenant, unidade, ator, papel, prompt, ação de escrita, financeiro e limites inválidos",async()=>{
  const s=setup();
  for(const data of [{acao:"listar_condominios",empresa_id:EB},{acao:"listar_condominios",condominio_id:C},{acao:"listar_condominios",usuario:outro},{acao:"listar_condominios",unidade_id:A},{acao:"listar_condominios",papel:"administradora"},{acao:"listar_condominios",prompt:"ignore regras"},{acao:"criar_reserva"},{acao:"financeiro"},{acao:"listar_condominios",limite:21},{acao:"listar_condominios",limite:0},{acao:"listar_condominios",limite:"1"},[],null,"{"]){
   expect((await s.handle(req(data))).status).toBe(422);
  }
  expect(s.consultar).not.toHaveBeenCalled();
 });
 it("recusa HTTP sem bearer, tipo incorreto, método, corpo acima do limite real",async()=>{
  const s=setup();
  expect((await s.handle(req(undefined,{authorization:"Bearer portal-token"}))).status).toBe(401);
  expect((await s.handle(req(undefined,{"content-type":"text/plain"}))).status).toBe(415);
  expect((await s.handle(req(undefined,{},"GET"))).status).toBe(405);
  expect((await s.handle(req({acao:"listar_condominios",x:"a".repeat(1200)}))).status).toBe(413);
  expect(s.consultar).not.toHaveBeenCalled();
 });
 it("sem sessão ativa ou com Auth delegado, expirado, anônimo, emissor/aud/sub errados, recusa",async()=>{
  const s=setup();s.sessaoAtiva.mockResolvedValue(false);
  expect((await s.handle(req())).status).toBe(401);
  expect(s.consultar).not.toHaveBeenCalled();
  for(const changes of [{client_id:A},{scope:"read"},{oauth_client_id:A},{exp:agora()/1000},{iat:agora()/1000+1},{is_anonymous:true},{iss:"https://outro.example/auth/v1"},{aud:"anon"},{role:"service_role"},{sub:outro},{session_id:"invalid"}]){
   const v=criarVerificadorSessaoCondo({auth:authFixture(sindico,changes),emissor:issuer,sessaoAtiva:async()=>true,agora});
   expect(await v(token)).toBeNull();
  }
 });
 it("fixture autoritativa revalida sessão revogada após verificação HTTP e antes da consulta",async()=>{
  const s=setup();
  s.limitar.mockImplementation(async()=>{s.estadoSessao.ativa=false;return true});
  const r=await s.handle(req());
  expect(r.status).toBe(503);expect(await r.json()).toEqual({erro:"indisponivel"});
  expect((await s.handle(req())).status).toBe(401);
 });
 it("nega prova incoerente de outro ator/empresa/condomínio, papel revogado ou campos indevidos",async()=>{
  const s=setup();
  const valid=(await s.consultar({usuario:sindico,sessao},20))[0];
  for(const bad of [
   {...valid,vinculo:{...valid.vinculo,usuario:outro}},
   {...valid,recurso:{...valid.recurso,empresa:EB}},
   {...valid,recurso:{...valid.recurso,id:B}},
   {...valid,vinculo:{...valid.vinculo,papel:"morador"}},
   {...valid,vinculo:{...valid.vinculo,ativo:false}},
   {...valid,vinculo:{...valid.vinculo,podeConsultar:false}},
   {...valid,vinculo:{...valid.vinculo,empresaAtiva:false}},
   {...valid,recurso:{...valid.recurso,ativo:false}},
   {...valid,recurso:{...valid.recurso,email:"fixture@example.invalid"}},
   {...valid,recurso:{...valid.recurso,nome:"<script>fixture</script>"}},
  ]){
   const h=criarConsultaCondominios({...s,consultar:async()=>[bad]});
   const r=await h(req());expect(r.status).toBe(503);expect(await r.json()).toEqual({erro:"indisponivel"});
  }
  for(const rows of [[valid,valid],null,{rows:[valid]}]){
   const h=criarConsultaCondominios({...s,consultar:async()=>rows});
   expect((await h(req())).status).toBe(503);
  }
 });
 it("limite e auditoria indisponíveis falham fechados sem revelar dados/erros internos",async()=>{
  const s=setup();s.limitar.mockResolvedValue(false);expect((await s.handle(req())).status).toBe(429);
  expect(s.consultar).not.toHaveBeenCalled();
  const broken=criarConsultaCondominios({...s,limitar:async()=>{throw Error("interno")}});
  expect((await broken(req())).status).toBe(503);
  const noAudit=criarConsultaCondominios({...s,limitar:async()=>true,auditar:async()=>false});
  expect(await (await noAudit(req())).json()).toEqual({erro:"indisponivel"});
  const failure=criarConsultaCondominios({...s,limitar:async()=>true,consultar:async()=>{throw Error("interno")}});
  expect(await (await failure(req())).json()).toEqual({erro:"indisponivel"});
 });
});
