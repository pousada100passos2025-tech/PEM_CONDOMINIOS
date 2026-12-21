// Opcional e isolado: Node 24 + PGlite 0.6.3 instalado sem salvar dependência.
// Não usa Supabase, credenciais ou dados reais.
import { PGlite } from '@electric-sql/pglite';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {avaliarPreflight} from '../server/ia/preflightHomologacao.ts';
const db=new PGlite();
try{
 await db.exec(`
 CREATE ROLE anon;
 CREATE TABLE public.condominios (id integer);
 ALTER TABLE public.condominios ENABLE ROW LEVEL SECURITY;
 CREATE POLICY fixture_consent ON public.condominios FOR SELECT TO anon USING (false);
 GRANT SELECT ON public.condominios TO anon;
 CREATE TABLE public.pessoas (id integer);
 CREATE FUNCTION public.portal_condominio_dados() RETURNS int LANGUAGE sql SECURITY DEFINER AS 'SELECT 1';
 `);
 const result=await db.exec(fs.readFileSync(new URL('./inventario-homologacao-condominios.sql',import.meta.url),'utf8'));
 const rows=result.flatMap(x=>x.rows??[]);
 assert.equal(rows.length,1);
 assert.deepEqual(rows[0].inventario.tabelas,[{nome:'condominios',rls:true,politicas:1,anonDireto:true},{nome:'pessoas',rls:false,politicas:0,anonDireto:false}]);
 assert.deepEqual(rows[0].inventario.rpcs,[{nome:'portal_condominio_dados',quantidade:1,definer:true,anonExecuta:true}]);
 const avaliacao=avaliarPreflight('fixture-condo',{projetoObservado:'fixture-condo',status:'ACTIVE_HEALTHY',...rows[0].inventario});
 assert.equal(avaliacao.estado,'bloqueado');
 assert(avaliacao.bloqueios.includes('rls_desativada:pessoas'));
 assert(avaliacao.bloqueios.includes('rpc_ausente:portal_criar_reserva'));
 assert(avaliacao.revisoes.includes('rpc_definer:portal_condominio_dados'));
 console.log('Inventário SQL validado em PostgreSQL WASM local com fixtures sintéticas.');
}finally{await db.close()}
