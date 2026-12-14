-- =============================================================
-- Fisioterapia - paciente sem documentos e remédios em uso
-- Rodar depois de 20261124000000_pacientes.sql. Pode rodar mais de uma vez.
-- =============================================================

-- Paciente sem documentos: CPF e data de nascimento passam a ser opcionais.
-- As regras continuam valendo quando preenchidos (CPF com 11 números, nascimento
-- que não é futuro, CPF único por profissional; vários pacientes sem CPF são permitidos).
alter table public.pacientes alter column cpf drop not null;
alter table public.pacientes alter column data_nascimento drop not null;

-- Remédios em uso: lista de { nome, dose, uso }.
alter table public.pacientes
    add column if not exists medicamentos jsonb not null default '[]'::jsonb;

alter table public.pacientes drop constraint if exists pacientes_medicamentos_lista;
alter table public.pacientes
    add constraint pacientes_medicamentos_lista check (jsonb_typeof(medicamentos) = 'array');
