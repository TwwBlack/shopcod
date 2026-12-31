# Vendra — Seu Vendedor de IA

Plataforma SaaS que cria um vendedor com inteligência artificial para atender clientes pelo WhatsApp.

## O que faz

- Cadastro e login com e-mail e senha, ou com Google.
- Vendedor de IA configurável por empresa (nome, tom, instruções e mensagem de limite).
- Catálogo de produtos com fotos e vídeos, enviados automaticamente na conversa.
- Atendimento automático no WhatsApp, pela Evolution API.
- Conversas, leads, follow-up automático e métricas.
- Planos Start, Pro e Scale, com limites de vendedores, produtos, conversas, conexões e respostas de IA por mês.
- Painel de uso de IA para o cliente e para a administração, com alertas de limite.
- Assinaturas e pagamentos pela Cakto.

## Tecnologia

- React e TanStack Start (interface e servidor), com Vite, Nitro e TypeScript.
- Banco de dados e autenticação: Supabase, self-hosted em Docker.
- Inteligência artificial: API da OpenAI.
- WhatsApp: Evolution API.
- Pagamentos: Cakto.

## Ambiente de produção

Roda em uma VPS Ubuntu, com Bun, como serviço systemd (`shopcod`), atrás de um proxy Caddy com HTTPS. O site é montado e executado sem depender de serviços de terceiros.

## Configuração

As variáveis ficam em `/etc/shopcod.env` no servidor. Nunca coloque valores de chaves no repositório.

Variáveis principais (apenas os nomes):

- SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, SUPABASE_SERVICE_ROLE_KEY
- VITE_SUPABASE_URL, VITE_SUPABASE_PUBLISHABLE_KEY
- OPENAI_API_KEY
- EVOLUTION_API_URL, EVOLUTION_API_KEY, EVOLUTION_WEBHOOK_SECRET, EVOLUTION_WEBHOOK_URL
- CAKTO_CLIENT_ID, CAKTO_CLIENT_SECRET, CAKTO_WEBHOOK_SECRET
- CRON_SECRET

## Instalar e atualizar

1. Instale as dependências: bun install
2. Gere a versão de produção: NITRO_PRESET=node-server bun run build
3. Reinicie o serviço: systemctl restart shopcod

Reinicie o serviço sempre depois do build. O build troca os nomes dos arquivos, e um serviço que não foi reiniciado procura arquivos que já não existem.

## Tarefas automáticas

Um agendador diário (/etc/cron.d/vendra-avisos) chama o endpoint /api/public/cron/notifications com o CRON_SECRET. Esse endpoint envia os avisos periódicos, como vencimento de plano e uso alto de IA.

## Banco de dados

As migrations ficam em drizzle/migrations/. Cada uma deve ser aplicada uma única vez, na ordem. Não reaplique migrations antigas: a 0018, por exemplo, redefine os limites dos planos.

## Segurança

Arquivos com chaves (.env e similares) não são versionados. Se uma chave aparecer em um commit, troque-a no serviço de origem.
