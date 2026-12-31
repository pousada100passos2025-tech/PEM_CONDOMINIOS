import { beforeAll,afterAll,it,expect } from "vitest";
import { PGlite,type Transaction } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { criarConsultaUnidades,criarVerificadorSessaoCondo } from "../../server/ia/consultaCondominios";
import { A,B,C,EA,EB,sindico,administradora,funcionario,morador,outro,sessao,issuer,token,agora,authFixture,id } from "../fixtures/pem-ia-condominios";

// PostgreSQL WASM, synthetic domain and session. NO production schema or Auth.
const db=new PGlite();
const U1=id(101),U2=id(102),U3=id(103),U4=id(104),U5=id(105),U6=id(106);
type Ctx={usuario:string;sessao:string};
const req=(condominio_id=A,limite=20)=>new Request("https://fixture.example/unidades",{
 method:"POST",headers:{"content-type":"application/json",authorization:"Bearer "+token},
 body:JSON.stringify({acao:"listar_unidades",condominio_id,limite})
});
const asExecutor=async<T>(ctx:Ctx,fn:(tx:Transaction)=>Promise<T>)=>db.transaction(async tx=>{
 await tx.exec("set local role condo_ia_executor_fixture");
 await tx.query("select set_config('condo_fixture.usuario',$1,true),set_config('condo_fixture.sessao',$2,true)",[ctx.usuario,ctx.sessao]);
 return fn(tx);
});
const consultar=async(ctx:Ctx,condo:string,limite:number)=>asExecutor(ctx,async tx=>{
 // One statement and same snapshot for active session and RLS-protected read.
 const r=await tx.query<{ativa:boolean;linhas:unknown}>(`
   select condo_ia_fixture.sessao_ativa() as ativa,
     coalesce((select jsonb_agg(x.linha order by x.id) from (
       select u.id, jsonb_build_object('recurso',jsonb_build_object(
         'id',u.id,'empresa',u.empresa,'condominio',u.condominio,'tipo',u.tipo,'ativo',u.ativo
       )) || condo_ia_fixture.prova_unidade(u.empresa,u.condominio,u.id) as linha
       from condo_ia_fixture.unidades u where u.condominio=$1
       order by u.id limit $2
     ) x),'[]'::jsonb) as linhas
 `,[condo,limite]);
 if(r.rows[0].ativa!==true)throw Error("fixture sessão inválida");
 return r.rows[0].linhas;
});
const verificar=(usuario:string)=>criarVerificadorSessaoCondo({auth:authFixture(usuario),emissor:issuer,agora,
 sessaoAtiva:async(ctx)=>(await asExecutor(ctx,async tx=>tx.query<{ativa:boolean}>("select condo_ia_fixture.sessao_ativa() as ativa"))).rows[0].ativa===true});
const handle=(usuario:string,limitar=async()=>true)=>criarConsultaUnidades({verificar:verificar(usuario),consultar,limitar,auditar:async()=>true});
const sql=(q:string,p:unknown[]=[])=>db.query(q,p);
beforeAll(async()=>{
 await db.exec(readFileSync(new URL("../fixtures/pem-ia-unidades-schema.sql",import.meta.url),"utf8"));
 await sql("insert into condo_ia_fixture.empresas values($1,true),($2,true)",[EA,EB]);
 await sql("insert into condo_ia_fixture.condominios values($1,$4,true),($2,$4,true),($3,$5,true)",[A,B,C,EA,EB]);
 for(const u of [sindico,administradora,funcionario,morador,outro])await sql("insert into condo_ia_fixture.sessoes values($1,$2,true)",[u,sessao]);
 for(const [u,e,c,p] of [[sindico,EA,A,"sindico"],[administradora,EA,A,"administradora"],[administradora,EA,B,"administradora"],[funcionario,EA,A,"funcionario"],[morador,EA,A,"morador"],[outro,EB,C,"sindico"]]){
  await sql("insert into condo_ia_fixture.vinculos values($1,$2,$3,$4,true,true)",[u,e,c,p]);
 }
 for(const [u,e,c,t,active] of [[U1,EA,A,"apartamento",true],[U2,EA,A,"casa",true],[U3,EA,B,"sala",true],[U4,EB,C,"loja",true],[U5,EA,A,"sala",false],[U6,EB,A,"loja",true]]){
  // U6 deliberately incoherent (company different from condominium); test data, not a real schema.
  await sql("insert into condo_ia_fixture.unidades values($1,$2,$3,$4,$5,'fixture texto livre','fixture dado privado')",[u,e,c,t,active]);
 }
 for(const [u,e,c,unit,permit] of [[sindico,EA,A,U1,true],[sindico,EA,A,U2,false],[sindico,EA,A,U5,true],[sindico,EB,A,U6,true],
   [administradora,EA,A,U1,true],[administradora,EA,A,U2,true],[administradora,EA,B,U3,true],
   [funcionario,EA,A,U1,true],[morador,EA,A,U1,true],[outro,EB,C,U4,true]]){
  await sql("insert into condo_ia_fixture.autorizacoes_unidade values($1,$2,$3,$4,true,$5)",[u,e,c,unit,permit]);
 }
},20000);
afterAll(()=>db.close());

it("consulta de ponta HTTP → RLS/role PostgreSQL: separa condomínio e empresa, limita e minimiza",async()=>{
 expect(await (await handle(sindico)(req())).json()).toEqual({unidades:[{id:U1,tipo:"apartamento"}]});
 expect(await (await handle(administradora)(req())).json()).toEqual({unidades:[{id:U1,tipo:"apartamento"},{id:U2,tipo:"casa"}]});
 expect(await (await handle(administradora)(req(B))).json()).toEqual({unidades:[{id:U3,tipo:"sala"}]});
 expect(await (await handle(administradora)(req(A,1))).json()).toEqual({unidades:[{id:U1,tipo:"apartamento"}]});
 expect(await (await handle(outro)(req(C))).json()).toEqual({unidades:[{id:U4,tipo:"loja"}]});
 for(const [u,c] of [[sindico,B],[sindico,C],[administradora,C],[outro,A],[funcionario,A],[morador,A],[sindico,id(999)]]){
  const response=await handle(u)(req(c));expect(response.status).toBe(200);expect(await response.json()).toEqual({unidades:[]});
 }
});
it("RLS impede cruzamento mesmo sem filtro da aplicação; role não lê campos privados ou tabelas de autorização",async()=>{
 const vals=await asExecutor({usuario:sindico,sessao},async tx=>tx.query("select id from condo_ia_fixture.unidades order by id"));
 expect(vals.rows).toEqual([{id:U1}]);
 const semContexto=await db.transaction(async tx=>{
  await tx.exec("set local role condo_ia_executor_fixture");
  return tx.query("select id from condo_ia_fixture.unidades")
 });
 expect(semContexto.rows).toEqual([]);
 for(const query of ["select * from condo_ia_fixture.unidades","select texto_privado from condo_ia_fixture.unidades","select * from condo_ia_fixture.autorizacoes_unidade","update condo_ia_fixture.unidades set ativo=false"]){
  await expect(asExecutor({usuario:sindico,sessao},async tx=>tx.query(query))).rejects.toMatchObject({code:"42501"});
 }
 await expect(db.transaction(async tx=>{await tx.exec("set local role condo_ia_browser_fixture");await tx.query("select id from condo_ia_fixture.unidades")})).rejects.toMatchObject({code:"42501"});
 await expect(db.transaction(async tx=>{await tx.exec("set local role condo_ia_browser_fixture");await tx.query("select condo_ia_fixture.prova_unidade($1,$2,$3)",[EA,A,U1])})).rejects.toMatchObject({code:"42501"});
});
it("revoga autorização da unidade, vínculo, condomínio ou empresa sem mudar outros atores",async()=>{
 for(const [query,undo,params] of [
   ["update condo_ia_fixture.autorizacoes_unidade set ativo=false where usuario=$1 and unidade=$2","update condo_ia_fixture.autorizacoes_unidade set ativo=true where usuario=$1 and unidade=$2",[sindico,U1]],
   ["update condo_ia_fixture.vinculos set ativo=false where usuario=$1 and condominio=$2","update condo_ia_fixture.vinculos set ativo=true where usuario=$1 and condominio=$2",[sindico,A]],
   ["update condo_ia_fixture.condominios set ativo=false where id=$1","update condo_ia_fixture.condominios set ativo=true where id=$1",[A]],
   ["update condo_ia_fixture.empresas set ativa=false where id=$1","update condo_ia_fixture.empresas set ativa=true where id=$1",[EA]]
 ] as [string,string,string[]][]){
  try{await sql(query,params);expect(await (await handle(sindico)(req())).json()).toEqual({unidades:[]});
   expect(await (await handle(outro)(req(C))).json()).toEqual({unidades:[{id:U4,tipo:"loja"}]});
  }finally{await sql(undo,params)}
 }
});
it("revogação de sessão após pré-checagem HTTP, rechecagem no comando SQL: não retorna dados",async()=>{
 try{
  const h=handle(sindico,async()=>{await sql("update condo_ia_fixture.sessoes set ativa=false where usuario=$1 and sessao=$2",[sindico,sessao]);return true});
  const r=await h(req());expect(r.status).toBe(503);expect(await r.json()).toEqual({erro:"indisponivel"});
  expect((await handle(sindico)(req())).status).toBe(401);
 }finally{await sql("update condo_ia_fixture.sessoes set ativa=true where usuario=$1 and sessao=$2",[sindico,sessao])}
});
it("vínculo ou autorização individual duplicados falham fechados (ambiguidade)",async()=>{
 await sql("insert into condo_ia_fixture.autorizacoes_unidade values($1,$2,$3,$4,true,false)",[sindico,EA,A,U1]);
 try{expect(await (await handle(sindico)(req())).json()).toEqual({unidades:[]});}
 finally{await sql("delete from condo_ia_fixture.autorizacoes_unidade where usuario=$1 and unidade=$2 and pode_consultar=false",[sindico,U1]);}
 await sql("insert into condo_ia_fixture.vinculos values($1,$2,$3,'sindico',true,true)",[sindico,EA,A]);
 try{expect(await (await handle(sindico)(req())).json()).toEqual({unidades:[]});}
 finally{await sql("delete from condo_ia_fixture.vinculos where ctid in (select ctid from condo_ia_fixture.vinculos where usuario=$1 and condominio=$2 limit 1)",[sindico,A]);}
});
