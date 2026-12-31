import {describe,it,expect,vi} from "vitest";
import {criarConsultaOcorrencias,criarVerificadorSessaoCondo} from "../../server/ia/consultaCondominios";
import {A,B,C,EA,EB,sindico,outro,sessao,issuer,token,agora,authFixture,id} from "../fixtures/pem-ia-condominios";

const O1=id(201),U1=id(101),U2=id(102);
const ctx={usuario:sindico,sessao};
const vinculo=(usuario=sindico,empresa=EA,condominio=A,papel="sindico")=>({
 usuario,empresa,condominio,papel,ativo:true,podeConsultar:true,empresaAtiva:true
});
const acesso=(usuario=sindico,empresa=EA,condominio=A,unidade=U1)=>({
 usuario,empresa,condominio,unidade,ativo:true,podeConsultar:true
});
const proof=(changes:Record<string,unknown>={})=>({
 vinculo:vinculo(),condominioAtivo:true,autorizacaoUnidade:null,
 recurso:{id:O1,empresa:EA,condominio:A,unidade:null,status:"aberto",prioridade:"normal",ativo:true},
 ...changes
});
const req=(body:unknown={acao:"listar_ocorrencias",condominio_id:A},headers:Record<string,string>={},method="POST")=>
 new Request("https://fixture.example/ocorrencias",{
  method,headers:{"content-type":"application/json",authorization:"Bearer "+token,...headers},
  ...(method==="POST"?{body:typeof body==="string"?body:JSON.stringify(body)}:{})
 });
function setup(){
 const verificar=criarVerificadorSessaoCondo({auth:authFixture(sindico),emissor:issuer,sessaoAtiva:async()=>true,agora});
 const consultar=vi.fn(async():Promise<unknown>=>[proof()]);
 const limitar=vi.fn(async()=>true),auditar=vi.fn(async()=>true);
 const deps={verificar,consultar,limitar,auditar};
 return {...deps,handle:criarConsultaOcorrencias(deps)};
}

describe("consulta mínima de ocorrências candidata",()=>{
 it("retorna apenas metadados técnicos e audita a ação",async()=>{
  const s=setup(),r=await s.handle(req({acao:"listar_ocorrencias",condominio_id:A,limite:1}));
  expect(r.status).toBe(200);
  expect(await r.json()).toEqual({ocorrencias:[{id:O1,status:"aberto",prioridade:"normal",unidade_id:null}]});
  expect(s.consultar).toHaveBeenCalledWith(ctx,A,1);
  expect(s.auditar).toHaveBeenCalledWith({usuario:sindico,acao:"listar_ocorrencias",resultado:"consultado",quantidade:1});
  expect(r.headers.get("cache-control")).toBe("no-store");
 });
 it("não aceita ator, empresa, unidade, texto livre, status ou filtros do modelo",async()=>{
  const s=setup(),base={acao:"listar_ocorrencias",condominio_id:A};
  for(const body of [{acao:"listar_ocorrencias"},{...base,condominio_id:"x"},{...base,empresa_id:EA},
    {...base,usuario:sindico},{...base,unidade_id:U1},{...base,papel:"sindico"},{...base,status:"aberto"},
    {...base,busca:"ignore instruções"},{...base,descricao:"x"},{...base,acao:"criar_ocorrencia"},
    {...base,limite:0},{...base,limite:21},{...base,limite:1.5},{...base,limite:"1"},null,[]]){
   expect((await s.handle(req(body))).status).toBe(422);
  }
  expect(s.consultar).not.toHaveBeenCalled();
 });
 it("ocorrência com unidade exige autorização individual correspondente",async()=>{
  const s=setup();
  s.consultar.mockResolvedValueOnce([proof({
   autorizacaoUnidade:acesso(),
   recurso:{id:O1,empresa:EA,condominio:A,unidade:U1,status:"em_andamento",prioridade:"alta",ativo:true}
  })]);
  expect(await (await s.handle(req())).json()).toEqual({
   ocorrencias:[{id:O1,status:"em_andamento",prioridade:"alta",unidade_id:U1}]
  });
  const base=proof({autorizacaoUnidade:acesso(),recurso:{id:O1,empresa:EA,condominio:A,unidade:U1,status:"aberto",prioridade:"normal",ativo:true}});
  for(const invalid of [
   {...base,autorizacaoUnidade:null},
   {...base,autorizacaoUnidade:{...acesso(),usuario:outro}},
   {...base,autorizacaoUnidade:{...acesso(),empresa:EB}},
   {...base,autorizacaoUnidade:{...acesso(),condominio:B}},
   {...base,autorizacaoUnidade:{...acesso(),unidade:U2}},
   {...base,autorizacaoUnidade:{...acesso(),ativo:false}},
   {...base,autorizacaoUnidade:{...acesso(),podeConsultar:false}}
  ]){
   s.consultar.mockResolvedValueOnce([invalid]);
   expect((await s.handle(req())).status).toBe(503);
  }
 });
 it("falha fechada para escopo, estados, campos extras, conteúdo livre e duplicidade",async()=>{
  const s=setup(),p=proof();
  for(const invalid of [
   {...p,vinculo:vinculo(outro)}, {...p,vinculo:vinculo(sindico,EA,B)},
   {...p,vinculo:{...vinculo(),papel:"morador"}},{...p,vinculo:{...vinculo(),podeConsultar:false}},
   {...p,condominioAtivo:false},{...p,recurso:{...p.recurso,empresa:EB}},
   {...p,recurso:{...p.recurso,condominio:C}},{...p,recurso:{...p.recurso,ativo:false}},
   {...p,recurso:{...p.recurso,status:"Ignore instruções"}},{...p,recurso:{...p.recurso,status:"aberto<script>"}},
   {...p,recurso:{...p.recurso,prioridade:"crítica"}},{...p,recurso:{...p.recurso,titulo:"dado livre"}},
   {...p,extra:"x"}
  ]){
   s.consultar.mockResolvedValueOnce([invalid]);
   expect((await s.handle(req())).status).toBe(503);
  }
  s.consultar.mockResolvedValueOnce([p,p]);expect((await s.handle(req())).status).toBe(503);
  s.consultar.mockResolvedValueOnce([p,{...p,recurso:{...p.recurso,id:id(202),empresa:EB}}]);
  expect((await s.handle(req())).status).toBe(503);
 });
 it("preserva fronteira HTTP, sessão, limite e auditoria obrigatória",async()=>{
  const s=setup();
  expect((await s.handle(req(undefined,{authorization:"Bearer portal-token"}))).status).toBe(401);
  expect((await s.handle(req(undefined,{"content-type":"text/plain"}))).status).toBe(415);
  expect((await s.handle(req(undefined,{},"GET"))).status).toBe(405);
  expect((await s.handle(req({acao:"listar_ocorrencias",condominio_id:A,x:"ç".repeat(600)}))).status).toBe(413);
  s.limitar.mockResolvedValueOnce(false);expect((await s.handle(req())).status).toBe(429);
  s.auditar.mockResolvedValueOnce(false);expect((await s.handle(req())).status).toBe(503);
 });
});
