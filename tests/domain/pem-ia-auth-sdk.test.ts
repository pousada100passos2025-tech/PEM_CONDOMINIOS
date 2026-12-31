import { describe,it,expect } from "vitest";
import { createClient } from "@supabase/supabase-js";
import { criarVerificadorSessaoCondo } from "../../server/ia/consultaCondominios";
import { sindico,sessao } from "../fixtures/pem-ia-condominios";

const b64=(v:Uint8Array)=>btoa(String.fromCharCode(...v)).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"");
const json64=(v:unknown)=>b64(new TextEncoder().encode(JSON.stringify(v)));
describe("verificação Auth com SDK real e servidor de identidade sintético",()=>{
 it("aceita assinatura RSA válida via JWKS, rejeita payload adulterado e revalida sessão ativa",async()=>{
  // Keys exist only in memory; no project connection or real secret.
  const pair=await crypto.subtle.generateKey({name:"RSASSA-PKCS1-v1_5",modulusLength:2048,publicExponent:new Uint8Array([1,0,1]),hash:"SHA-256"},true,["sign","verify"]);
  const jwk={...await crypto.subtle.exportKey("jwk",pair.publicKey),kid:"fixture-key",alg:"RS256",use:"sig"};
  const origin="https://condo-sdk-fixture.example",emissor=origin+"/auth/v1";
  const t=Math.floor(Date.now()/1000);
  const header=json64({alg:"RS256",typ:"JWT",kid:jwk.kid});
  const claims={iss:emissor,sub:sindico,session_id:sessao,aud:"authenticated",role:"authenticated",is_anonymous:false,iat:t-1,exp:t+300};
  const payload=json64(claims);
  const signature=b64(new Uint8Array(await crypto.subtle.sign("RSASSA-PKCS1-v1_5",pair.privateKey,new TextEncoder().encode(header+"."+payload))));
  const good=header+"."+payload+"."+signature;
  const tampered=header+"."+json64({...claims,exp:t+600})+"."+signature;
  const calls:string[]=[];
  const sdk=createClient(origin,"fixture-public-key",{
   auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false,storageKey:"condo-auth-sdk-fixture"},
   global:{fetch:async(input)=>{
    const url=new URL(typeof input==="string"?input:input instanceof URL?input.href:input.url);
    if(url.origin!==origin)throw Error("unexpected fixture origin");
    calls.push(url.pathname);
    if(url.pathname==="/auth/v1/user")return Response.json({id:sindico,is_anonymous:false});
    if(url.pathname==="/auth/v1/.well-known/jwks.json")return Response.json({keys:[jwk]});
    throw Error("unexpected fixture path");
   }}
  });
  let active=true;
  const verificar=criarVerificadorSessaoCondo({auth:sdk.auth,emissor,sessaoAtiva:async()=>active});
  expect(await verificar(good)).toEqual({usuario:sindico,sessao});
  expect(calls).toContain("/auth/v1/user");
  expect(calls).toContain("/auth/v1/.well-known/jwks.json");
  expect(await verificar(tampered)).toBeNull();
  active=false;expect(await verificar(good)).toBeNull();
 });
});
