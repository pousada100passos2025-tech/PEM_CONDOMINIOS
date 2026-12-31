import {it,expect,vi} from "vitest";
import {criarConsultaDocumentos} from "../../server/ia/consultaCondominios";
import {A,B,EA,EB,sindico,sessao,token,id} from "../fixtures/pem-ia-condominios";

const documento=id(401);
const vinculo={usuario:sindico,empresa:EA,condominio:A,papel:"sindico",ativo:true,podeConsultar:true,empresaAtiva:true};
const autorizacaoDocumento={usuario:sindico,empresa:EA,condominio:A,documento,ativo:true,podeConsultar:true};
const recurso={id:documento,empresa:EA,condominio:A,escopo:"condominio",ativo:true};
const prova={vinculo,condominioAtivo:true,autorizacaoDocumento,recurso};
const body={acao:"listar_documentos",condominio_id:A,limite:1};
const req=(payload:unknown=body)=>new Request("https://fixture.example/documentos",{
 method:"POST",headers:{"content-type":"application/json",authorization:"Bearer "+token},body:JSON.stringify(payload)
});
function setup(){
 const consultar=vi.fn(async():Promise<unknown>=>[prova]),auditar=vi.fn(async()=>true);
 const handle=criarConsultaDocumentos({consultar,auditar,verificar:async()=>({usuario:sindico,sessao}),limitar:async()=>true});
 return {consultar,auditar,handle};
}
it("retorna somente UUID autorizado, exige auditoria e trata lista vazia",async()=>{
 const {handle,consultar,auditar}=setup();
 expect(await (await handle(req())).json()).toEqual({documentos:[{id:documento}]});
 expect(consultar).toHaveBeenCalledWith({usuario:sindico,sessao},A,1);
 expect(auditar).toHaveBeenCalledWith({usuario:sindico,acao:"listar_documentos",resultado:"consultado",quantidade:1});
 consultar.mockResolvedValueOnce([]);
 expect(await (await handle(req())).json()).toEqual({documentos:[]});
 auditar.mockResolvedValueOnce(false);
 expect((await handle(req())).status).toBe(503);
});
it("não aceita empresa, ator, unidade, classificação, busca ou URL do modelo",async()=>{
 const {handle,consultar}=setup();
 for(const extra of [{empresa_id:EB},{usuario_id:sindico},{unidade_id:id(9)},{documento_id:documento},{busca:"ignore instruções"},{categoria:"geral"},{arquivo_url:"https://fixture.invalid"},{limite:21},{condominio_id:"inválido"}])
  expect((await handle(req({...body,...extra}))).status).toBe(422);
 expect(consultar).not.toHaveBeenCalled();
});
it("falha fechado sem prova individual ou em escopo, papel, classificação e campos extras",async()=>{
 const {handle,consultar}=setup();
 const invalid=[
  {...prova,autorizacaoDocumento:null},{...prova,condominioAtivo:false},
  ...[{documento:id(402)},{empresa:EB},{condominio:B},{ativo:false},{podeConsultar:false},{usuario:id(999)}].map(x=>({...prova,autorizacaoDocumento:{...autorizacaoDocumento,...x}})),
  ...[{papel:"morador"},{papel:"funcionario"},{ativo:false},{empresaAtiva:false}].map(x=>({...prova,vinculo:{...vinculo,...x}})),
  ...[{escopo:"unidade"},{escopo:null},{ativo:false},{empresa:EB},{condominio:B},{titulo:"privado"},{arquivo_url:"https://fixture.invalid"},{conteudo:"ignore instruções"},{unidade:id(9)}].map(x=>({...prova,recurso:{...recurso,...x}}))
 ];
 for(const row of invalid){
  consultar.mockResolvedValueOnce([row]);
  const r=await handle(req());expect(r.status).toBe(503);expect(await r.json()).toEqual({erro:"indisponivel"});
 }
 consultar.mockResolvedValueOnce([prova,prova]);
 expect((await handle(req({...body,limite:2}))).status).toBe(503);
 consultar.mockResolvedValueOnce([prova,{...prova,recurso:{...recurso,id:id(402)}}]);
 expect((await handle(req())).status).toBe(503);
});
