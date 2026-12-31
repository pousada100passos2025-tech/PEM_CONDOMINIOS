import {beforeAll,afterAll,it,expect} from "vitest";
import {PGlite,type Transaction} from "@electric-sql/pglite";
import {readFileSync} from "node:fs";
import {A,B,C,EA,EB,sindico,administradora,funcionario,morador,outro,sessao,id} from "../fixtures/pem-ia-condominios";

const db=new PGlite();
const schema="condo_ocorr_fixture";
const model="condo_proposta_model_fixture", human="condo_proposta_humano_fixture";
const sql=(q:string,p:unknown[]=[])=>db.query(q,p);
const asRole=<T>(role:string,usuario:string,fn:(tx:Transaction)=>Promise<T>)=>db.transaction(async tx=>{
 await tx.exec("set local role "+role);
 await tx.query("select set_config('condo_ocorr.usuario',$1,true),set_config('condo_ocorr.sessao',$2,true)",[usuario,sessao]);
 return fn(tx);
});
const dados={titulo:"Lâmpada apagada",descricao:"Verificar iluminação geral."};
const propor=async(usuario:string,condominio:string,requisicao:string,d:unknown=dados,role=model)=>
 (await asRole(role,usuario,tx=>tx.query<{r:any}>(`select ${schema}.propor_ocorrencia($1,$2,$3::jsonb) as r`,[condominio,requisicao,JSON.stringify(d)]))).rows[0].r;
const revisar=async(usuario:string,proposta:string,role=human)=>
 (await asRole(role,usuario,tx=>tx.query<{r:any}>(`select ${schema}.revisar_ocorrencia($1) as r`,[proposta]))).rows[0].r;
beforeAll(async()=>{
 for(const f of ["pem-ia-ocorrencias-schema.sql","pem-ia-propostas-ocorrencia-schema.sql"])
  await db.exec(readFileSync(new URL("../fixtures/"+f,import.meta.url),"utf8"));
 await sql(`insert into ${schema}.empresas values($1,true),($2,true)`,[EA,EB]);
 await sql(`insert into ${schema}.condominios values($1,$4,true),($2,$4,true),($3,$5,true)`,[A,B,C,EA,EB]);
 for(const u of [sindico,administradora,funcionario,morador,outro])await sql(`insert into ${schema}.sessoes values($1,$2,true)`,[u,sessao]);
 for(const [u,e,c,p] of [[sindico,EA,A,"sindico"],[administradora,EA,A,"administradora"],[administradora,EA,B,"administradora"],[funcionario,EA,A,"funcionario"],[morador,EA,A,"morador"],[outro,EB,C,"sindico"]])
  await sql(`insert into ${schema}.vinculos values($1,$2,$3,$4,true,true)`,[u,e,c,p]);
 for(const [u,e,c,rev] of [[sindico,EA,A,true],[administradora,EA,A,false],[administradora,EA,B,true],[funcionario,EA,A,true],[morador,EA,A,true],[outro,EB,C,true]])
  await sql(`insert into ${schema}.permissoes_proposta values($1,$2,$3,true,$4)`,[u,e,c,rev]);
},20000);
afterAll(()=>db.close());
it("recibo mínimo, proposta idempotente e revisão humana sem criar ocorrência",async()=>{
 const p=await propor(sindico,A,id(800));
 expect(p).toEqual({status:"pendente_revisao",proposta_id:expect.any(String)});
 expect(await propor(sindico,A,id(800))).toEqual(p);
 const preview={...p,condominio_id:A,...dados,categoria:"geral",prioridade:"normal"};
 expect(await revisar(sindico,p.proposta_id)).toEqual(preview);
 expect(await revisar(sindico,p.proposta_id)).toEqual(preview);
 expect((await sql(`select acao from ${schema}.auditoria_proposta where proposta=$1 order by acao`,[p.proposta_id])).rows).toEqual([{acao:"proposta_criada"},{acao:"proposta_revisada"}]);
 expect((await sql(`select count(*)::int as n from ${schema}.ocorrencias`)).rows).toEqual([{n:0}]);
});
it("chave de idempotência não aceita outro conteúdo ou condomínio",async()=>{
 await propor(administradora,A,id(801));
 expect(await propor(administradora,A,id(801),{...dados,titulo:"Outro"})).toEqual({status:"conflito"});
 expect(await propor(administradora,B,id(801))).toEqual({status:"conflito"});
 expect(await propor(outro,C,id(801))).toMatchObject({status:"pendente_revisao"});
});
it("consulta não implica proposta; nega empresa, condomínio e papéis não elegíveis",async()=>{
 for(const [u,c] of [[sindico,B],[sindico,C],[outro,A],[funcionario,A],[morador,A]])
  expect(await propor(u,c,id(802))).toEqual({status:"nao_autorizada"});
 await sql(`update ${schema}.permissoes_proposta set pode_propor=false where usuario=$1 and condominio=$2`,[sindico,A]);
 try{expect(await propor(sindico,A,id(802))).toEqual({status:"nao_autorizada"});}
 finally{await sql(`update ${schema}.permissoes_proposta set pode_propor=true where usuario=$1 and condominio=$2`,[sindico,A]);}
});
it("separa revisão por ator, permissão e role; não expõe tabelas nem ocorrência",async()=>{
 const p=await propor(sindico,A,id(803)), adm=await propor(administradora,A,id(804));
 for(const u of [administradora,outro,morador])expect(await revisar(u,p.proposta_id)).toEqual({status:"nao_encontrada"});
 expect(await revisar(administradora,adm.proposta_id)).toEqual({status:"nao_encontrada"});
 await expect(revisar(sindico,p.proposta_id,model)).rejects.toMatchObject({code:"42501"});
 await expect(propor(sindico,A,id(805),dados,human)).rejects.toMatchObject({code:"42501"});
 for(const role of [model,human])for(const statement of [
  `select * from ${schema}.propostas_ocorrencia`,`select * from ${schema}.auditoria_proposta`,
  `update ${schema}.permissoes_proposta set pode_revisar=true`,`delete from ${schema}.ocorrencias`])
  await expect(asRole(role,sindico,tx=>tx.query(statement))).rejects.toMatchObject({code:"42501"});
});
it("revalida sessão, permissões e vínculo não ambíguo a cada revisão",async()=>{
 const p=await propor(sindico,A,id(806));
 for(const [q,undo,params] of [
  [`update ${schema}.sessoes set ativa=false where usuario=$1`,`update ${schema}.sessoes set ativa=true where usuario=$1`,[sindico]],
  [`update ${schema}.permissoes_proposta set pode_revisar=false where usuario=$1`,`update ${schema}.permissoes_proposta set pode_revisar=true where usuario=$1`,[sindico]],
  [`update ${schema}.vinculos set ativo=false where usuario=$1`,`update ${schema}.vinculos set ativo=true where usuario=$1`,[sindico]],
  [`insert into ${schema}.vinculos values($1,$2,$3,'sindico',true,true)`,`delete from ${schema}.vinculos where ctid in(select ctid from ${schema}.vinculos where usuario=$1 and empresa=$2 and condominio=$3 limit 1)`,[sindico,EA,A]]
 ] as [string,string,string[]][]){
  await sql(q,params);
  try{expect(await revisar(sindico,p.proposta_id)).toEqual({status:"nao_encontrada"});}
  finally{await sql(undo,params);}
 }
 expect(await revisar(sindico,p.proposta_id)).toMatchObject({status:"pendente_revisao"});
});
it("expiração bloqueia revisão e replay sem recriar a proposta",async()=>{
 const p=await propor(sindico,A,id(807));
 await sql(`update ${schema}.propostas_ocorrencia set expira_em=clock_timestamp()-interval '1 second' where id=$1`,[p.proposta_id]);
 expect(await revisar(sindico,p.proposta_id)).toEqual({status:"expirada"});
 expect(await propor(sindico,A,id(807))).toEqual({status:"expirada"});
});
it("nega campos extras, conteúdo ativo, controle e tamanhos inválidos",async()=>{
 for(const d of [null,[],{}, {...dados,empresa_id:EB},{...dados,unidade_id:id(99)},{...dados,status:"aberto"},{...dados,confirmado:true},
   {...dados,titulo:3},{...dados,titulo:" "},{...dados,titulo:"x".repeat(121)},{...dados,descricao:"x".repeat(1001)},
   {...dados,descricao:"<script>"},{...dados,descricao:"teste\u202E"},{...dados,descricao:"https://example.com"}])
  expect(await propor(sindico,A,id(808),d)).toEqual({status:"dados_invalidos"});
});
it("falha de auditoria reverte a proposta inteira",async()=>{
 await db.exec(`alter table ${schema}.auditoria_proposta add constraint falha_fixture check(false) not valid`);
 try{
  await expect(propor(sindico,A,id(809))).rejects.toMatchObject({code:"23514"});
  expect((await sql(`select id from ${schema}.propostas_ocorrencia where requisicao=$1`,[id(809)])).rows).toEqual([]);
 }finally{await db.exec(`alter table ${schema}.auditoria_proposta drop constraint falha_fixture`);}
});

it("gateway usa a autoridade SQL da fixture e nunca cria ocorrência",async()=>{
 const {criarGatewayPropostaOcorrencia}=await import("../../server/ia/gatewayPropostaOcorrencia");
 const gateway=criarGatewayPropostaOcorrencia({
  verificar:async token=>token==="a.b.c"?{usuario:sindico,sessao}:null,
  limitar:async()=>true,
  propor:async(ctx,c,r,d)=>asRole(model,ctx.usuario,async tx=>{
   await tx.query("select set_config('condo_ocorr.sessao',$1,true)",[ctx.sessao]);
   return (await tx.query<{r:unknown}>(`select ${schema}.propor_ocorrencia($1,$2,$3::jsonb) as r`,[c,r,JSON.stringify(d)])).rows[0].r;
  })
 });
 const args={condominio_id:A,...dados}, key=id(910);
 const receipt=await gateway("a.b.c",key,args);
 expect(receipt).toMatchObject({status:"pendente_revisao"});
 expect(await gateway("a.b.c",key,args)).toEqual(receipt);
 expect(await gateway("a.b.c",key,{...args,titulo:"Outro"})).toEqual({status:"conflito"});
 expect(await gateway("a.b.c",id(911),{...args,condominio_id:C})).toEqual({status:"nao_autorizada"});
 await sql(`update ${schema}.sessoes set ativa=false where usuario=$1`,[sindico]);
 try{expect(await gateway("a.b.c",id(912),args)).toEqual({status:"nao_autorizada"});}
 finally{await sql(`update ${schema}.sessoes set ativa=true where usuario=$1`,[sindico]);}
 expect((await sql(`select count(*)::int as n from ${schema}.ocorrencias`)).rows).toEqual([{n:0}]);
});

it("revisão HTTP usa exclusivamente role humana, revalida autorização e não executa",async()=>{
 const {criarGatewayRevisaoOcorrencia}=await import("../../server/ia/gatewayRevisaoOcorrencia");
 const origem="https://condo.example.test";
 const p=await propor(sindico,A,id(940));
 const run=criarGatewayRevisaoOcorrencia({
  origem,verificar:async token=>token==="a.b.c"?{usuario:sindico,sessao}:token==="d.e.f"?{usuario:outro,sessao}:null,
  limitar:async()=>true,
  revisar:async(ctx,proposal)=>asRole(human,ctx.usuario,async tx=>{
   await tx.query("select set_config('condo_ocorr.sessao',$1,true)",[ctx.sessao]);
   return (await tx.query<{r:unknown}>(`select ${schema}.revisar_ocorrencia($1) as r`,[proposal])).rows[0].r;
  })
 });
 const req=(token="a.b.c",condo=A,proposal=p.proposta_id)=>new Request(origem+"/revisao",{method:"POST",headers:{origin:origem,"sec-fetch-site":"same-origin",authorization:"Bearer "+token,"content-type":"application/json"},body:JSON.stringify({proposta_id:proposal,condominio_id:condo})});
 expect(await (await run(req())).json()).toEqual({...p,condominio_id:A,...dados,categoria:"geral",prioridade:"normal"});
 for(const r of [req("d.e.f",C),req("a.b.c",A,id(941)),req("a.b.c",C)])expect((await run(r)).status).toBe(404);
 expect((await run(req())).status).toBe(200);
 await sql(`update ${schema}.permissoes_proposta set pode_revisar=false where usuario=$1 and condominio=$2`,[sindico,A]);
 try{expect((await run(req())).status).toBe(404);}
 finally{await sql(`update ${schema}.permissoes_proposta set pode_revisar=true where usuario=$1 and condominio=$2`,[sindico,A]);}
 expect((await sql(`select acao from ${schema}.auditoria_proposta where proposta=$1 order by acao`,[p.proposta_id])).rows).toEqual([{acao:"proposta_criada"},{acao:"proposta_revisada"}]);
 expect((await sql(`select count(*)::int as n from ${schema}.ocorrencias`)).rows).toEqual([{n:0}]);
});
