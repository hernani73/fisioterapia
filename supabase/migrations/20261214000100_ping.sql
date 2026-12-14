-- Função mínima para o workflow de keep-alive (.github/workflows/supabase-keepalive.yml).
-- Responde só "ok" e não lê nenhuma tabela: serve para a consulta chegar de fato ao
-- banco e contar como atividade, evitando que o Supabase pause o projeto grátis.
create or replace function public.ping()
returns text language sql stable as $$ select 'ok'::text $$;

revoke all on function public.ping() from public;
grant execute on function public.ping() to anon, authenticated;
