# Irineu Locação — atualizar a versão do site no cPanel (com backup e rollback)

Procedimento para trocar a versão que está no ar por uma nova, **sem sobrescrever**
a atual e com retorno imediato se algo der errado. Funciona só com o Gerenciador
de Arquivos e o "Setup Node.js App"; o Terminal/SSH é opcional (só para a
pré-validação da etapa 4).

**Não fazem parte deste procedimento:** DNS, Cloudflare, e-mail, domínio, SSL e
credenciais da Simob. Nada disso é alterado.

Valores usados abaixo (confira com os do servidor):

| Item | Valor |
|---|---|
| Conta / pasta inicial | `/home/irineulocacaocom` |
| Pasta da aplicação no ar | `/home/irineulocacaocom/irineu-locacao-cpanel` |
| Arquivo de inicialização | `app.js` |
| Nova versão | `irineu-locacao-cpanel-<VERSÃO>` (nome da pasta dentro do `.zip`; a versão também está no `VERSAO.txt`) |

---

## 0. Conferência inicial (2 min)

1. No **Setup Node.js App**, abra a aplicação do site e **anote** (ou tire print):
   versão do Node.js, Application mode, Application root, Application URL,
   Application startup file e os **nomes** das variáveis de ambiente (não copie
   os valores para print, chat ou e-mail).
2. Confirme que Application root = `irineu-locacao-cpanel` e startup file = `app.js`.
   Se forem diferentes, **pare** e ajuste os nomes deste guia antes de seguir.
3. Abra `irineu-locacao-cpanel/VERSAO.txt` (se existir) para registrar qual versão está no ar.
   A versão publicada em 09/11/2026 não tem esse arquivo: é a `20261109-49936ce`.

## 1. Backup da versão atual (obrigatório)

1. Gerenciador de Arquivos → `/home/irineulocacaocom` → selecione a pasta
   `irineu-locacao-cpanel` → **Compress** → *Zip Archive* →
   nome `backup-irineu-locacao-cpanel-AAAAMMDD.zip`.
   - O backup inclui o `.env.production.local` (credenciais): fica **fora** do
     `public_html` e não deve ser enviado por e-mail/chat.
2. (Recomendado) Baixe esse `.zip` para um local seguro da Irineu.
3. (Opcional, a critério da TI) Backup completo da conta pelo **Backup Wizard** do cPanel.

## 2. Enviar e extrair a nova versão (o site continua no ar)

1. Envie para `/home/irineulocacaocom/` (nunca para `public_html`):
   `irineu-locacao-cpanel-node22-linux-x64-<VERSÃO>.zip` e o `.sha256`.
2. (Opcional) Confira o SHA-256 do `.zip` com o valor do arquivo `.sha256`.
3. Clique com o botão direito no `.zip` → **Extract** → destino `/home/irineulocacaocom/`.
   Resultado: a pasta **nova** `irineu-locacao-cpanel-<VERSÃO>/`, ao lado da atual.
   A pasta `irineu-locacao-cpanel/` (no ar) **não é tocada**.
4. Confira que a pasta nova contém `app.js`, `VERSAO.txt` e `standalone/server.js`.

## 3. Credenciais na nova versão

- Se a versão atual usa o arquivo `irineu-locacao-cpanel/.env.production.local`
  (ative "Mostrar arquivos ocultos"): **copie** (Copy, não Move) esse arquivo para
  `irineu-locacao-cpanel-<VERSÃO>/` e confirme a permissão **600**.
- Se as credenciais estão nas variáveis da tela do Setup Node.js App, não há o que
  fazer: elas continuam valendo, porque o caminho da aplicação não muda.

## 4. Pré-validação da nova versão (opcional — requer Terminal/SSH)

Testa a versão nova numa porta interna, **sem** afetar o site no ar:

```bash
cd ~/irineu-locacao-cpanel-<VERSÃO>
source ~/nodevenv/irineu-locacao-cpanel/22/bin/activate   # ambiente Node 22 da aplicação
PORT=3999 node app.js &                                     # sobe só nesta sessão
sleep 8
for u in / /imoveis /imoveis/1623 /locacao-residencial /locacao-comercial /sitemap.xml /robots.txt /imoveis/99999999; do
  printf '%-24s %s\n' "$u" "$(curl -s -o /dev/null -w '%{http_code}' http://127.0.0.1:3999$u)"
done
kill %1                                                     # encerra o teste
```

Esperado: todas 200, exceto `/imoveis/99999999` = 404. O log deve mostrar
`credenciais da Simob encontradas` e `sharp OK`, sem linhas **ATENÇÃO**.
(Se `/imoveis/1623` não existir mais, use outro código ativo.)

Sem Terminal, pule esta etapa: a validação é feita logo após a troca (etapa 6), com
rollback em menos de 1 minuto.

## 5. Troca de versão (indisponibilidade estimada: até 1 minuto)

Preferencialmente em horário de pouco movimento.

1. **Setup Node.js App** → aplicação do site → **Stop App**.
2. Gerenciador de Arquivos → `/home/irineulocacaocom`:
   1. Renomeie `irineu-locacao-cpanel` → `irineu-locacao-cpanel-anterior-<VERSÃO_ANTERIOR>`
      (ex.: `irineu-locacao-cpanel-anterior-20261109-49936ce`).
   2. Renomeie `irineu-locacao-cpanel-<VERSÃO>` → `irineu-locacao-cpanel`.
3. **Setup Node.js App** → **Start App** (ou Restart).
   - **Não** altere nenhum campo da aplicação.
   - **Não** clique em "Run NPM Install".

Como o nome da pasta da aplicação continua o mesmo, a configuração do Passenger,
o `.htaccess` do domínio, as variáveis do painel e o ambiente Node 22 permanecem
exatamente os mesmos.

## 6. Testes após a troca (5–10 min)

1. Log da aplicação (ex.: `irineu-locacao-cpanel/stderr.log`): linhas
   `credenciais da Simob encontradas`, `sharp OK`, `cache ISR … gravável`; nenhuma **ATENÇÃO**.
2. No navegador (janela anônima):
   - Home, `/imoveis`, `/locacao-residencial`, `/locacao-comercial`, `/anuncie` abrem normalmente.
   - `/imoveis`: clicar em **Busca** e digitar uma palavra inteira sem o campo perder o foco.
   - Campo **Código do imóvel**: digitar um código real + Enter → aparece só aquele imóvel;
     código inexistente (ex.: `999999`) → mensagem "Nenhum imóvel encontrado com o código…".
   - Repetir no celular (botão **Filtros**).
   - Página de um imóvel: fotos, valores e encargos aparecem como antes.
   - `/sitemap.xml` e `/robots.txt` respondem; um endereço inexistente mostra a página 404.
3. O primeiro acesso a cada imóvel pode ser um pouco mais lento (o cache ISR da
   nova versão começa vazio); os seguintes ficam rápidos.

## 7. Rollback (se algo falhar) — menos de 1 minuto

1. **Setup Node.js App** → **Stop App**.
2. Renomeie `irineu-locacao-cpanel` → `irineu-locacao-cpanel-<VERSÃO>-com-falha`.
3. Renomeie `irineu-locacao-cpanel-anterior-<VERSÃO_ANTERIOR>` → `irineu-locacao-cpanel`.
4. **Start App**. O site volta exatamente à versão anterior, com as mesmas credenciais.
5. Se a pasta anterior tiver sido apagada por engano: extraia o
   `backup-irineu-locacao-cpanel-AAAAMMDD.zip` da etapa 1 e repita os passos 2–4.

Guarde o log da aplicação da versão com falha para análise.

## 8. Depois de alguns dias estável

Mantenha a pasta `irineu-locacao-cpanel-anterior-…` e o backup por pelo menos
7 dias. Só então, com aprovação, eles podem ser removidos para liberar espaço.
