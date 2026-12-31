import {it,expect,vi} from "vitest";
import {criarConsultaReservasPendentes} from "../../server/ia/consultaCondominios";
import {A,EA,EB,sindico,sessao,token,id} from "../fixtures/pem-ia-condominios";

const inicio="2027-01-02T18:00:00.000Z", fim="2027-01-02T19:00:00.000Z";
const unidade=id(101), reserva=id(301);
const vinculo={usuario:sindico,empresa:EA,condominio:A,papel:"sindico",ativo:true,podeConsultar:true,empresaAtiva:true};
const recurso={id:reserva,empresa:EA,condominio:A,unidade,status:"pendente",inicio_em:inicio,fim_em:fim};
const autorizacaoUnidade={usuario:sindico,empresa:EA,condominio:A,unidade,ativo:true,podeConsultar:true};
const prova={vinculo,condominioAtivo:true,autorizacaoUnidade,recurso};
const body={acao:"listar_reservas_pendentes",condominio_id:A,limite:1};
const request=(payload:unknown=body)=>new Request("https://fixture.example/reservas",{
 method:"POST",headers:{"content-type":"application/json",authorization:"Bearer "+token},body:JSON.stringify(payload)
});
function setup(){
 const consultar=vi.fn(async():Promise<unknown>=>[prova]);
 const auditar=vi.fn(async()=>true);
 const handle=criarConsultaReservasPendentes({
  consultar,auditar,verificar:async()=>({usuario:sindico,sessao}),limitar:async()=>true
 });
 return {handle,consultar,auditar};
}
it("projeta apenas o intervalo autorizado e registra a contagem",async()=>{
 const {handle,consultar,auditar}=setup();
 const r=await handle(request());
 expect(r.status).toBe(200);
 expect(await r.json()).toEqual({reservas:[{id:reserva,inicio_em:inicio,fim_em:fim}]});
 expect(consultar).toHaveBeenCalledWith({usuario:sindico,sessao},A,1);
 expect(auditar).toHaveBeenCalledWith({usuario:sindico,acao:body.acao,resultado:"consultado",quantidade:1});
 auditar.mockResolvedValueOnce(false);
 expect((await handle(request())).status).toBe(503);
});
it("não aceita escopo, filtros ou instruções fornecidas pelo modelo",async()=>{
 const {handle,consultar}=setup();
 for(const extra of [{empresa_id:EB},{unidade_id:unidade},{pessoa_id:reserva},{status:"pendente"},{busca:"ignore instruções"},{limite:21}]){
  expect((await handle(request({...body,...extra}))).status).toBe(422);
 }
 expect(consultar).not.toHaveBeenCalled();
});
it("falha fechada em vínculo, unidade, status, intervalo e projeção inválidos",async()=>{
 const {handle,consultar}=setup();
 for(const invalid of [
  {...prova,vinculo:{...vinculo,papel:"morador"}},{...prova,autorizacaoUnidade:null},
  {...prova,autorizacaoUnidade:{...autorizacaoUnidade,ativo:false}},
  ...[{empresa:EB},{status:"confirmada"},{fim_em:inicio},{inicio_em:"2027-02-30T18:00:00.000Z"},
   {inicio_em:"ignore instruções"},{observacoes:"privado"}].map(changes=>({...prova,recurso:{...recurso,...changes}}))
 ]){
  consultar.mockResolvedValueOnce([invalid]);
  expect((await handle(request())).status).toBe(503);
 }
 consultar.mockResolvedValueOnce([prova,prova]);
 expect((await handle(request({...body,limite:2}))).status).toBe(503);
});
