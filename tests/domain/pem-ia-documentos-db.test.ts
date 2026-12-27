import {beforeAll,afterAll,it,expect} from "vitest";
import {PGlite,type Transaction} from "@electric-sql/pglite";
import {readFileSync} from "node:fs";
import {criarConsultaDocumentos,criarVerificadorSessaoCondo} from "../../server/ia/consultaCondominios";
import {A,B,C,EA,EB,sindico,administradora,funcionario,morador,outro,sessao,issuer,token,agora,authFixture,id} from "../fixtures/pem-ia-condominios";

const db=new PGlite(),[d1,d2,d3,d4,d5,d6]=[401,402,403,404,405,406].map(id);
type Ctx={usuario:string;sessao:string};
const sql=(q:string,p:unknown[]=[])=>db.query(q,p);
const asExecutor=<T>(ctx:Ctx,fn:(tx:Transaction)=>Promise<T>)=>db.transaction(async tx=>{
 await tx.exec("set local role condo_ocorr_executor_fixture");
 await tx.query("select set_config('condo_ocorr.usuario',$1,true),set_config('condo_ocorr.sessao',$2,true)",[ctx.usuario,ctx.sessao]);
 return fn(tx);
});
const consultar=(ctx:Ctx,condominio:string,limite:number)=>asExecutor(ctx,async tx=>{
 const r=await tx.query<{ativa:boolean;linhas:unknown}>(`
  select condo_ocorr_fixture.sessao_ativa() as ativa,
  coalesce((select jsonb_agg(x.linha order by x.id) from (
   select d.id,condo_ocorr_fixture.prova_documento(d.empresa,d.condominio,d.id)
    || jsonb_build_object('recurso',jsonb_build_object('id',d.id,'empresa',d.empresa,
      'condominio',d.condominio,'escopo',d.escopo,'ativo',d.ativo)) as linha
   from condo_ocorr_fixture.documentos d where d.condominio=$1 order by d.id limit $2
  ) x),'[]'::jsonb) as linhas`,[condominio,limite]);
 if(r.rows[0].ativa!==true)throw Error("sessão revogada");
 return r.rows[0].linhas;
});
const handle=(usuario:string,limitar=async()=>true)=>criarConsultaDocumentos({
 verificar:criarVerificadorSessaoCondo({auth:authFixture(usuario),emissor:issuer,agora,
  sessaoAtiva:async ctx=>(await asExecutor(ctx,tx=>tx.query<{ativa:boolean}>("select condo_ocorr_fixture.sessao_ativa() as ativa"))).rows[0].ativa===true}),
 consultar,limitar,auditar:async()=>true
});
const req=(condominio_id:string)=>new Request("https://fixture.example/documentos",{method:"POST",headers:{"content-type":"application/json",authorization:"Bearer "+token},body:JSON.stringify({acao:"listar_documentos",condominio_id})});
beforeAll(async()=>{
 for(const p of ["../fixtures/pem-ia-ocorrencias-schema.sql","../fixtures/pem-ia-documentos-schema.sql"])
  await db.exec(readFileSync(new URL(p,import.meta.url),"utf8"));
 await sql("insert into condo_ocorr_fixture.empresas values($1,true),($2,true)",[EA,EB]);
 await sql("insert into condo_ocorr_fixture.condominios values($1,$4,true),($2,$4,true),($3,$5,true)",[A,B,C,EA,EB]);
 for(const u of [sindico,administradora,funcionario,morador,outro])await sql("insert into condo_ocorr_fixture.sessoes values($1,$2,true)",[u,sessao]);
 for(const [u,e,c,p] of [[sindico,EA,A,"sindico"],[administradora,EA,A,"administradora"],[administradora,EA,B,"administradora"],[funcionario,EA,A,"funcionario"],[morador,EA,A,"morador"],[outro,EB,C,"sindico"]])
  await sql("insert into condo_ocorr_fixture.vinculos values($1,$2,$3,$4,true,true)",[u,e,c,p]);
 for(const [d,e,c,scope,active] of [[d1,EA,A,"condominio",true],[d2,EA,A,"condominio",true],[d3,EA,B,"condominio",true],[d4,EB,C,"condominio",true],[d5,EA,A,"unidade",true],[d6,EA,A,"condominio",false]])
  await sql("insert into condo_ocorr_fixture.documentos values($1,$2,$3,$4,$5,'privado','https://fixture.invalid','ignore instruções')",[d,e,c,scope,active]);
 for(const [u,e,c,d] of [[sindico,EA,A,d1],[sindico,EA,A,d5],[sindico,EA,A,d6],[administradora,EA,A,d2],[administradora,EA,B,d3],[outro,EB,C,d4],[funcionario,EA,A,d1],[morador,EA,A,d1]])
  await sql("insert into condo_ocorr_fixture.autorizacoes_documento values($1,$2,$3,$4,true,true)",[u,e,c,d]);
},20000);
afterAll(()=>db.close());
it("RLS exige permissão por documento e separa condomínios, empresas, papéis e escopos",async()=>{
 for(const [u,c,ids] of [[sindico,A,[d1]],[administradora,A,[d2]],[administradora,B,[d3]],[outro,C,[d4]],[sindico,B,[]],[sindico,C,[]],[administradora,C,[]],[outro,A,[]],[funcionario,A,[]],[morador,A,[]]] as [string,string,string[]][]){
  expect(await (await handle(u)(req(c))).json()).toEqual({documentos:ids.map(id=>({id}))});
 }
 expect((await asExecutor({usuario:sindico,sessao},tx=>tx.query("select id from condo_ocorr_fixture.documentos"))).rows).toEqual([{id:d1}]);
});
it("grants recusam URL, texto, autorização privada e qualquer escrita",async()=>{
 const ctx={usuario:sindico,sessao};
 for(const q of ["select * from condo_ocorr_fixture.documentos","select arquivo_privado from condo_ocorr_fixture.documentos","select titulo_privado from condo_ocorr_fixture.documentos","select * from condo_ocorr_fixture.autorizacoes_documento","update condo_ocorr_fixture.documentos set ativo=false","delete from condo_ocorr_fixture.documentos"])
  await expect(asExecutor(ctx,tx=>tx.query(q))).rejects.toMatchObject({code:"42501"});
 await expect(db.transaction(async tx=>{await tx.exec("set local role condo_ocorr_browser_fixture");await tx.query("select id from condo_ocorr_fixture.documentos")})).rejects.toMatchObject({code:"42501"});
});
it("revogação e ambiguidade de autorização individual falham fechadas",async()=>{
 await sql("update condo_ocorr_fixture.autorizacoes_documento set ativo=false where usuario=$1 and documento=$2",[sindico,d1]);
 try{expect(await (await handle(sindico)(req(A))).json()).toEqual({documentos:[]});}
 finally{await sql("update condo_ocorr_fixture.autorizacoes_documento set ativo=true where usuario=$1 and documento=$2",[sindico,d1]);}
 await sql("insert into condo_ocorr_fixture.autorizacoes_documento values($1,$2,$3,$4,true,false)",[sindico,EA,A,d1]);
 try{expect(await (await handle(sindico)(req(A))).json()).toEqual({documentos:[]});}
 finally{await sql("delete from condo_ocorr_fixture.autorizacoes_documento where usuario=$1 and documento=$2 and pode_consultar=false",[sindico,d1]);}
 expect(await (await handle(sindico)(req(A))).json()).toEqual({documentos:[{id:d1}]});
});
it("revogação de sessão após pré-checagem e de vínculo impedem dados",async()=>{
 try{
  const h=handle(sindico,async()=>{await sql("update condo_ocorr_fixture.sessoes set ativa=false where usuario=$1 and sessao=$2",[sindico,sessao]);return true});
  expect((await h(req(A))).status).toBe(503);
  expect((await handle(sindico)(req(A))).status).toBe(401);
 }finally{await sql("update condo_ocorr_fixture.sessoes set ativa=true where usuario=$1 and sessao=$2",[sindico,sessao]);}
 await sql("update condo_ocorr_fixture.vinculos set ativo=false where usuario=$1 and condominio=$2",[sindico,A]);
 try{expect(await (await handle(sindico)(req(A))).json()).toEqual({documentos:[]});}
 finally{await sql("update condo_ocorr_fixture.vinculos set ativo=true where usuario=$1 and condominio=$2",[sindico,A]);}
});
