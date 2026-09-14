# Publicacao na Hostinger

Este projeto nao e um site estatico. Ele usa TanStack Start e precisa ser publicado como aplicacao Node.js para que as rotas server-side funcionem.

## Antes de publicar

1. A configuração de domínio está pausada temporariamente; o ambiente atual usa `shopcod.lovable.app`.
2. Crie uma aplicacao Node.js no painel da Hostinger.
3. Envie o conteudo deste pacote para o diretorio da aplicacao.
4. Instale uma versao de Node compativel com o projeto e execute `npm install` ou `bun install --frozen-lockfile`.
5. Copie `.env.example` para `.env` somente no servidor e preencha as variaveis reais no painel da Hostinger. Nunca publique `.env` no ZIP ou no repositorio.
6. Execute `npm run build` ou `bun run build`.
7. Configure o arquivo de inicializacao como `server.mjs`. Alternativamente, use o comando `npm run start` (ele executa `node .output/server/index.mjs`).
8. Aponte o dominio para essa aplicacao Node, nao para uma pasta estatica em `public_html`.

O diretorio de entrada da aplicacao deve ser a pasta que contem `package.json` e `server.mjs`. O arquivo de inicializacao e `server.mjs`.

## Validacao obrigatoria

Depois de iniciar ou reiniciar a aplicacao, teste:

```bash
curl -i -X POST https://shopcod.lovable.app/api/public/webhooks/cakto \
  -H 'Content-Type: application/json' \
  --data '{}'
```

Um `404` do LiteSpeed significa que o dominio ainda nao esta chegando na aplicacao Node. Com a aplicacao conectada, a rota deve responder com um status da aplicacao, normalmente `503` sem configuracao ou `401` sem assinatura valida.

## Cakto

Configure no painel da Cakto:

```text
https://shopcod.lovable.app/api/public/webhooks/cakto
```

Configure tambem `CAKTO_WEBHOOK_SECRET` no ambiente de producao. O endpoint espera `POST`, `X-Cakto-Timestamp` e `X-Cakto-Signature`.

## Banco e servicos

Configure as variaveis do Supabase, Cakto, WhatsApp e IA listadas em `.env.example`. Aplique as migrations do diretorio `drizzle/migrations` no banco de producao antes de liberar o sistema.