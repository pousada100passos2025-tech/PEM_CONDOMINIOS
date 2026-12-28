import {describe,it,expect,vi} from "vitest";
import {criarConsultaCondominios} from "../../server/ia/consultaCondominios";
import {A,sindico,sessao,token,fixture} from "../fixtures/pem-ia-condominios";

function setup(){
 const deps={
  prazoEtapaMs:30,
  verificar:vi.fn(async()=>({usuario:sindico,sessao})),
  limitar:vi.fn(async()=>true),
  consultar:vi.fn(fixture().consultar),
  auditar:vi.fn(async()=>true)
 };
 return deps;
}
const never=()=>new Promise<never>(()=>{});
const req=(body:BodyInit=JSON.stringify({acao:"listar_condominios"}))=>new Request("https://fixture.example/candidate",{
 method:"POST",headers:{authorization:"Bearer "+token,"content-type":"application/json"},body,
 ...(body instanceof ReadableStream?{duplex:"half"}:{})
} as RequestInit);
const unavailable=async(r:Response)=>{expect(r.status).toBe(503);expect(await r.json()).toEqual({erro:"indisponivel"});};
describe("prazo da fronteira compartilhada de consulta",()=>{
 it("Auth pendente não alcança limite, auditoria ou dados",async()=>{
  const d=setup();d.verificar.mockImplementation(never);
  await unavailable(await criarConsultaCondominios(d)(req()));
  expect(d.limitar).not.toHaveBeenCalled();expect(d.consultar).not.toHaveBeenCalled();expect(d.auditar).not.toHaveBeenCalled();
 },500);
 it("limite pendente falha fechado, auditado uma vez, sem consultar",async()=>{
  const d=setup();d.limitar.mockImplementation(never);
  await unavailable(await criarConsultaCondominios(d)(req()));
  expect(d.consultar).not.toHaveBeenCalled();expect(d.auditar).toHaveBeenCalledTimes(1);
 },500);
 it("consulta pendente falha fechado e ignora resposta tardia",async()=>{
  const d=setup();const original=d.consultar.getMockImplementation()!;
  let release!:()=>void;const gate=new Promise<void>(r=>{release=r});
  d.consultar.mockImplementation(async(...args)=>{await gate;return original(...args)});
  await unavailable(await criarConsultaCondominios(d)(req()));
  release();await gate;
  expect(d.auditar).toHaveBeenCalledTimes(1);expect(d.auditar).toHaveBeenCalledWith({usuario:sindico,acao:"listar_condominios",resultado:"indisponivel",quantidade:0});
 },500);
 it("auditoria pendente não libera dados ou repete a auditoria",async()=>{
  const d=setup();d.auditar.mockImplementation(never);
  await unavailable(await criarConsultaCondominios(d)(req()));expect(d.auditar).toHaveBeenCalledTimes(1);
 },500);
 it("corpo incompleto expira e cancela mesmo se fonte nunca confirma cancelamento",async()=>{
  const d=setup();const cancel=vi.fn(never);
  const stream=new ReadableStream<Uint8Array>({start(c){c.enqueue(new TextEncoder().encode('{"acao":'))},cancel});
  const r=await criarConsultaCondominios(d)(req(stream));
  expect(r.status).toBe(408);expect(await r.json()).toEqual({erro:"prazo_corpo"});expect(cancel).toHaveBeenCalledTimes(1);expect(d.consultar).not.toHaveBeenCalled();
 },500);
 it("corpo acima do limite mantém 413 sem esperar cancelamento da fonte",async()=>{
  const d=setup();const cancel=vi.fn(never);
  const stream=new ReadableStream<Uint8Array>({start(c){c.enqueue(new Uint8Array(1025))},cancel});
  expect((await criarConsultaCondominios(d)(req(stream))).status).toBe(413);
  expect(cancel).toHaveBeenCalledTimes(1);expect(d.consultar).not.toHaveBeenCalled();
 },500);
 it("configuração de prazo inválida recusa criação e caminho normal preserva saída",async()=>{
  for(const prazoEtapaMs of [0,-1,5001,NaN,Infinity,1.5])expect(()=>criarConsultaCondominios({...setup(),prazoEtapaMs})).toThrow();
  const r=await criarConsultaCondominios(setup())(req());
  expect(r.status).toBe(200);expect(await r.json()).toEqual({condominios:[{id:A,nome:"Condomínio Alfa"}]});
 });
});
