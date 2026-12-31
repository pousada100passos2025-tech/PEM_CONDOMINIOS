import {it,expect,vi} from "vitest";
import {criarGatewayRevisaoOcorrencia} from "../../server/ia/gatewayRevisaoOcorrencia";
import {A,C,sindico,sessao,id} from "../fixtures/pem-ia-condominios";
const origem="https://condo.example.test", proposta=id(920);
const pedido={proposta_id:proposta,condominio_id:A};
const dados={status:"pendente_revisao",proposta_id:proposta,condominio_id:A,titulo:"Iluminação",descricao:"Verificar área comum.",categoria:"geral",prioridade:"normal"};
const headers={"origin":origem,"sec-fetch-site":"same-origin","authorization":"Bearer a.b.c","content-type":"application/json"};
const req=(body:unknown=pedido,override:Record<string,string>={},url=origem+"/revisao")=>new Request(url,{method:"POST",headers:{...headers,...override},body:JSON.stringify(body)});
const setup=()=>{
 const verificar=vi.fn(async()=>({usuario:sindico,sessao}));
 const limitar=vi.fn(async()=>true);
 const revisar=vi.fn(async():Promise<unknown>=>dados);
 return {verificar,limitar,revisar,run:criarGatewayRevisaoOcorrencia({origem,verificar,limitar,revisar})};
};
it("retorna visualização mínima só para sessão verificada e sem cache",async()=>{
 const s=setup(),r=await s.run(req());
 expect(r.status).toBe(200);expect(await r.json()).toEqual(dados);
 expect(r.headers.get("cache-control")).toBe("no-store");
 expect(r.headers.get("access-control-allow-origin")).toBeNull();
 expect(s.revisar).toHaveBeenCalledWith({usuario:sindico,sessao},proposta);
 expect(s.limitar).toHaveBeenCalledWith(sindico);
});
it("bloqueia outras origens, query, ação não POST e token inválido",async()=>{
 const s=setup();
 for(const r of [req(pedido,{origin:"https://outro.example.test"}),req(pedido,{"sec-fetch-site":"same-site"}),req(pedido,{origin:""}),req(pedido,{}, "https://outro.example.test/revisao")])expect((await s.run(r)).status).toBe(403);
 expect((await s.run(req(pedido,{},origem+"/revisao?empresa_id=x"))).status).toBe(422);
 expect((await s.run(new Request(origem+"/revisao"))).status).toBe(405);
 expect((await s.run(req(pedido,{authorization:"Bearer fake"}))).status).toBe(401);
 expect(s.revisar).not.toHaveBeenCalled();expect(s.verificar).not.toHaveBeenCalled();
});
it("nega campos extras, aprovação, corpo grande, aborto, sessão e limite",async()=>{
 const s=setup();
 for(const b of [{...pedido,empresa_id:C},{...pedido,confirmado:true},{...pedido,acao:"aprovar"},{...pedido,usuario:sindico},{...pedido,proposta_id:"bad"}])expect((await s.run(req(b))).status).toBe(422);
 expect((await s.run(req({...pedido,descricao:"x".repeat(1100)}))).status).toBe(413);
 const controller=new AbortController();controller.abort();
 expect((await s.run(new Request(origem+"/revisao",{method:"POST",headers,body:JSON.stringify(pedido),signal:controller.signal}))).status).toBe(408);
 s.verificar.mockResolvedValueOnce({usuario:"fake",sessao});
 expect((await s.run(req())).status).toBe(401);
 s.limitar.mockResolvedValueOnce(false);expect((await s.run(req())).status).toBe(429);
 expect(s.revisar).not.toHaveBeenCalled();
});
it("falha fechada para resposta ambígua, outro condomínio, texto ativo e erros",async()=>{
 const s=setup();
 for(const d of [{...dados,proposta_id:id(921)},{...dados,empresa_id:C},{...dados,descricao:"<script>"},{...dados,descricao:"https://example.test"},{...dados,prioridade:"urgente"},{...dados,descricao:"x".repeat(1001)},{status:"aprovada"},null]){
  s.revisar.mockResolvedValueOnce(d);
  expect((await s.run(req())).status).toBe(503);
 }
 s.revisar.mockResolvedValueOnce({...dados,condominio_id:C});
 expect((await s.run(req())).status).toBe(404);
 s.revisar.mockRejectedValueOnce(new Error("interno"));
 const r=await s.run(req());expect(r.status).toBe(503);expect(await r.json()).toEqual({status:"indisponivel"});
});
it("mantém recusas autoritativas e não tenta operação novamente",async()=>{
 const s=setup();
 for(const [status,http] of [["nao_encontrada",404],["expirada",409]] as const){
  s.revisar.mockResolvedValueOnce({status});
  const r=await s.run(req());expect(r.status).toBe(http);expect(await r.json()).toEqual({status});
 }
 s.revisar.mockResolvedValueOnce({status:"nao_encontrada",descricao:"interno"});
 expect((await s.run(req())).status).toBe(503);
 expect(s.revisar).toHaveBeenCalledTimes(3);
});
