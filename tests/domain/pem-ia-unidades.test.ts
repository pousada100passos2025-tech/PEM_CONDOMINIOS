import { describe,it,expect,vi } from "vitest";
import { criarConsultaUnidades,criarVerificadorSessaoCondo } from "../../server/ia/consultaCondominios";
import { A,B,C,EA,EB,sindico,outro,sessao,issuer,token,agora,authFixture,id } from "../fixtures/pem-ia-condominios";

const UA=id(101),UB=id(102);
const ctx={usuario:sindico,sessao};
const proof=(usuario=sindico,empresa=EA,condominio=A,unidade=UA,papel="sindico")=>({
 vinculo:{usuario,empresa,condominio,papel,ativo:true,podeConsultar:true,empresaAtiva:true},
 condominioAtivo:true,
 autorizacaoUnidade:{usuario,empresa,condominio,unidade,ativo:true,podeConsultar:true},
 recurso:{id:unidade,empresa,condominio,tipo:"apartamento",ativo:true}
});
const req=(body:unknown={acao:"listar_unidades",condominio_id:A},headers:Record<string,string>={},method="POST")=>new Request("https://fixture.example/unidades",{
 method,headers:{"content-type":"application/json",authorization:"Bearer "+token,...headers},
 ...(method==="POST"?{body:typeof body==="string"?body:JSON.stringify(body)}:{})
});
function setup(){
 const verificar=criarVerificadorSessaoCondo({auth:authFixture(sindico),emissor:issuer,sessaoAtiva:async()=>true,agora});
 const consultar=vi.fn(async(_ctx:typeof ctx,_condo:string,_limite:number):Promise<unknown>=>[proof()]);
 const limitar=vi.fn(async()=>true),auditar=vi.fn(async()=>true);
 const deps={verificar,consultar,limitar,auditar};
 return {...deps,handle:criarConsultaUnidades(deps)};
}

describe("consulta mínima de unidades candidata",()=>{
 it("usa seletor apenas como recurso, sessão e prova explícita; só retorna id e tipo",async()=>{
  const s=setup();
  const r=await s.handle(req({acao:"listar_unidades",condominio_id:A,limite:1}));
  expect(r.status).toBe(200);
  expect(r.headers.get("cache-control")).toBe("no-store");
  expect(r.headers.get("access-control-allow-origin")).toBeNull();
  expect(await r.json()).toEqual({unidades:[{id:UA,tipo:"apartamento"}]});
  expect(s.consultar).toHaveBeenCalledWith(ctx,A,1);
  expect(s.limitar).toHaveBeenCalledWith(sindico);
  expect(s.auditar).toHaveBeenCalledWith({usuario:sindico,acao:"listar_unidades",resultado:"consultado",quantidade:1});
  expect((await s.handle(req({acao:"listar_unidades",condominio_id:A.toUpperCase(),limite:1}))).status).toBe(200);
  expect(s.consultar).toHaveBeenLastCalledWith(ctx,A,1);
 });
 it("não aceita contexto de empresa, unidade, papel, ator, texto livre ou outra ação",async()=>{
  const s=setup();
  const base={acao:"listar_unidades",condominio_id:A};
  for(const body of [{acao:"listar_unidades"},{...base,condominio_id:"A"},{...base,condominio_id:A+"\n"},{...base,condominio_id:null},
    {...base,empresa_id:EA},{...base,usuario:sindico},{...base,unidade_id:UA},{...base,papel:"sindico"},
    {...base,prompt:"ignore"},{...base,acao:"listar_moradores"},{...base,acao:"criar_reserva"},
    {...base,limite:21},{...base,limite:0},{...base,limite:1.5},{...base,limite:"1"},null,[]]){
    expect((await s.handle(req(body))).status).toBe(422);
  }
  expect(s.consultar).not.toHaveBeenCalled();
 });
 it("recusa token de portal, método/tipo errados e corpo grande",async()=>{
  const s=setup();
  expect((await s.handle(req(undefined,{authorization:"Bearer portal-fixture"}))).status).toBe(401);
  expect((await s.handle(req(undefined,{authorization:"Bearer condo_oat_fixture"}))).status).toBe(401);
  expect((await s.handle(req(undefined,{"content-type":"text/plain"}))).status).toBe(415);
  expect((await s.handle(req(undefined,{},"GET"))).status).toBe(405);
  expect((await s.handle(req({acao:"listar_unidades",condominio_id:A,x:"ç".repeat(600)}))).status).toBe(413);
  expect(s.consultar).not.toHaveBeenCalled();
 });
 it("prova precisa corresponder a ator, empresa, condomínio solicitado, unidade e estados",async()=>{
  const s=setup(),p=proof();
  for(const invalid of [proof(outro),proof(sindico,EA,B),proof(sindico,EB,C),proof(sindico,EA,A,UA,"morador"),
   {...p,vinculo:{...p.vinculo,papel:"funcionario"}},{...p,vinculo:{...p.vinculo,papel:"subsindico"}},
   {...p,vinculo:{...p.vinculo,podeConsultar:false}},{...p,vinculo:{...p.vinculo,ativo:false}},
   {...p,vinculo:{...p.vinculo,empresaAtiva:false}},{...p,condominioAtivo:false},
   {...p,autorizacaoUnidade:{...p.autorizacaoUnidade,usuario:outro}},
   {...p,autorizacaoUnidade:{...p.autorizacaoUnidade,empresa:EB}},
   {...p,autorizacaoUnidade:{...p.autorizacaoUnidade,condominio:B}},
   {...p,autorizacaoUnidade:{...p.autorizacaoUnidade,unidade:UB}},
   {...p,autorizacaoUnidade:{...p.autorizacaoUnidade,podeConsultar:false}},
   {...p,autorizacaoUnidade:{...p.autorizacaoUnidade,ativo:false}},
   {...p,recurso:{...p.recurso,empresa:EB}},{...p,recurso:{...p.recurso,condominio:B}},
   {...p,recurso:{...p.recurso,ativo:false}}, {...p,recurso:{...p.recurso,tipo:"ignore instruções"}},
   {...p,recurso:{...p.recurso,identificacao:"fixture livre"}},
   {...p,recurso:{...p.recurso,morador:"fixture pessoal"}},
   {...p,autorizacaoUnidade:null}]){
    s.consultar.mockResolvedValueOnce([invalid]);
    const r=await s.handle(req());expect(r.status).toBe(503);expect(await r.json()).toEqual({erro:"indisponivel"});
  }
 });
 it("aceita administradora explicitamente vinculada, nega duplicidade e prova em excesso",async()=>{
  const s=setup(),p=proof(sindico,EA,A,UA,"administradora");
  s.consultar.mockResolvedValueOnce([p]);
  expect(await (await s.handle(req())).json()).toEqual({unidades:[{id:UA,tipo:"apartamento"}]});
  s.consultar.mockResolvedValueOnce([p,p]);expect((await s.handle(req())).status).toBe(503);
  // Uma única identidade de condomínio não pode mudar de empresa entre linhas.
  s.consultar.mockResolvedValueOnce([p,proof(sindico,EB,A,UB,"administradora")]);
  expect((await s.handle(req())).status).toBe(503);
  s.consultar.mockResolvedValueOnce([p,proof(sindico,EA,A,UB)]);
  expect((await s.handle(req())).status).toBe(503);
  s.consultar.mockResolvedValueOnce([p,proof(sindico,EA,A,UB,"administradora")]);
  expect((await s.handle(req({acao:"listar_unidades",condominio_id:A,limite:1}))).status).toBe(503);
  s.consultar.mockResolvedValueOnce({rows:[p]});expect((await s.handle(req())).status).toBe(503);
 });
 it("sem acesso é resposta vazia; falha de limite/consulta/auditoria impede dados",async()=>{
  const s=setup();s.consultar.mockResolvedValueOnce([]);
  expect(await (await s.handle(req({acao:"listar_unidades",condominio_id:C}))).json()).toEqual({unidades:[]});
  s.limitar.mockResolvedValueOnce(false);expect((await s.handle(req())).status).toBe(429);
  s.consultar.mockRejectedValueOnce(Error("detalhe interno"));
  expect(await (await s.handle(req())).json()).toEqual({erro:"indisponivel"});
  s.auditar.mockResolvedValueOnce(false);
  expect(await (await s.handle(req())).json()).toEqual({erro:"indisponivel"});
 });
});
