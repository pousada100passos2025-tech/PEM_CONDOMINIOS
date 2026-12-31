import {it,expect,vi} from "vitest";
import {criarGatewayPropostaOcorrencia} from "../../server/ia/gatewayPropostaOcorrencia";
import {A,C,sindico,sessao,id} from "../fixtures/pem-ia-condominios";

const token="a.b.c", requisicao=id(901), proposta=id(902);
const dados={condominio_id:A,titulo:"Lâmpada apagada",descricao:"Verificar iluminação geral."};
const setup=()=>{
 const verificar=vi.fn(async()=>({usuario:sindico,sessao}));
 const limitar=vi.fn(async()=>true);
 const propor=vi.fn(async()=>({status:"pendente_revisao",proposta_id:proposta}));
 return {verificar,limitar,propor,run:criarGatewayPropostaOcorrencia({verificar,limitar,propor})};
};
it("deriva contexto da sessão e repassa chave do host, expondo só recibo",async()=>{
 const s=setup();
 expect(await s.run(token,requisicao,dados)).toEqual({status:"pendente_revisao",proposta_id:proposta});
 expect(s.propor).toHaveBeenCalledWith({usuario:sindico,sessao},A,requisicao,{titulo:dados.titulo,descricao:dados.descricao});
 expect(s.verificar).toHaveBeenCalledWith(token);
 expect(s.limitar).toHaveBeenCalledWith(sindico);
});
it("rejeita identidade, chave, aprovação, unidade e conteúdo inválido no modelo",async()=>{
 const s=setup();
 for(const args of [null,[],{...dados,empresa_id:C},{...dados,usuario:sindico},{...dados,requisicao},{...dados,confirmado:true},{...dados,unidade_id:C},{...dados,descricao:"https://example.com"},{...dados,titulo:"<script>"},{...dados,descricao:"x".repeat(1001)},{...dados,titulo:" "},{...dados,descricao:"\u202Etexto"}])
  expect(await s.run(token,requisicao,args)).toEqual({status:"dados_invalidos"});
 expect(await s.run(token,"invalid",dados)).toEqual({status:"dados_invalidos"});
 expect(s.propor).not.toHaveBeenCalled();
});
it("nega contexto inválido e rate limit sem alcançar a porta",async()=>{
 const s=setup();
 s.verificar.mockResolvedValueOnce({usuario:"fake",sessao});
 expect(await s.run(token,requisicao,dados)).toEqual({status:"sessao_invalida"});
 s.limitar.mockResolvedValueOnce(false);
 expect(await s.run(token,requisicao,dados)).toEqual({status:"limite_atingido"});
 expect(await s.run("",requisicao,dados)).toEqual({status:"sessao_invalida"});
 expect(s.propor).not.toHaveBeenCalled();
});
it("não repete operação e preserva estados autoritativos de recusa",async()=>{
 for(const status of ["nao_autorizada","dados_invalidos","conflito","expirada"]){
  const s=setup();
  s.propor.mockImplementationOnce(async()=>({status}) as any);
  expect(await s.run(token,requisicao,{...dados,condominio_id:C})).toEqual({status});
  expect(s.propor).toHaveBeenCalledTimes(1);
 }
});
it("nega respostas ampliadas, inválidas e erros sem divulgar detalhes",async()=>{
 const s=setup();
 for(const value of [{status:"pendente_revisao",proposta_id:proposta,descricao:"privado"},{status:"aprovada"},{status:"pendente_revisao",proposta_id:"fake"},{status:"nao_autorizada",empresa:C},null]){
  s.propor.mockImplementationOnce(async()=>value as any);
  expect(await s.run(token,requisicao,dados)).toEqual({status:"indisponivel"});
 }
 s.propor.mockRejectedValueOnce(new Error("segredo interno"));
 expect(await s.run(token,requisicao,dados)).toEqual({status:"indisponivel"});
});
