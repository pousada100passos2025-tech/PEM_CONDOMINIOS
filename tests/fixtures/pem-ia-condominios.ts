// Normalized synthetic domain records, NOT Supabase schema or production data.
export const id=(n:number)=>"acacacac-acac-4aca-8aca-"+String(n).padStart(12,"0");
export const A=id(1),B=id(2),C=id(3),D=id(4),EA=id(10),EB=id(11);
export const sindico=id(20),administradora=id(21),funcionario=id(22),morador=id(23),outro=id(24);
export const sessao=id(30);
export const issuer="https://condo-fixture.example/auth/v1";
export const token="fixture.signed.token";
export const agora=()=>Date.parse("2026-12-21T12:00:00Z");
export function authFixture(usuario=sindico,changes:Record<string,unknown>={}){
 const claims={iss:issuer,sub:usuario,session_id:sessao,aud:"authenticated",role:"authenticated",is_anonymous:false,iat:agora()/1000-1,exp:agora()/1000+300,...changes};
 return {
  getUser:async(jwt:string)=>jwt===token?{data:{user:{id:usuario,is_anonymous:false,user_metadata:{papel:"administradora",empresa_id:EB}}},error:null}:{data:{user:null},error:{message:"fixture"}},
  getClaims:async(jwt:string)=>jwt===token?{data:{claims},error:null}:{data:null,error:{message:"fixture"}}
 };
}
export function fixture(usuarioAtivo=sindico){
 const estadoSessao={usuario:usuarioAtivo,sessao,ativa:true};
 const empresas=[{id:EA,ativa:true},{id:EB,ativa:true}];
 const condos=[{id:A,empresa:EA,nome:"Condomínio Alfa",ativo:true},{id:B,empresa:EA,nome:"Condomínio Beta",ativo:true},{id:C,empresa:EB,nome:"Condomínio Gama",ativo:true},{id:D,empresa:EA,nome:"Condomínio Inativo",ativo:false}];
 const grant=(usuario:string,empresa:string,condominio:string,papel:string,ativo=true,permite=true)=>({usuario,empresa,condominio,papel,ativo,permite});
 const grants=[
  grant(sindico,EA,A,"sindico"), grant(sindico,EA,B,"sindico",false),
  grant(sindico,EA,D,"sindico"),
  grant(administradora,EA,A,"administradora"),grant(administradora,EA,B,"administradora"),
  grant(funcionario,EA,A,"funcionario"),grant(morador,EA,A,"morador"),
  grant(outro,EB,C,"sindico"),grant(sindico,EB,C,"sindico",true,false)
 ];
 return {empresas,condos,grants,estadoSessao,
  // Fixture emulates a joined, filtered authorization query, not an actual database.
  consultar:async(ctx:{usuario:string;sessao:string},limite:number)=>{
   if(!estadoSessao.ativa||estadoSessao.usuario!==ctx.usuario||estadoSessao.sessao!==ctx.sessao)throw Error("fixture sessão revogada");
   return grants.filter(g=>g.usuario===ctx.usuario&&g.ativo&&g.permite&&["sindico","administradora"].includes(g.papel))
   .flatMap(g=>{
    const recurso=condos.find(c=>c.id===g.condominio&&c.empresa===g.empresa&&c.ativo);
    if(!recurso||!empresas.some(e=>e.id===g.empresa&&e.ativa))return [];
    return [{vinculo:{usuario:g.usuario,empresa:g.empresa,condominio:g.condominio,papel:g.papel,ativo:true,podeConsultar:true,empresaAtiva:true},recurso}];
   }).sort((a,b)=>a.recurso.id.localeCompare(b.recurso.id)).slice(0,limite)
  }
 };
}
