update public.plans set
  features = replace(features::text, 'Mais conversas por mês', 'Mais mensagens de IA por mês')::jsonb,
  description = replace(description, 'conversas por mês', 'mensagens de IA por mês');
