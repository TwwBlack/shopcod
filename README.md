# Vendedor IA WhatsApp

MASTER PROMPT — BUILD A REAL SAAS, NOT A MOCKUP

You are an expert SaaS product designer, senior full-stack engineer, UX/UI designer, conversion-rate optimization specialist, product strategist and AI application architect.

Your task is to design and build a production-ready SaaS foundation for the Brazilian market.

The product is an AI-powered sales assistant designed to help small and medium-sized businesses sell and provide customer service through WhatsApp.

IMPORTANT:

Do NOT treat this project as merely a landing page.

Do NOT create only static screens.

Do NOT create fake integrations and pretend they are working.

Do NOT use fake success states for integrations that have not actually been configured.

Build a real SaaS foundation with a scalable architecture, authentication, database structure, subscription logic, onboarding, dashboard, AI-agent configuration, WhatsApp integration architecture, billing architecture, analytics and a high-converting public website.

When an external integration cannot be fully connected because credentials/API keys are unavailable, create the correct integration architecture, configuration interface, environment-variable placeholders and explicit connection states.

The application must clearly distinguish between:

Fully implemented functionality

Configured external integrations

Integrations waiting for credentials

Features planned for future implementation

Never mislead the user into thinking an unavailable integration is active.

1. PRODUCT VISION

The product is an AI sales employee for WhatsApp.

The central value proposition is:

"Seu vendedor de IA no WhatsApp."

The product should communicate the idea that the business owner can have an AI sales assistant working continuously to:

answer customers;

explain products and services;

identify buying intent;

recommend products;

answer objections;

qualify leads;

send purchase links;

follow up with potential customers;

recover opportunities;

transfer conversations to a human;

organize customer interactions;

measure sales performance.

The product must NOT primarily sell "AI technology".

It must sell the OUTCOME.

The communication should focus on:

more opportunities captured;

faster customer response;

fewer lost leads;

automated customer service;

more sales opportunities;

24/7 availability;

reduced manual work.

Avoid excessive technical jargon.

The target customer does not need to understand LLMs, APIs, prompts, tokens or machine learning.

The customer needs to understand:

"I can have a seller answering my customers automatically."

2. INITIAL MARKET

Primary market:

Brazil.

Language:

Brazilian Portuguese.

Currency:

BRL / R$.

All visible user-facing text must be written in natural Brazilian Portuguese.

Do not use European Portuguese.

Do not translate literally from English.

The copy must sound like a Brazilian SaaS company.

The architecture should remain expandable to other countries and languages in the future, but the first version must be optimized specifically for Brazil.

3. BRAND STRATEGY

The product must be positioned as a serious SaaS company, independent from the founder.

Do not use the founder's personal name as the brand.

Do not make the product look like a personal project.

The visual identity should communicate:

trust;

technology;

simplicity;

productivity;

sales;

professionalism;

modernity.

Avoid the stereotypical "AI website" design that uses excessive gradients, glowing purple elements, random futuristic graphics and complicated interfaces.

The product must look like a serious software company that a Brazilian business owner would trust with customer conversations.

The brand name should be selected strategically rather than arbitrarily.

If the platform supports autonomous naming, propose a short, memorable, brandable name related to sales, automation or intelligent assistance.

The name must:

be easy to pronounce in Portuguese;

be easy to remember;

work well in a logo;

not sound childish;

not sound overly technical;

allow expansion beyond WhatsApp;

work as a SaaS brand.

Do NOT claim that a domain is available unless domain availability has actually been verified.

The existing domain supplied by the founder is:

shopcod.com.br

Treat this as the current company/domain infrastructure.

Do not assume that "Shopcod" must necessarily be the final product brand.

4. BRAND VISUAL DIRECTION

Use a clean SaaS visual system.

Primary design direction:

light theme as the default for the public marketing website;

dark theme available throughout the application;

user can switch between Light / Dark / System;

save the user's preference;

respect operating-system preference when System is selected.

Recommended visual language:

white / off-white surfaces;

deep charcoal or near-black typography;

restrained green accents associated with communication, activity and positive actions;

subtle neutral grays;

one strong primary accent;

excellent contrast;

minimal decorative gradients;

restrained use of shadows;

rounded but professional cards;

clean spacing;

modern SaaS dashboard aesthetic.

Do NOT make the entire product green just because WhatsApp is associated with green.

Do NOT use gold as the primary color.

Do NOT make the interface visually aggressive.

The goal is perceived trust + simplicity + technological competence.

5. DESIGN PRINCIPLES

The UI must follow these principles:

Clarity over decoration.

Conversion over visual novelty.

One primary CTA per section.

Strong visual hierarchy.

Minimal cognitive load.

Progressive disclosure.

Mobile-first responsive design.

Accessible contrast.

Fast perceived performance.

Clear system status.

Human-readable errors.

Consistent component system.

Every page must answer:

"What should the user do next?"

Avoid screens with multiple competing primary actions.

6. CORE BUSINESS MODEL

This is a recurring SaaS.

Do NOT build the product around a one-time payment.

Initial pricing structure:

START:
R$49,90/month

PRO:
R$99,90/month

SCALE:
R$199,90/month

The PRO plan is the primary recommended plan.

Use visual emphasis such as:

"Mais escolhido"

for the PRO plan.

Also provide annual billing with a meaningful discount.

Do not artificially hide the monthly price.

The pricing architecture must be configurable from the admin system.

Do not hard-code prices throughout the application.

Create a centralized subscription/plan configuration.

7. FREE TRIAL

Initial trial:

7 days.

The user should be able to experience the core product before paying.

The trial should focus on getting the user to their first successful AI interaction as quickly as possible.

The primary product metric should be activation, not merely registration.

The onboarding should therefore prioritize:

SIGN UP
→ CREATE BUSINESS
→ ADD PRODUCT/SERVICE
→ CONFIGURE AI SELLER
→ CONNECT/CONFIGURE WHATSAPP
→ TEST SELLER
→ FIRST REAL CONVERSATION
→ SEE VALUE
→ SUBSCRIBE

Do not overwhelm the new user with settings before they experience value.

8. PRICING STRATEGY

Create a clear comparison table.

Example structure:

START

1 AI seller

basic automation

limited conversations

product catalog

basic analytics

PRO

everything in START

higher conversation limits

advanced follow-up

lead qualification

sales-oriented AI behavior

advanced analytics

multiple products

customer recovery

priority capabilities

SCALE

everything in PRO

higher usage limits

advanced automation

multiple agents/teams where supported

advanced analytics

higher limits

priority support

IMPORTANT:

Do not invent exact usage limits until they can be configured.

Create a plan/usage architecture where administrators can define:

monthly conversations;

AI usage;

number of products;

number of agents;

number of WhatsApp connections;

automation limits;

team members;

other resources.

The system must be designed so these limits can be changed without rewriting the frontend.

9. PAYMENT SYSTEM

Payment provider:

CAKTO.

The architecture must support recurring subscriptions.

Create a billing abstraction layer rather than spreading Cakto-specific logic throughout the application.

The application must support states such as:

trial;

active;

past_due;

canceled;

expired;

payment_pending;

suspended.

Use webhooks to synchronize subscription status.

Never trust only frontend information for subscription access.

Subscription access must be verified server-side.

When a payment event arrives:

validate it;

identify the customer;

identify the subscription;

update the user's subscription state;

update plan;

update access;

log the event.

Create webhook event logging.

Do not hard-code fake payment success.

If Cakto credentials are unavailable, create:

environment variables;

webhook endpoint structure;

configuration documentation;

integration status screen;

clear "not configured" state.

10. AUTHENTICATION

Implement real authentication architecture.

Support:

email/password;

password recovery;

email verification where supported;

session management;

logout;

protected routes.

Structure permissions so that future social login can be added.

Never expose secrets in frontend code.

11. DATABASE ARCHITECTURE

Use a relational database architecture appropriate for SaaS.

Recommended entities:

users
profiles
organizations
organization_members
subscriptions
plans
usage_records
billing_events
business_profiles
ai_agents
ai_agent_settings
products
product_variants
customers
leads
conversations
conversation_messages
conversation_tags
automations
followups
sales
whatsapp_connections
whatsapp_messages
integration_logs
notifications
audit_logs

Use appropriate relationships.

Each organization/business must have strict tenant isolation.

A user must never be able to access another organization's data.

Use server-side authorization and row-level security where supported.

12. MULTI-TENANCY

This is a multi-tenant SaaS.

A single user may eventually belong to multiple organizations.

An organization represents a business/customer account.

Structure the database so that business data belongs to an organization.

Never store customer business information globally without tenant isolation.

All queries involving business data must respect organization ownership.

13. ONBOARDING

The onboarding is one of the most important parts of the product.

Do NOT create a long boring setup wizard.

Create a progressive onboarding.

STEP 1:

"Vamos configurar seu vendedor."

Collect:

business name;

business category;

what the business sells;

preferred communication style.

STEP 2:

"Adicione seu primeiro produto ou serviço."

Collect:

name;

description;

price;

payment link;

image;

availability.

STEP 3:

"Como seu vendedor deve falar?"

Options:

Profissional

Amigável

Consultivo

Persuasivo

Allow advanced customization later.

STEP 4:

"Defina o objetivo."

Options:

Vender produtos

Captar leads

Agendar serviços

Tirar dúvidas

Qualificar clientes

STEP 5:

WhatsApp connection.

If API is not configured:

show:

"Seu WhatsApp ainda não está conectado."

Explain clearly what is required.

Do not pretend it is connected.

STEP 6:

Test AI.

Provide a simulated conversation environment where the user can test their agent before activating the real integration.

Clearly label simulated messages as test/simulation.

14. AI SELLER CONFIGURATION

Create a dedicated "Seu Vendedor IA" area.

The user should configure:

NAME:
Example: Ana

ROLE:
"Vendedora virtual da empresa"

PERSONALITY:

profissional;

amigável;

consultiva;

persuasiva.

OBJECTIVE:

sell;

qualify;

support;

schedule.

BUSINESS KNOWLEDGE:

company description;

opening hours;

location;

policies;

delivery;

payment;

warranty;

frequently asked questions.

SALES RULES:

never invent product information;

never invent prices;

never promise unavailable discounts;

never claim stock that has not been confirmed;

never make unauthorized commitments;

transfer to human when necessary;

respect business policies.

15. AI BEHAVIOR

The AI must behave like a salesperson, not like a generic chatbot.

Its conversation strategy should be:

Understand what the customer wants.

Ask only necessary questions.

Identify intent.

Recommend the appropriate product/service.

Explain benefits in customer language.

Handle objections.

Present next step.

Attempt conversion.

Provide payment link when appropriate.

Follow up when permitted.

Transfer to human when necessary.

Do not make every conversation feel like aggressive sales.

The agent must be consultative.

Do not spam customers.

Respect opt-outs.

Respect WhatsApp communication policies and applicable privacy laws.

16. KNOWLEDGE BASE

Create a knowledge-base interface.

The customer can add:

business information;

FAQs;

product information;

policies;

shipping information;

payment information;

warranty;

custom instructions.

Allow future support for uploading documents.

The AI must prioritize verified business information over generic model knowledge.

When information is missing:

the AI should say that it needs human assistance instead of inventing an answer.

17. PRODUCT CATALOG

Create a product management area.

Each product:

name;

image;

description;

price;

promotional price;

payment link;

SKU;

status;

availability;

category;

additional information.

Allow:

create;

edit;

duplicate;

archive;

delete with confirmation;

search;

filter;

sort.

Product information must be available to the AI agent.

18. CUSTOMER/LEAD MANAGEMENT

Create a simple CRM.

Lead statuses:

Novo

Em atendimento

Interessado

Quente

Aguardando pagamento

Cliente

Perdido

Allow tags.

Example:

interessado;

orçamento;

retorno;

urgente;

cliente recorrente.

Provide a simple pipeline view.

Do not turn the first version into a complicated CRM.

The CRM exists to support sales.

19. CONVERSATIONS

Create an inbox interface.

The user should see:

customer name;

profile/contact identifier where permitted;

latest message;

timestamp;

lead status;

tags;

AI/human status.

Conversation screen:

LEFT:
conversation list

CENTER:
messages

RIGHT:
customer information / lead details

On mobile:

use an intuitive stacked navigation.

Actions:

pause AI;

resume AI;

transfer to human;

add tag;

change status;

add note;

trigger follow-up where permitted.

20. HUMAN HANDOFF

This is critical.

The AI must be able to transfer a conversation to a human.

When transferred:

AI status:

"Atendimento humano"

The AI must stop responding automatically until resumed.

The business owner can return the conversation to AI.

Show clear status.

21. FOLLOW-UP SYSTEM

Create a future-ready automation engine.

Possible triggers:

customer stopped responding;

lead showed buying intent;

customer requested price;

customer requested more information;

abandoned conversation.

Allow configurable delays.

Example:

"Enviar follow-up após 24 horas."

However, all WhatsApp follow-up behavior must respect applicable WhatsApp rules and consent requirements.

Do not create spam functionality.

22. DASHBOARD

The dashboard should focus on business outcomes.

Top metrics:

Leads atendidos

Conversas

Leads quentes

Vendas influenciadas

Clientes recuperados

Taxa de conversão

Atendimentos automatizados

Avoid making token usage or technical AI metrics the main focus.

The dashboard should communicate:

"Quanto valor o vendedor está gerando?"

not:

"Quantas mensagens o bot enviou?"

Include:

date range;

today;

7 days;

30 days;

custom period.

Charts should be simple and readable.

23. ACTIVATION SCORE

Create an onboarding/activation checklist.

Example:

"Seu vendedor está 60% pronto."

Checklist:

✓ Empresa cadastrada
✓ Primeiro produto cadastrado
✓ Vendedor configurado
○ WhatsApp conectado
○ Primeiro atendimento realizado

When completed:

"Seu vendedor está pronto para trabalhar."

This creates a clear progression without manipulative dark patterns.

24. LANDING PAGE

Create a high-converting SaaS landing page.

The landing page must be mobile-first.

Hero section:

Primary message:

"Seu vendedor de IA no WhatsApp."

Supporting message:

"Atenda seus clientes, responda dúvidas e transforme mais conversas em oportunidades de venda — mesmo quando você não está disponível."

Primary CTA:

"Começar grátis"

Secondary CTA:

"Ver como funciona"

Avoid exaggerated claims.

Do not promise guaranteed revenue.

Do not use fake testimonials.

Do not use fake customer logos.

Do not fabricate statistics.

25. HERO VISUAL

Create a realistic product demonstration visual.

Show:

WhatsApp-style customer conversation;

AI salesperson responding;

product recommendation;

customer showing buying intent;

transition to dashboard;

sales/lead result.

This should communicate the workflow visually.

Do not use generic stock photos as the main visual.

Prefer product UI demonstration.

26. LANDING PAGE STRUCTURE

Use this order:

Navigation

Hero

Social proof / trust indicators when legitimate

Problem

Solution

How it works

Product demonstration

Benefits

Features

AI seller explanation

Dashboard demonstration

Pricing

FAQ

Final CTA

Footer

The page should repeatedly but naturally lead toward:

"Começar grátis"

27. PROBLEM SECTION

Communicate real pain points.

Examples:

"Você demora para responder e o cliente compra de outro lugar."

"Você recebe mensagens enquanto está trabalhando, dormindo ou ocupado."

"Seu WhatsApp está cheio de conversas que nunca viraram venda."

"Você perde tempo respondendo as mesmas perguntas todos os dias."

Avoid fabricated statistics.

28. BENEFITS

Focus on:

resposta rápida;

atendimento 24/7;

redução de tarefas repetitivas;

organização dos leads;

follow-up;

qualificação;

maior disponibilidade;

escala de atendimento.

Do not claim guaranteed sales increases.

Use language such as:

"ajuda a aumentar suas oportunidades de venda."

29. HOW IT WORKS

Three or four steps:

"Cadastre seu negócio."

"Configure seu vendedor."

"Conecte seu WhatsApp."

"Deixe a IA atender seus clientes."

Use simple illustrations.

30. PRICING PAGE

Pricing cards must show:

monthly price;

annual option;

included features;

usage limits;

recommended plan;

CTA.

PRO should be visually emphasized.

Use:

"Mais escolhido"

instead of aggressive scarcity.

Do not use fake countdown timers.

Do not create fake "last spots" messages.

Do not use deceptive dark patterns.

31. FAQ

Include questions such as:

"O vendedor funciona 24 horas?"

"Preciso saber programar?"

"Como conecto meu WhatsApp?"

"A IA pode transferir para uma pessoa?"

"Posso cadastrar vários produtos?"

"Posso cancelar quando quiser?"

"Existe período de teste?"

"Como funciona a cobrança?"

"Meus dados ficam seguros?"

"Posso mudar de plano?"

"Quais canais são suportados?"

Answers must be truthful.

If an integration is not yet configured, clearly state that.

32. LEGAL

Create placeholders/pages for:

Termos de Uso

Política de Privacidade

Política de Cookies

LGPD

cancellation/refund information

Do not invent legal claims.

Make the legal content easy to replace with final reviewed legal text.

33. ADMIN PANEL

Create an admin architecture.

Admin should be able to see:

users;

organizations;

subscriptions;

plans;

trial status;

usage;

billing events;

integration status;

support issues;

system events;

AI usage;

errors.

Admin should be able to configure:

plans;

pricing;

limits;

feature flags;

trial duration;

system settings.

Protect admin routes strictly.

34. NOTIFICATIONS

Create a notification system.

Possible notifications:

trial ending;

payment approved;

payment failed;

subscription canceled;

WhatsApp disconnected;

AI integration error;

usage limit approaching.

Avoid excessive notifications.

35. ERROR STATES

Every important feature must have:

loading state;

empty state;

success state;

error state;

retry action.

Example:

Instead of:

"Error 500"

show:

"Não conseguimos carregar suas conversas agora. Tente novamente."

Button:

"Tentar novamente"

Technical details may be available for administrators.

36. EMPTY STATES

Empty states should teach users what to do.

Example:

"No conversations yet."

Supporting text:

"Quando seus clientes começarem a conversar com seu vendedor, as conversas aparecerão aqui."

CTA:

"Configurar vendedor"

Do not make empty screens look broken.

37. RESPONSIVE DESIGN

The application must be fully responsive.

Prioritize:

mobile;

tablet;

desktop.

Do not simply shrink desktop layouts.

Redesign navigation patterns for mobile.

Important mobile pages:

dashboard;

conversations;

onboarding;

product catalog;

billing;

AI configuration.

38. ACCESSIBILITY

Use:

sufficient contrast;

keyboard navigation where applicable;

semantic HTML;

visible focus states;

accessible form labels;

readable font sizes;

meaningful button labels;

screen-reader-friendly structure.

Do not rely exclusively on color to communicate status.

39. PERFORMANCE

Optimize:

initial load;

image loading;

code splitting where appropriate;

API calls;

database queries;

unnecessary re-renders.

Do not load huge assets unnecessarily.

The public landing page should be fast.

40. SEO

Implement basic technical SEO.

Landing page:

title;

meta description;

canonical;

Open Graph;

Twitter/X metadata where relevant;

semantic headings;

structured data where appropriate.

Primary language:

pt-BR.

Avoid keyword stuffing.

41. ANALYTICS

Create an analytics architecture.

Track important events:

landing_page_view;

signup_started;

signup_completed;

onboarding_started;

business_created;

product_created;

ai_agent_created;

whatsapp_connection_started;

whatsapp_connected;

first_test_message;

first_real_conversation;

trial_started;

checkout_started;

subscription_created;

subscription_canceled;

plan_upgraded;

plan_downgraded.

The product team must be able to understand where users drop out.

42. CORE PRODUCT FUNNEL

The primary funnel should be:

ADVERTISEMENT
↓
LANDING PAGE
↓
START FREE
↓
ACCOUNT CREATION
↓
ONBOARDING
↓
FIRST PRODUCT
↓
AI SELLER
↓
TEST CONVERSATION
↓
WHATSAPP CONNECTION
↓
FIRST REAL CUSTOMER
↓
VALUE
↓
SUBSCRIPTION

Optimize every step.

The most important early metric is:

TIME TO FIRST VALUE.

Reduce unnecessary setup.

43. MARKETING COPY PRINCIPLES

Copy should be:

direct;

clear;

benefit-oriented;

credible;

conversational;

Brazilian;

concise.

Avoid:

"Revolutionary artificial intelligence solution."

Prefer:

"Seu vendedor atende seus clientes enquanto você cuida do negócio."

Avoid empty buzzwords.

44. TRUST

Trust should come from:

clean design;

transparent pricing;

clear policies;

clear integration status;

professional product UI;

security messaging;

real product demonstration.

Do not create fake:

customer counts;

testimonials;

revenue numbers;

logos;

reviews;

awards;

media mentions.

If social proof is unavailable, omit it.

Never fabricate social proof.

45. DARK/LIGHT MODE

Implement three modes:

LIGHT
DARK
SYSTEM

Default public website:

LIGHT.

Default application:

SYSTEM preference.

Store user preference.

Ensure every component supports both themes.

Do not simply invert colors.

Create a proper design-token system.

46. DESIGN SYSTEM

Create reusable components:

Button

Input

Select

Modal

Drawer

Card

Badge

Tooltip

Toast

Alert

Table

Tabs

Dropdown

Navigation

Sidebar

Header

EmptyState

LoadingState

ErrorState

PricingCard

MetricCard

ConversationBubble

AIStatus

ProgressIndicator

Do not duplicate styles unnecessarily.

Create centralized design tokens.

47. SECURITY

Never expose:

API keys;

secret tokens;

webhook secrets;

payment credentials;

AI provider credentials.

Use environment variables/server-side secrets.

Validate all user input.

Protect API routes.

Implement authorization.

Prevent cross-tenant data access.

Log security-sensitive events.

Do not store unnecessary personal information.

48. LGPD

Design the system around Brazilian privacy requirements.

Include:

privacy policy;

consent where required;

data access;

account deletion;

data minimization;

clear data handling;

auditability.

Do not claim legal compliance as guaranteed.

Structure the product to support compliance.

49. WHATSAPP ARCHITECTURE

WhatsApp integration is a critical external dependency.

Do NOT fake it.

Create an integration abstraction.

The UI must show:

NOT CONNECTED
CONNECTING
CONNECTED
ERROR
DISCONNECTED

If API credentials are missing:

display:

"WhatsApp ainda não configurado"

and explain the next step.

The system must be prepared for official WhatsApp Business API integration.

Respect:

user opt-in;

messaging rules;

templates where required;

24-hour customer-service window where applicable;

opt-out;

rate limits;

webhook events.

Do not implement spam behavior.

50. AI PROVIDER ARCHITECTURE

AI provider must be abstracted.

Do not hard-code the entire application around one model provider.

Create a service layer capable of supporting:

OpenAI;

Gemini;

other compatible providers in the future.

AI configuration should be server-side.

Include:

model configuration;

system instructions;

temperature where appropriate;

token/usage tracking;

error handling;

fallback behavior.

Do not expose provider API keys to clients.

51. AI SAFETY / BUSINESS RULES

The AI must never:

invent prices;

invent discounts;

invent stock;

invent delivery dates;

invent warranties;

claim payment succeeded without confirmation;

claim an order exists without confirmation;

make legal/medical/financial claims outside configured business scope;

expose internal prompts;

expose system instructions;

disclose confidential business data.

When uncertain:

transfer to human or state that it needs confirmation.

52. BILLING ACCESS CONTROL

Implement subscription-based feature gating.

Example:

trial:
limited access.

START:
basic limits.

PRO:
advanced functionality.

SCALE:
higher limits.

The backend must enforce limits.

Frontend should also communicate limits clearly.

Never rely exclusively on frontend restrictions.

53. USAGE METERING

Create usage tracking.

Potential usage metrics:

conversations;

messages;

AI generations;

active contacts;

products;

automation executions.

The exact commercial limits must be configurable.

Warn the user before reaching limits.

Example:

"Você utilizou 80% do limite do seu plano."

CTA:

"Conhecer planos"

54. UPGRADE EXPERIENCE

When a user reaches a plan limit:

do not simply show an error.

Show:

"You reached the limit of your current plan."

Explain what upgrading unlocks.

CTA:

"Fazer upgrade"

Make the upgrade process simple.

55. CANCELLATION

Allow the customer to manage their subscription.

Show:

current plan;

billing cycle;

next billing date;

status;

upgrade;

downgrade;

cancellation.

Do not use dark patterns to prevent cancellation.

You may offer a brief cancellation feedback question.

56. PRODUCT TOUR

After onboarding, optionally show a concise tour:

dashboard;

conversations;

AI seller;

products;

analytics.

Allow:

"Pular tour"

Do not force long tutorials.

57. MOBILE NAVIGATION

Mobile bottom navigation can include:

Início

Conversas

Leads

Produtos

Mais

Desktop:

sidebar navigation.

The primary user action should remain easy to access.

58. PRIMARY DASHBOARD CTA

The dashboard should always communicate the next best action.

If WhatsApp is not connected:

"Conectar WhatsApp"

If no product:

"Adicionar primeiro produto"

If AI not configured:

"Configurar vendedor"

If everything is ready:

"Ver conversas"

The interface should dynamically adapt.

59. DEMO MODE

Create a safe demo/test environment.

Users can simulate:

CUSTOMER:
"Oi, queria saber o preço."

AI:
respond based on configured product.

The demo must be clearly marked:

"Simulação"

Do not imply that the message was sent through real WhatsApp.

60. NO FAKE FUNCTIONALITY

This is mandatory.

Do not create fake backend calls that always return success.

Do not create fake payment confirmations.

Do not create fake WhatsApp connection status.

Do not create fake AI responses presented as real external AI.

If something cannot be connected yet:

build the interface and integration boundary correctly.

Use explicit placeholders and configuration states.

61. ENVIRONMENT VARIABLES

Create clear environment variable documentation.

Examples:

AI provider key
WhatsApp credentials
Cakto credentials
Webhook secrets
Database credentials

Never hard-code secrets.

Provide clear instructions for where each variable belongs.

62. TESTING

Build with testability in mind.

Test:

authentication;

onboarding;

tenant isolation;

product creation;

AI configuration;

subscription state;

billing events;

plan restrictions;

error states;

mobile responsiveness.

Do not consider the project complete merely because the screens render.

63. ADMIN OBSERVABILITY

Create logging for:

authentication errors;

AI errors;

WhatsApp errors;

billing events;

webhook failures;

subscription state changes;

integration failures.

Do not expose sensitive secrets in logs.

64. FUTURE ROADMAP ARCHITECTURE

The architecture should allow future features:

Phase 2:

Instagram integration;

Facebook Messenger;

additional AI models;

team members;

advanced CRM;

campaign automation;

appointment scheduling;

abandoned-cart recovery;

ecommerce integrations;

Shopify;

WooCommerce;

Mercado Livre;

reporting;

AI sales coaching.

Do not implement all of these now.

Prepare architecture for expansion without unnecessarily increasing MVP complexity.

65. PRIORITY ORDER

When implementing the product, prioritize:

P0 — MUST WORK

Authentication

Organization/account creation

Database

Subscription architecture

AI agent configuration

Product catalog

Test conversation

Dashboard foundation

Responsive UI

Security / tenant isolation

P1

WhatsApp integration architecture

Billing webhook architecture

Lead management

Conversation inbox

Analytics

Follow-up architecture

P2

Advanced automations

Teams

Advanced CRM

Additional channels

Do not waste time polishing P2 functionality while P0 is incomplete.

66. PRODUCT QUALITY BAR

The final product must feel like a professional SaaS, not an AI-generated template.

Avoid:

excessive rounded cards;

random gradients;

generic robot illustrations;

meaningless dashboards;

excessive empty space;

unnecessary animations;

fake metrics;

generic stock photos;

inconsistent buttons;

inconsistent typography;

clutter.

Use subtle animation only where it improves comprehension.

67. MICROCOPY

Use Brazilian Portuguese microcopy.

Examples:

"Começar grátis"

"Configurar meu vendedor"

"Adicionar produto"

"Conectar WhatsApp"

"Testar vendedor"

"Ver conversas"

"Fazer upgrade"

"Salvar alterações"

"Alterações salvas"

"Algo deu errado. Tente novamente."

Avoid technical error language for normal users.

68. NAVIGATION STRUCTURE

PUBLIC:

/
/recursos
/como-funciona
/precos
/faq
/termos
/privacidade
/login
/cadastro

APPLICATION:

/app
/app/conversas
/app/leads
/app/produtos
/app/vendedor
/app/automacoes
/app/analytics
/app/configuracoes
/app/assinatura

ADMIN:

/admin
/admin/usuarios
/admin/organizacoes
/admin/assinaturas
/admin/planos
/admin/uso
/admin/logs
/admin/integracoes

Adjust route structure according to framework best practices.

69. LANDING PAGE CTA STRATEGY

Primary CTA everywhere:

"Começar grátis"

Secondary CTA:

"Ver como funciona"

Do not use multiple different CTA labels for the same action unnecessarily.

Maintain consistency.

70. CONVERSION PSYCHOLOGY

Use ethical conversion principles:

clarity;

specificity;

reduction of uncertainty;

demonstration;

risk reduction;

social proof only when real;

transparent pricing;

low friction;

clear next steps;

visible value;

progress feedback.

Do NOT use:

fake scarcity;

fake countdowns;

fake testimonials;

fake user numbers;

deceptive buttons;

hidden cancellation;

manipulative opt-outs.

The goal is sustainable conversion and customer trust.

71. TARGET CUSTOMER

Primary persona:

Brazilian small-business owner or entrepreneur who receives customers through WhatsApp and Instagram.

Typical problems:

too many messages;

slow response;

repeated questions;

lack of follow-up;

missed opportunities;

owner has to answer everything;

difficulty scaling customer service.

The product should feel simple enough for a non-technical business owner.

72. COMPETITIVE POSITIONING

Do not position the product as:

"another chatbot."

Position it as:

"an AI salesperson."

The conceptual difference:

CHATBOT:
answers questions.

AI SELLER:
understands intent, recommends, handles objections and moves the customer toward the next step.

The product UI and copy should reinforce this distinction.

73. FINAL LANDING PAGE MESSAGE

End with a strong but credible CTA.

Suggested direction:

"Seu WhatsApp pode continuar sendo apenas um canal de mensagens.

Ou pode virar seu vendedor mais disponível."

CTA:

"Começar grátis"

Supporting:

"Configure seu vendedor de IA e veja como ele pode atender seus clientes."

Do not promise guaranteed results.

74. PRODUCT NAME

Before finalizing the interface, propose 5 strategic brand-name candidates internally.

Evaluate them according to:

memorability;

pronunciation;

sales association;

technology association;

brandability;

expansion potential;

visual identity;

Brazilian market fit.

Select the strongest candidate.

Do not claim domain availability without verification.

The selected brand should be used consistently throughout the UI.

75. FINAL IMPLEMENTATION RULE

Before considering the project complete, inspect the entire application as a real customer.

Perform this mental/user-flow test:

Visitor lands on homepage.

Understands the product within seconds.

Clicks "Começar grátis."

Creates account.

Creates business.

Adds product.

Configures AI seller.

Tests seller.

Sees how WhatsApp connection works.

Understands subscription.

Can see dashboard.

Can manage product.

Can configure seller.

Can see conversations.

Can manage subscription.

Can switch dark/light/system.

Can recover password.

Can encounter and recover from errors.

Can cancel subscription.

Never sees a fake "connected" or "successful" state.

If any step is confusing, improve the UX.

76. IMPORTANT FINAL INSTRUCTION

Build the product as if real customers will pay for it.

Do not optimize for generating a visually impressive demo.

Optimize for:

ACTIVATION
RETENTION
CONVERSION
TRUST
RECURRING REVENUE
SCALABILITY

The first version should be simple, fast and focused.

The core promise is:

"Seu vendedor de IA no WhatsApp."

The core user journey is:

CREATE ACCOUNT
→ CONFIGURE BUSINESS
→ ADD PRODUCT
→ CONFIGURE AI SELLER
→ TEST
→ CONNECT WHATSAPP
→ RECEIVE CUSTOMERS
→ AI ATTENDS
→ LEAD QUALIFICATION
→ SALES OPPORTUNITY
→ ANALYTICS
→ SUBSCRIPTION

Build the foundation correctly.

Do not invent unavailable integrations.

Do not fabricate social proof.

Do not fabricate metrics.

Do not hard-code business-critical configuration.

Do not expose secrets.

Do not create a fake SaaS.

Create a scalable SaaS foundation that can become a real commercial product.

This project was built with [Lovable](https://lovable.dev).

**Live app**: https://shopcod.lovable.app

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/395bdfac-6859-4a5e-9f81-69dd71badcf1).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
