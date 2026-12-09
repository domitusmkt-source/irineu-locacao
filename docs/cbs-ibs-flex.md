# Aviso "CBS e IBS, se aplicável." — como a Irineu habilita por imóvel

## Como o site recebe os dados (verificado em 09/12/2026)

O site **não lê XML**. Ele consome a API REST da Simob/FlexPro
(`/v2/integracaoApi`, JSON), a mesma base que alimenta a Flex:

| Informação | Onde vem na API |
|---|---|
| Código do imóvel (placas/anúncios, URL `/imoveis/<código>`) | `codigo` (o `id` é interno e não é usado na busca) |
| Aluguel | `configLocacao.valor` |
| IPTU, TLU (taxa de lixo), Condomínio, Seguro incêndio | `caracteristicas[]` do grupo **2 – Valores** |
| Quartos, banheiros, vagas, área, diferenciais | `caracteristicas[]` do grupo **1 – Físicas** (e **3 – Diversas**) |
| Observação do imóvel (`observacao`) | **Uso interno** (contém telefones de síndico etc.) — nunca é publicada no site |

Cada característica chega assim (exemplo real):
`{ "descricao": "IPTU", "valor": "58.55", "tipo": 9, "grupo": { "id": 2, "descricao": "Valores" }, "publicar": true }`

Hoje **nenhum imóvel** tem característica CBS/IBS na API (`npm run simob:verificar-cbs-ibs`).

## O que o site faz

- Se o imóvel tiver uma característica cuja descrição contenha **CBS** e **IBS**,
  publicada e marcada (Sim / 1 / texto preenchido), a página do imóvel mostra,
  no card de valores, logo abaixo do total mensal (ou de "+ encargos conforme contrato"):
  **"CBS e IBS, se aplicável."**
- Sem a característica, ou com "Não", vazia ou despublicada: nada aparece.
- Nenhum valor, percentual ou cálculo é exibido — mesmo que um número seja digitado
  por engano, ele é ignorado e não entra no total mensal.
- A característica não aparece na lista de "Diferenciais".

## Instruções para a Sirlene (Flex)

> Os nomes de menus abaixo podem variar conforme a versão da Flex; o que importa
> são os quatro campos da característica.

**1. Criar a característica (uma única vez)** — no cadastro de características da Flex:

| Campo | Valor |
|---|---|
| Descrição | `CBS e IBS` |
| Tipo | **Sim/Não** (o mesmo tipo de "Churrasqueira" ou "Seguro Incêndio - Sob Consulta") |
| Grupo | **Valores** (o mesmo de IPTU, TLU e Condomínio) |
| Publicar | ativo |

Não cadastrar valor, alíquota ou percentual.

**2. Teste em UM imóvel** — abra um imóvel de locação ativo e publicado no site,
na aba de características marque **CBS e IBS = Sim**, com "Publicar" ativo, e salve.
Envie à equipe técnica **o código desse imóvel**.

**3. Validação técnica** — a equipe roda `npm run simob:verificar-cbs-ibs -- <código>`
e confere como a informação chegou. Com o site novo publicado, o aviso aparece na página
do imóvel em até ~5 minutos (cache ISR).

**4. Uso no dia a dia** — marcar "Sim" apenas nos imóveis em que a Irineu decidir
exibir o aviso. Para remover: marcar "Não" (ou desmarcar "Publicar").

Se a característica não aparecer na API após o teste, a alternativa técnica é
solicitar à FlexPro/Simob a liberação dessa característica na `integracaoApi`
(a mesma que já entrega IPTU e TLU), antes de qualquer outra solução.
