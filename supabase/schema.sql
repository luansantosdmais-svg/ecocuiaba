-- =====================================================================
-- EcoCuiabá — Schema PostgreSQL/Supabase
-- Descarte inteligente de lixo eletrônico • LC nº 515/2022 (IPTU Sustentável)
-- Executar este arquivo integralmente no SQL Editor do projeto Supabase.
-- O script é idempotente: pode ser executado mais de uma vez sem duplicar dados.
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------
-- 1. Tabelas
-- ---------------------------------------------------------------------

create table if not exists public.usuarios (
    id                uuid primary key default gen_random_uuid(),
    nome              text not null,
    cpf               text not null unique,
    ecocoins          integer not null default 0 check (ecocoins >= 0),
    meta_iptu_reais   numeric(10, 2) not null default 100.00,
    criado_em         timestamptz not null default now()
);

create table if not exists public.totens (
    id                  uuid primary key default gen_random_uuid(),
    codigo              text not null unique,
    nome                text not null,
    bairro              text not null,
    distancia_km        numeric(5, 1) not null,
    capacidade_max_kg   numeric(6, 2) not null default 50.00,
    peso_atual_kg       numeric(6, 2) not null default 0.00 check (peso_atual_kg >= 0),
    pos_x               numeric(5, 2) not null,
    pos_y               numeric(5, 2) not null,
    online              boolean not null default true,
    atualizado_em       timestamptz not null default now()
);

create table if not exists public.descartes (
    id                      uuid primary key default gen_random_uuid(),
    usuario_id              uuid not null references public.usuarios(id) on delete cascade,
    totem_id                uuid not null references public.totens(id) on delete cascade,
    categoria_item          text not null,
    peso_kg                 numeric(6, 2) not null check (peso_kg > 0),
    sensor_indutivo_ok      boolean not null default true,
    camera_circuitos_ok     boolean not null default true,
    ecocoins_gerados        integer not null default 0,
    valor_iptu_reais        numeric(10, 2) not null default 0,
    sincronizado_offline    boolean not null default false,
    criado_em               timestamptz not null default now()
);

create table if not exists public.alertas_cooperativa (
    id                    uuid primary key default gen_random_uuid(),
    totem_id              uuid not null references public.totens(id) on delete cascade,
    percentual_lotacao    numeric(5, 2) not null,
    peso_coletar_kg       numeric(6, 2) not null,
    status                text not null default 'PENDENTE'
                            check (status in ('PENDENTE', 'CONCLUIDO')),
    criado_em             timestamptz not null default now(),
    -- Campos de auditoria da logística reversa (emissão do comprovante na coleta).
    comprovante_codigo    text,
    concluido_em          timestamptz
);

-- Tabela auxiliar de auditoria dos resgates de EcoCoins.
create table if not exists public.resgates (
    id                uuid primary key default gen_random_uuid(),
    usuario_id        uuid not null references public.usuarios(id) on delete cascade,
    item              text not null,
    custo_ecocoins    integer not null check (custo_ecocoins > 0),
    codigo            text not null,
    criado_em         timestamptz not null default now()
);

create index if not exists idx_descartes_usuario on public.descartes(usuario_id, criado_em desc);
create index if not exists idx_descartes_totem on public.descartes(totem_id, criado_em desc);
create index if not exists idx_alertas_status on public.alertas_cooperativa(status, criado_em desc);
create index if not exists idx_resgates_usuario on public.resgates(usuario_id, criado_em desc);

-- ---------------------------------------------------------------------
-- 2. Atualização automática de telemetria
-- ---------------------------------------------------------------------

create or replace function public.touch_totem()
returns trigger
language plpgsql
as $$
begin
    new.atualizado_em = now();
    return new;
end;
$$;

drop trigger if exists trg_totens_atualizado on public.totens;
create trigger trg_totens_atualizado
    before update on public.totens
    for each row execute function public.touch_totem();

-- ---------------------------------------------------------------------
-- 3. View consolidada de lotação (usada pelo painel IoT)
-- ---------------------------------------------------------------------

create or replace view public.v_totens_lotacao as
select
    t.*,
    round((t.peso_atual_kg / nullif(t.capacidade_max_kg, 0)) * 100, 0)::integer as percentual_lotacao,
    case
        when not t.online then 'SEM_CONEXAO'
        when (t.peso_atual_kg / nullif(t.capacidade_max_kg, 0)) >= 0.80 then 'CHEIO'
        when (t.peso_atual_kg / nullif(t.capacidade_max_kg, 0)) >= 0.50 then 'ENCHENDO'
        else 'LIVRE'
    end as status_lotacao
from public.totens t;

-- ---------------------------------------------------------------------
-- 4. Seed — usuária Maria (1240 EcoCoins = R$ 62,00 / meta R$ 100,00)
-- ---------------------------------------------------------------------

insert into public.usuarios (nome, cpf, ecocoins, meta_iptu_reais)
values ('Maria', '123.456.789-00', 1240, 100.00)
on conflict (cpf) do update
    set nome = excluded.nome,
        meta_iptu_reais = excluded.meta_iptu_reais;

-- ---------------------------------------------------------------------
-- 5. Seed — 10 totens em Cuiabá (capacidade 50 kg cada)
--    pos_x/pos_y são coordenadas percentuais do mapa vetorial do app.
-- ---------------------------------------------------------------------

insert into public.totens
    (codigo, nome, bairro, distancia_km, capacidade_max_kg, peso_atual_kg, pos_x, pos_y, online)
values
    ('TOT-01', 'Totem Ganha Tempo Centro',       'Centro Sul',            1.9, 50.0, 38.5, 58.00, 30.00, true),
    ('TOT-02', 'Totem Rodoviária',                'Rodoviária Parque',     2.0, 50.0, 34.0, 34.00, 62.00, true),
    ('TOT-03', 'Totem UFMT',                      'Boa Esperança',         2.4, 50.0, 31.0, 68.00, 54.00, true),
    ('TOT-04', 'Totem Pantanal Shopping',         'Jardim Aclimação',      2.5, 50.0, 12.0, 48.00, 42.00, true),
    ('TOT-05', 'Totem Parque Mãe Bonifácia',      'Duque de Caxias',       2.9, 50.0, 17.0, 72.00, 26.00, true),
    ('TOT-06', 'Totem UNIC Beira Rio',            'Beira Rio',             3.1, 50.0, 27.0, 26.00, 34.00, true),
    ('TOT-07', 'Totem CPA / Morada do Ouro',      'CPA II',                4.8, 50.0, 42.0, 80.00, 70.00, true),
    ('TOT-08', 'Totem Parque das Águas',          'Centro Político',       4.2, 50.0, 21.0, 42.00, 20.00, false),
    ('TOT-09', 'Totem Orla do Porto',             'Porto',                 3.6, 50.0,  6.0, 20.00, 76.00, true),
    ('TOT-10', 'Totem Coxipó',                    'Coxipó',                5.4, 50.0,  9.0, 60.00, 86.00, true)
on conflict (codigo) do update
    set nome = excluded.nome,
        bairro = excluded.bairro,
        distancia_km = excluded.distancia_km,
        capacidade_max_kg = excluded.capacidade_max_kg,
        pos_x = excluded.pos_x,
        pos_y = excluded.pos_y,
        online = excluded.online;

-- ---------------------------------------------------------------------
-- 6. Seed — histórico auditado que totaliza 1240 EcoCoins / R$ 62,00
-- ---------------------------------------------------------------------

insert into public.descartes
    (usuario_id, totem_id, categoria_item, peso_kg, sensor_indutivo_ok,
     camera_circuitos_ok, ecocoins_gerados, valor_iptu_reais, sincronizado_offline, criado_em)
select u.id, t.id, 'Monitor/Eletroportátil', 2.50, true, true, 500, 25.00, false, now() - interval '12 days'
from public.usuarios u, public.totens t
where u.cpf = '123.456.789-00' and t.codigo = 'TOT-01'
  and not exists (select 1 from public.descartes d where d.categoria_item = 'Monitor/Eletroportátil');

insert into public.descartes
    (usuario_id, totem_id, categoria_item, peso_kg, sensor_indutivo_ok,
     camera_circuitos_ok, ecocoins_gerados, valor_iptu_reais, sincronizado_offline, criado_em)
select u.id, t.id, 'Notebook/Placa-mãe', 1.80, true, true, 360, 18.00, false, now() - interval '8 days'
from public.usuarios u, public.totens t
where u.cpf = '123.456.789-00' and t.codigo = 'TOT-03'
  and not exists (select 1 from public.descartes d where d.categoria_item = 'Notebook/Placa-mãe');

insert into public.descartes
    (usuario_id, totem_id, categoria_item, peso_kg, sensor_indutivo_ok,
     camera_circuitos_ok, ecocoins_gerados, valor_iptu_reais, sincronizado_offline, criado_em)
select u.id, t.id, 'Cabos/Roteador', 1.20, true, true, 240, 12.00, true, now() - interval '4 days'
from public.usuarios u, public.totens t
where u.cpf = '123.456.789-00' and t.codigo = 'TOT-04'
  and not exists (select 1 from public.descartes d where d.categoria_item = 'Cabos/Roteador');

insert into public.descartes
    (usuario_id, totem_id, categoria_item, peso_kg, sensor_indutivo_ok,
     camera_circuitos_ok, ecocoins_gerados, valor_iptu_reais, sincronizado_offline, criado_em)
select u.id, t.id, 'Smartphone/Tablet', 0.70, true, true, 140, 7.00, false, now() - interval '2 days'
from public.usuarios u, public.totens t
where u.cpf = '123.456.789-00' and t.codigo = 'TOT-05'
  and not exists (select 1 from public.descartes d where d.categoria_item = 'Smartphone/Tablet');

-- ---------------------------------------------------------------------
-- 7. Seed — alerta inicial da cooperativa (TOT-07 a 84%)
-- ---------------------------------------------------------------------

insert into public.alertas_cooperativa
    (totem_id, percentual_lotacao, peso_coletar_kg, status)
select t.id, 84.00, 42.00, 'PENDENTE'
from public.totens t
where t.codigo = 'TOT-07'
  and not exists (
      select 1 from public.alertas_cooperativa a
      where a.totem_id = t.id and a.status = 'PENDENTE'
  );

-- ---------------------------------------------------------------------
-- 8. Segurança (RLS)
--    As políticas abaixo liberam o modo demonstração para anon/authenticated.
--    Em produção, substitua por políticas restritas por usuario_id/auth.uid().
-- ---------------------------------------------------------------------

alter table public.usuarios enable row level security;
alter table public.totens enable row level security;
alter table public.descartes enable row level security;
alter table public.alertas_cooperativa enable row level security;
alter table public.resgates enable row level security;

drop policy if exists "demo_usuarios_all" on public.usuarios;
create policy "demo_usuarios_all" on public.usuarios
    for all to anon, authenticated using (true) with check (true);

drop policy if exists "demo_totens_all" on public.totens;
create policy "demo_totens_all" on public.totens
    for all to anon, authenticated using (true) with check (true);

drop policy if exists "demo_descartes_all" on public.descartes;
create policy "demo_descartes_all" on public.descartes
    for all to anon, authenticated using (true) with check (true);

drop policy if exists "demo_alertas_all" on public.alertas_cooperativa;
create policy "demo_alertas_all" on public.alertas_cooperativa
    for all to anon, authenticated using (true) with check (true);

drop policy if exists "demo_resgates_all" on public.resgates;
create policy "demo_resgates_all" on public.resgates
    for all to anon, authenticated using (true) with check (true);

grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on all tables in schema public to anon, authenticated;
grant select on public.v_totens_lotacao to anon, authenticated;
