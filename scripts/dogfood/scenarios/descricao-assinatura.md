# Assinatura Premium — visão geral

A squad Terra mantém a assinatura Premium do app. Este repositório é a
referência de QA e produto: não há código aqui, só a descrição do
comportamento esperado, para os testes manuais e automatizados da squad.

## Compra
O cliente escolhe um plano (mensal ou anual) e paga com cartão ou Pix.
A assinatura só fica ativa depois da confirmação do pagamento. Pix expira
em 30 minutos. Cartão recusado não ativa nada e mostra o motivo.

## Renovação
A renovação é automática no fim do ciclo. Três tentativas de cobrança em
três dias; se todas falharem, a assinatura é suspensa e o cliente é
avisado por e-mail e push.

## Pausa
O cliente pode pausar por até 60 dias, uma vez por ano. Durante a pausa
não há cobrança nem acesso Premium. Ao fim da pausa a cobrança volta
no dia do ciclo.

## Troca de plano
Mensal para anual: cobra a diferença proporcional na hora. Anual para
mensal: vale a partir do próximo ciclo.

## Reembolso
Em até 7 dias da compra o reembolso é integral (direito de
arrependimento). Depois disso, só em caso de falha comprovada. Reembolso
revoga o acesso na hora.

## Em aberto
- Pausa conta como ciclo para fidelidade? (dono: produto)
- Aviso de renovação anual: quantos dias antes? (dono: jurídico)
