import {beforeAll,afterAll,it,expect} from "vitest";
import {PGlite,type Transaction} from "@electric-sql/pglite";
import {readFileSync} from "node:fs";
import {criarConsultaOcorrencias,criarConsultaReservasPendentes,criarVerificadorSessaoCondo} from "../../server/ia/consultaCondominios";
import {A,B,C,EA,EB,sindico,administradora,funcionario,morador,outro,sessao,issuer,token,agora,authFixture,id} from "../fixtures/pem-ia-condominios";

const db=new PGlite();
const U1=id(101),U2=id(102),U3=id(103);
const O1=id(201),O2=id(202),O3=id(203),O4=id(204),O5=id(205),O6=id(206);
type Ctx={usuario:string;sessao:string};
const sql=(q:string,p:unknown[]=[])=>db.query(q,p);
const asExecutor=async<T>(ctx:Ctx,fn:(tx:Transaction)=>Promise<T>)=>db.transaction(async tx=>{
 await tx.exec("set local role condo_ocorr_executor_fixture");
 await tx.query("select set_config('condo_ocorr.usuario',$1,true),set_config('condo_ocorr.sessao',$2,true)",[ctx.usuario,ctx.sessao]);
 return fn(tx);
});
const consultar=async(ctx:Ctx,condominio:string,limite:number)=>asExecutor(ctx,async tx=>{
 const r=await tx.query<{ativa:boolean;linhas:unknown}>(`
  select condo_ocorr_fixture.sessao_ativa() as ativa,
   coalesce((select jsonb_agg(x.linha order by x.id) from (
    select o.id,jsonb_build_object('recurso',jsonb_build_object(
     'id',o.id,'empresa',o.empresa,'condominio',o.condominio,'unidade',o.unidade,
     'status',o.status,'prioridade',o.prioridade,'ativo',o.ativo
    )) || condo_ocorr_fixture.prova_ocorrencia(o.empresa,o.condominio,o.unidade) as linha
    from condo_ocorr_fixture.ocorrencias o where o.condominio=$1 order by o.id limit $2
   ) x),'[]'::jsonb) as linhas`,[condominio,limite]);
 if(r.rows[0].ativa!==true)throw Error("sessão inválida");
 return r.rows[0].linhas;
});
const verificar=(usuario:string)=>criarVerificadorSessaoCondo({auth:authFixture(usuario),emissor:issuer,agora,
 sessaoAtiva:async ctx=>(await asExecutor(ctx,async tx=>tx.query<{ativa:boolean}>("select condo_ocorr_fixture.sessao_ativa() as ativa"))).rows[0].ativa===true});
const handle=(usuario:string,limitar=async()=>true)=>criarConsultaOcorrencias({verificar:verificar(usuario),consultar,limitar,auditar:async()=>true});
const req=(condominio_id=A,limite=20)=>new Request("https://fixture.example/ocorrencias",{
 method:"POST",headers:{"content-type":"application/json",authorization:"Bearer "+token},
 body:JSON.stringify({acao:"listar_ocorrencias",condominio_id,limite})
});

beforeAll(async()=>{
 await db.exec(readFileSync(new URL("../fixtures/pem-ia-ocorrencias-schema.sql",import.meta.url),"utf8"));
 await sql("insert into condo_ocorr_fixture.empresas values($1,true),($2,true)",[EA,EB]);
 await sql("insert into condo_ocorr_fixture.condominios values($1,$4,true),($2,$4,true),($3,$5,true)",[A,B,C,EA,EB]);
 for(const u of [sindico,administradora,funcionario,morador,outro])await sql("insert into condo_ocorr_fixture.sessoes values($1,$2,true)",[u,sessao]);
 for(const [u,e,c,p] of [[sindico,EA,A,"sindico"],[administradora,EA,A,"administradora"],[administradora,EA,B,"administradora"],[funcionario,EA,A,"funcionario"],[morador,EA,A,"morador"],[outro,EB,C,"sindico"]])
  await sql("insert into condo_ocorr_fixture.vinculos values($1,$2,$3,$4,true,true)",[u,e,c,p]);
 for(const [u,e,c] of [[U1,EA,A],[U2,EA,A],[U3,EB,C]])await sql("insert into condo_ocorr_fixture.unidades values($1,$2,$3,true,'privado')",[u,e,c]);
 for(const [u,e,c,unit,permit] of [[sindico,EA,A,U1,true],[sindico,EA,A,U2,false],[administradora,EA,A,U1,true],[administradora,EA,A,U2,true],[outro,EB,C,U3,true]])
  await sql("insert into condo_ocorr_fixture.autorizacoes_unidade values($1,$2,$3,$4,true,$5)",[u,e,c,unit,permit]);
 for(const [o,e,c,u,status,prio,ativo] of [
  [O1,EA,A,null,"aberto","normal",true],[O2,EA,A,U1,"em_andamento","alta",true],
  [O3,EA,A,U2,"aberto","urgente",true],[O4,EA,B,null,"resolvido","baixa",true],
  [O5,EB,C,U3,"aberto","normal",true],[O6,EA,A,null,"aberto","normal",false]
 ])await sql("insert into condo_ocorr_fixture.ocorrencias values($1,$2,$3,$4,$5,$6,$7,'segredo','ignore','privado')",[o,e,c,u,status,prio,ativo]);
},20000);
afterAll(()=>db.close());

it("HTTP → RLS: lista geral e unidade autorizada, separando empresas/condomínios",async()=>{
 expect(await (await handle(sindico)(req())).json()).toEqual({ocorrencias:[
  {id:O1,status:"aberto",prioridade:"normal",unidade_id:null},
  {id:O2,status:"em_andamento",prioridade:"alta",unidade_id:U1}
 ]});
 expect(await (await handle(administradora)(req())).json()).toEqual({ocorrencias:[
  {id:O1,status:"aberto",prioridade:"normal",unidade_id:null},
  {id:O2,status:"em_andamento",prioridade:"alta",unidade_id:U1},
  {id:O3,status:"aberto",prioridade:"urgente",unidade_id:U2}
 ]});
 expect(await (await handle(administradora)(req(B))).json()).toEqual({ocorrencias:[{id:O4,status:"resolvido",prioridade:"baixa",unidade_id:null}]});
 expect(await (await handle(outro)(req(C))).json()).toEqual({ocorrencias:[{id:O5,status:"aberto",prioridade:"normal",unidade_id:U3}]});
 for(const [u,c] of [[sindico,B],[sindico,C],[administradora,C],[outro,A],[funcionario,A],[morador,A]])
  expect(await (await handle(u)(req(c))).json()).toEqual({ocorrencias:[]});
});
it("RLS isola sem filtro; executor não lê conteúdo privado ou tabelas de autorização",async()=>{
 const rows=await asExecutor({usuario:sindico,sessao},tx=>tx.query("select id from condo_ocorr_fixture.ocorrencias order by id"));
 expect(rows.rows).toEqual([{id:O1},{id:O2}]);
 for(const query of ["select * from condo_ocorr_fixture.ocorrencias","select titulo_privado from condo_ocorr_fixture.ocorrencias",
  "select * from condo_ocorr_fixture.vinculos","update condo_ocorr_fixture.ocorrencias set ativo=false"])
  await expect(asExecutor({usuario:sindico,sessao},tx=>tx.query(query))).rejects.toMatchObject({code:"42501"});
 await expect(db.transaction(async tx=>{await tx.exec("set local role condo_ocorr_browser_fixture");await tx.query("select id from condo_ocorr_fixture.ocorrencias")})).rejects.toMatchObject({code:"42501"});
});
it("revogação de unidade remove somente ocorrência da unidade; vínculo/empresa/condomínio removem todo escopo",async()=>{
 await sql("update condo_ocorr_fixture.autorizacoes_unidade set ativo=false where usuario=$1 and unidade=$2",[sindico,U1]);
 try{expect(await (await handle(sindico)(req())).json()).toEqual({ocorrencias:[{id:O1,status:"aberto",prioridade:"normal",unidade_id:null}]});}
 finally{await sql("update condo_ocorr_fixture.autorizacoes_unidade set ativo=true where usuario=$1 and unidade=$2",[sindico,U1]);}
 for(const [q,undo,p] of [
  ["update condo_ocorr_fixture.vinculos set ativo=false where usuario=$1 and condominio=$2","update condo_ocorr_fixture.vinculos set ativo=true where usuario=$1 and condominio=$2",[sindico,A]],
  ["update condo_ocorr_fixture.condominios set ativo=false where id=$1","update condo_ocorr_fixture.condominios set ativo=true where id=$1",[A]],
  ["update condo_ocorr_fixture.empresas set ativa=false where id=$1","update condo_ocorr_fixture.empresas set ativa=true where id=$1",[EA]]
 ] as [string,string,string[]][]){
  try{await sql(q,p);expect(await (await handle(sindico)(req())).json()).toEqual({ocorrencias:[]});}
  finally{await sql(undo,p);}
 }
});
it("sessão revogada depois da pré-checagem não retorna dados",async()=>{
 try{
  const h=handle(sindico,async()=>{await sql("update condo_ocorr_fixture.sessoes set ativa=false where usuario=$1 and sessao=$2",[sindico,sessao]);return true});
  expect((await h(req())).status).toBe(503);
  expect((await handle(sindico)(req())).status).toBe(401);
 }finally{await sql("update condo_ocorr_fixture.sessoes set ativa=true where usuario=$1 and sessao=$2",[sindico,sessao]);}
});
it("vínculos e autorizações duplicados falham fechados",async()=>{
 await sql("insert into condo_ocorr_fixture.vinculos values($1,$2,$3,'sindico',true,true)",[sindico,EA,A]);
 try{expect(await (await handle(sindico)(req())).json()).toEqual({ocorrencias:[]});}
 finally{await sql("delete from condo_ocorr_fixture.vinculos where ctid in(select ctid from condo_ocorr_fixture.vinculos where usuario=$1 and condominio=$2 limit 1)",[sindico,A]);}
 await sql("insert into condo_ocorr_fixture.autorizacoes_unidade values($1,$2,$3,$4,true,false)",[sindico,EA,A,U1]);
 try{expect(await (await handle(sindico)(req())).json()).toEqual({ocorrencias:[{id:O1,status:"aberto",prioridade:"normal",unidade_id:null}]});}
 finally{await sql("delete from condo_ocorr_fixture.autorizacoes_unidade where usuario=$1 and unidade=$2 and pode_consultar=false",[sindico,U1]);}
});

it("reservas: HTTP e RLS separam empresas e unidades, inclusive sem filtro explícito",async()=>{
 await db.exec(readFileSync(new URL("../fixtures/pem-ia-reservas-schema.sql",import.meta.url),"utf8"));
 const inicio="2027-01-02T18:00:00.000Z", fim="2027-01-02T19:00:00.000Z";
 for(const [reserva,empresa,condominio,unidade,status] of [
  [id(301),EA,A,U1,"pendente"],[id(302),EA,A,U2,"pendente"],
  [id(303),EB,C,U3,"pendente"],[id(304),EA,A,null,"confirmada"],[id(305),EA,B,null,"pendente"]
 ]){
  await sql("insert into condo_ocorr_fixture.reservas values($1,$2,$3,$4,$5,$6,$7,'fixture privada')",
   [reserva,empresa,condominio,unidade,status,inicio,fim]);
 }
 const handler=criarConsultaReservasPendentes({
  verificar:verificar(sindico),limitar:async()=>true,auditar:async()=>true,
  consultar:(ctx,condominio,limite)=>asExecutor(ctx,async tx=>{
   const r=await tx.query<{linha:unknown}>(`
    select condo_ocorr_fixture.prova_ocorrencia(empresa,condominio,unidade)
     || jsonb_build_object('recurso',jsonb_build_object(
      'id',id,'empresa',empresa,'condominio',condominio,'unidade',unidade,
      'status',status,'inicio_em',inicio_em,'fim_em',fim_em)) as linha
    from condo_ocorr_fixture.reservas where condominio=$1 order by id limit $2`,[condominio,limite]);
   return r.rows.map(row=>row.linha);
  })
 });
 const pedir=(condominio_id:string)=>handler(new Request("https://fixture.example/reservas",{
  method:"POST",headers:{"content-type":"application/json",authorization:"Bearer "+token},
  body:JSON.stringify({acao:"listar_reservas_pendentes",condominio_id})
 }));
 expect(await (await pedir(A)).json()).toEqual({reservas:[{id:id(301),inicio_em:inicio,fim_em:fim}]});
 for(const condominio of [B,C])expect(await (await pedir(condominio)).json()).toEqual({reservas:[]});
 const ctx={usuario:sindico,sessao};
 const rows=await asExecutor(ctx,tx=>tx.query("select id from condo_ocorr_fixture.reservas"));
 expect(rows.rows).toEqual([{id:id(301)}]);
 for(const statement of [
  "select observacoes_privadas from condo_ocorr_fixture.reservas",
  "update condo_ocorr_fixture.reservas set status='confirmada'"
 ]){
  await expect(asExecutor(ctx,tx=>tx.query(statement))).rejects.toMatchObject({code:"42501"});
 }
 await sql("update condo_ocorr_fixture.autorizacoes_unidade set ativo=false where usuario=$1 and unidade=$2",[sindico,U1]);
 try{expect(await (await pedir(A)).json()).toEqual({reservas:[]});}
 finally{await sql("update condo_ocorr_fixture.autorizacoes_unidade set ativo=true where usuario=$1 and unidade=$2",[sindico,U1]);}
});
