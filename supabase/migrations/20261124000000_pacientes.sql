-- =============================================================
-- Fisioterapia - esquema inicial (Supabase / PostgreSQL)
-- Execute no SQL Editor do Supabase (ou via `supabase db push`).
-- =============================================================

create table if not exists public.pacientes (
    id               bigint generated always as identity primary key,
    owner_id         uuid not null default auth.uid() references auth.users (id) on delete cascade,
    nome             text not null check (length(trim(nome)) > 0),
    telefone         text,
    cpf              text not null check (cpf ~ '^[0-9]{11}$'),
    data_nascimento  date not null check (data_nascimento <= current_date),
    endereco         text,
    condicao_clinica text,
    anamnese         text,
    evolucao         text,
    -- caminhos dos arquivos no bucket "imagens-pacientes"
    imagens          text[] not null default '{}',
    created_at       timestamptz not null default now(),
    updated_at       timestamptz not null default now(),
    unique (owner_id, cpf)
);

create index if not exists pacientes_owner_nome_idx on public.pacientes (owner_id, nome);

-- Atualiza updated_at automaticamente
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
    new.updated_at = now();
    return new;
end;
$$;

drop trigger if exists pacientes_set_updated_at on public.pacientes;
create trigger pacientes_set_updated_at
    before update on public.pacientes
    for each row execute function public.set_updated_at();

-- -------------------------------------------------------------
-- Row Level Security: cada usuário só enxerga os próprios pacientes
-- -------------------------------------------------------------
alter table public.pacientes enable row level security;

-- Projetos Supabase novos não concedem acesso automático às tabelas:
-- apenas usuários logados podem acessar (e a RLS abaixo filtra por dono).
revoke all on public.pacientes from anon;
grant select, insert, update, delete on public.pacientes to authenticated;

drop policy if exists "pacientes_select_own" on public.pacientes;
create policy "pacientes_select_own" on public.pacientes
    for select to authenticated using (owner_id = auth.uid());

drop policy if exists "pacientes_insert_own" on public.pacientes;
create policy "pacientes_insert_own" on public.pacientes
    for insert to authenticated with check (owner_id = auth.uid());

drop policy if exists "pacientes_update_own" on public.pacientes;
create policy "pacientes_update_own" on public.pacientes
    for update to authenticated using (owner_id = auth.uid()) with check (owner_id = auth.uid());

drop policy if exists "pacientes_delete_own" on public.pacientes;
create policy "pacientes_delete_own" on public.pacientes
    for delete to authenticated using (owner_id = auth.uid());

-- -------------------------------------------------------------
-- Storage: bucket PRIVADO para as imagens dos pacientes
-- Estrutura dos caminhos: <user_id>/<paciente_id>/<uuid>_<arquivo>
-- -------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('imagens-pacientes', 'imagens-pacientes', false, 15728640,
        array['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/heic', 'application/pdf'])
on conflict (id) do nothing;

drop policy if exists "imagens_select_own" on storage.objects;
create policy "imagens_select_own" on storage.objects
    for select to authenticated
    using (bucket_id = 'imagens-pacientes' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "imagens_insert_own" on storage.objects;
create policy "imagens_insert_own" on storage.objects
    for insert to authenticated
    with check (bucket_id = 'imagens-pacientes' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "imagens_delete_own" on storage.objects;
create policy "imagens_delete_own" on storage.objects
    for delete to authenticated
    using (bucket_id = 'imagens-pacientes' and (storage.foldername(name))[1] = auth.uid()::text);
