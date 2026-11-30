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
    id                    uuid primary key default gen_random_uuid(),
    nome                  text not null,
    email                 text,
    cpf                   text not null unique,
    cpf_mascarado         text,
    cpf_hash              text,
    cpf_criptografado     text,
    senha_hash            text,
    perfil                text not null default 'cidadao'
                            check (perfil in ('cidadao', 'cooperativa', 'prefeitura')),
    telefone              text,
    bairro                text,
    consentimento_lgpd    boolean not null default false,
    consentimento_em      timestamptz,
    consentimento_versao  text,
    ativo                 boolean not null default true,
    anonimizado_em        timestamptz,
    ecocoins              integer not null default 0 check (ecocoins >= 0),
    meta_iptu_reais       numeric(10, 2) not null default 100.00,
    criado_em             timestamptz not null default now(),
    atualizado_em         timestamptz not null default now()
);

create table if not exists public.audit_logs (
    id           uuid primary key default gen_random_uuid(),
    usuario_id   uuid references public.usuarios(id) on delete set null,
    perfil       text,
    acao         text not null,
    detalhes     jsonb not null default '{}'::jsonb,
    ip_origem    text,
    criado_em    timestamptz not null default now()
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
                            check (status in ('PENDENTE', 'EM_ROTA', 'CONCLUIDO')),
    criado_em             timestamptz not null default now(),
    -- Campos de auditoria da logística reversa (emissão do MTR na coleta).
    comprovante_codigo    text,
    concluido_em          timestamptz
);

create table if not exists public.resgates (
    id                uuid primary key default gen_random_uuid(),
    usuario_id        uuid not null references public.usuarios(id) on delete cascade,
    item              text not null,
    custo_ecocoins    integer not null check (custo_ecocoins > 0),
    codigo            text not null,
    criado_em         timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- 1b. Migrações idempotentes (banco existente com dados)
-- ---------------------------------------------------------------------

alter table public.descartes add column if not exists protocolo text;
alter table public.descartes add column if not exists itens_detalhe jsonb not null default '[]'::jsonb;

alter table public.resgates add column if not exists codigo_voucher text;
alter table public.resgates add column if not exists status text not null default 'VALIDO';

alter table public.totens add column if not exists endereco text;
alter table public.totens add column if not exists horario text;
alter table public.totens add column if not exists lat numeric(9, 6);
alter table public.totens add column if not exists lng numeric(9, 6);

-- Migração incremental de autenticação, perfis e LGPD (banco já existente).
alter table public.usuarios add column if not exists email text;
alter table public.usuarios add column if not exists cpf_mascarado text;
alter table public.usuarios add column if not exists cpf_hash text;
alter table public.usuarios add column if not exists cpf_criptografado text;
alter table public.usuarios add column if not exists senha_hash text;
alter table public.usuarios add column if not exists perfil text not null default 'cidadao';
alter table public.usuarios add column if not exists telefone text;
alter table public.usuarios add column if not exists bairro text;
alter table public.usuarios add column if not exists consentimento_lgpd boolean not null default false;
alter table public.usuarios add column if not exists consentimento_em timestamptz;
alter table public.usuarios add column if not exists consentimento_versao text;
alter table public.usuarios add column if not exists ativo boolean not null default true;
alter table public.usuarios add column if not exists anonimizado_em timestamptz;
alter table public.usuarios add column if not exists atualizado_em timestamptz not null default now();

do $$
begin
    if not exists (
        select 1 from pg_constraint
        where conname = 'usuarios_perfil_check'
          and conrelid = 'public.usuarios'::regclass
    ) then
        alter table public.usuarios
            add constraint usuarios_perfil_check
            check (perfil in ('cidadao', 'cooperativa', 'prefeitura'));
    end if;
end $$;

create unique index if not exists ux_usuarios_email
    on public.usuarios (lower(email)) where email is not null;
create index if not exists idx_usuarios_cpf_hash on public.usuarios(cpf_hash);
create index if not exists idx_usuarios_perfil on public.usuarios(perfil, ativo);

-- Preenche as colunas de privacidade dos usuários legados.
update public.usuarios
   set cpf_mascarado = '***.***.***-' || right(regexp_replace(cpf, '\D', '', 'g'), 2)
 where cpf_mascarado is null or cpf_mascarado = '';

update public.usuarios
   set cpf_hash = encode(
           digest(regexp_replace(cpf, '\D', '', 'g') || 'ecocuiaba-lgpd-pepper-v1', 'sha256'),
           'hex'
       )
 where cpf_hash is null or cpf_hash = '';

update public.usuarios
   set cpf_criptografado = encode(
           pgp_sym_encrypt(regexp_replace(cpf, '\D', '', 'g'), 'ecocuiaba-lgpd-pepper-v1'),
           'base64'
       )
 where cpf_criptografado is null or cpf_criptografado = '';

update public.usuarios set perfil = 'cidadao' where perfil is null;
update public.usuarios set ativo = true where ativo is null;
update public.usuarios set atualizado_em = now() where atualizado_em is null;

create index if not exists idx_audit_logs_usuario on public.audit_logs(usuario_id, criado_em desc);
create index if not exists idx_audit_logs_acao on public.audit_logs(acao, criado_em desc);
create index if not exists idx_audit_logs_criado on public.audit_logs(criado_em desc);

-- Backfill de protocolo para descartes antigos, respeitando o maior número usado.
do $$
declare
    ultimo integer;
begin
    select coalesce(max(substring(protocolo from '([0-9]{5})$')::integer), 0)
      into ultimo
      from public.descartes
     where protocolo ~ '^PROTO-[0-9]{4}-[0-9]{5}$';

    with numerados as (
        select id, row_number() over (order by criado_em, id) + ultimo as sequencia
        from public.descartes
        where protocolo is null or protocolo = ''
    )
    update public.descartes d
       set protocolo = 'PROTO-' || to_char(d.criado_em, 'YYYY') || '-' || lpad(n.sequencia::text, 5, '0')
      from numerados n
     where d.id = n.id;
end $$;

-- Backfill do detalhamento de itens para descartes antigos.
update public.descartes
   set itens_detalhe = jsonb_build_array(
           jsonb_build_object(
               'categoria_item', categoria_item,
               'quantidade', 1,
               'peso_kg', peso_kg,
               'peso_total_kg', peso_kg
           )
       )
 where itens_detalhe is null or itens_detalhe = '[]'::jsonb;

-- Backfill do voucher dos resgates antigos.
update public.resgates
   set codigo_voucher = codigo
 where codigo_voucher is null or codigo_voucher = '';

-- Constraints (UNIQUE e CHECK) criadas somente se ainda não existirem.
do $$
begin
    if not exists (
        select 1 from pg_constraint
        where conname = 'descartes_protocolo_key'
          and conrelid = 'public.descartes'::regclass
    ) then
        alter table public.descartes
            add constraint descartes_protocolo_key unique (protocolo);
    end if;

    if not exists (
        select 1 from pg_constraint
        where conname = 'resgates_codigo_voucher_key'
          and conrelid = 'public.resgates'::regclass
    ) then
        alter table public.resgates
            add constraint resgates_codigo_voucher_key unique (codigo_voucher);
    end if;

    if not exists (
        select 1 from pg_constraint
        where conname = 'resgates_status_check'
          and conrelid = 'public.resgates'::regclass
    ) then
        alter table public.resgates
            add constraint resgates_status_check
            check (status in ('VALIDO', 'RESGATADO', 'CANCELADO'));
    end if;
end $$;

-- O check antigo só aceitava PENDENTE/CONCLUIDO; substitui por EM_ROTA também.
do $$
declare
    restricao record;
begin
    for restricao in
        select c.conname
          from pg_constraint c
         where c.conrelid = 'public.alertas_cooperativa'::regclass
           and c.contype = 'c'
           and pg_get_constraintdef(c.oid) like '%status%'
    loop
        execute format('alter table public.alertas_cooperativa drop constraint %I', restricao.conname);
    end loop;

    if not exists (
        select 1 from pg_constraint
        where conname = 'alertas_cooperativa_status_check'
          and conrelid = 'public.alertas_cooperativa'::regclass
    ) then
        alter table public.alertas_cooperativa
            add constraint alertas_cooperativa_status_check
            check (status in ('PENDENTE', 'EM_ROTA', 'CONCLUIDO'));
    end if;
end $$;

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

-- Recria a view porque as novas colunas de totens entram antes das colunas calculadas.
drop view if exists public.v_totens_lotacao;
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
-- 4. Contas de demonstração (senha padrão: @Eco2026)
--    Maria Silva ......... cidadão .... 1240 EcoCoins / meta R$ 100,00
--    Cooperativa ......... cooperativa
--    Auditoria SEFAZ ..... prefeitura
-- ---------------------------------------------------------------------

insert into public.usuarios
    (nome, email, cpf, cpf_mascarado, cpf_hash, cpf_criptografado, senha_hash,
     perfil, bairro, consentimento_lgpd, consentimento_em, consentimento_versao,
     ativo, ecocoins, meta_iptu_reais)
values
    (
        'Maria Silva',
        'maria@ecocuiaba.mt.gov.br',
        '123.456.789-00',
        '***.***.***-00',
        encode(digest('12345678900ecocuiaba-lgpd-pepper-v1', 'sha256'), 'hex'),
        encode(pgp_sym_encrypt('12345678900', 'ecocuiaba-lgpd-pepper-v1'), 'base64'),
        'pbkdf2_sha256$260000$b5f1c2d3e4a5968778695a4b3c2d1e0f$41171e441da11b57805c61ba6e1e2bf9f41a503105fafd696f75ae9fcb2b4883',
        'cidadao', 'Centro Sul', true, now(), '1.0-2026', true, 1240, 100.00
    ),
    (
        'Cooperativa Cuiabá Verde',
        'coleta@cooperativa.mt.gov.br',
        '234.567.890-11',
        '***.***.***-11',
        encode(digest('23456789011ecocuiaba-lgpd-pepper-v1', 'sha256'), 'hex'),
        encode(pgp_sym_encrypt('23456789011', 'ecocuiaba-lgpd-pepper-v1'), 'base64'),
        'pbkdf2_sha256$260000$c6a2d4e8f0b1357913579bdf2468ace0$2b5717e3ac44ebdbc077b975a1928e54dd63ce410ee9c09188dd6651f39ae74f',
        'cooperativa', 'Cuiabá', true, now(), '1.0-2026', true, 0, 0.00
    ),
    (
        'Auditoria SEFAZ Cuiabá',
        'sefaz@cuiaba.mt.gov.br',
        '345.678.901-22',
        '***.***.***-22',
        encode(digest('34567890122ecocuiaba-lgpd-pepper-v1', 'sha256'), 'hex'),
        encode(pgp_sym_encrypt('34567890122', 'ecocuiaba-lgpd-pepper-v1'), 'base64'),
        'pbkdf2_sha256$260000$d7b3e5f901c2468a2468ace013579bdf$19e5e57707b8de97a9fe41db2d3295533aa455f884e3a0fe0a351fa7aeb09d5e',
        'prefeitura', 'Cuiabá', true, now(), '1.0-2026', true, 0, 0.00
    )
on conflict (cpf) do update
    set nome = excluded.nome,
        email = excluded.email,
        cpf_mascarado = excluded.cpf_mascarado,
        cpf_hash = excluded.cpf_hash,
        cpf_criptografado = excluded.cpf_criptografado,
        senha_hash = excluded.senha_hash,
        perfil = excluded.perfil,
        bairro = coalesce(public.usuarios.bairro, excluded.bairro),
        consentimento_lgpd = true,
        consentimento_em = coalesce(public.usuarios.consentimento_em, excluded.consentimento_em),
        consentimento_versao = excluded.consentimento_versao,
        ativo = true,
        ecocoins = greatest(public.usuarios.ecocoins, excluded.ecocoins),
        meta_iptu_reais = excluded.meta_iptu_reais,
        atualizado_em = now();

-- ---------------------------------------------------------------------
-- 5. Estado base — 10 totens em Cuiabá (capacidade 50 kg cada)
--    pos_x/pos_y são coordenadas percentuais do mapa vetorial do app;
--    lat/lng são as coordenadas reais dos pontos de coleta.
-- ---------------------------------------------------------------------

insert into public.totens
    (codigo, nome, bairro, distancia_km, capacidade_max_kg, peso_atual_kg,
     pos_x, pos_y, online, endereco, horario, lat, lng)
values
    ('TOT-01', 'Totem Ganha Tempo Centro',       'Centro Sul',            1.9, 50.0, 38.5, 58.00, 30.00, true,
        'Praça da República, 315 — Centro, Cuiabá-MT',                 'Seg–Sex, 08h–18h',       -15.601000, -56.099000),
    ('TOT-02', 'Totem Rodoviária',                'Rodoviária Parque',     2.0, 50.0, 34.0, 34.00, 62.00, true,
        'Av. Cavalcante Nunes, 500 — Rodoviária, Cuiabá-MT',            'Todos os dias, 06h–22h', -15.609000, -56.103000),
    ('TOT-03', 'Totem UFMT',                      'Boa Esperança',         2.4, 50.0, 31.0, 68.00, 54.00, true,
        'Av. Fernando Corrêa da Costa, 2367 — Boa Esperança, Cuiabá-MT', 'Seg–Sex, 07h–19h',       -15.606000, -56.096000),
    ('TOT-04', 'Totem Pantanal Shopping',         'Jardim Aclimação',      2.5, 50.0, 12.0, 48.00, 42.00, true,
        'Av. Isaac Póvoas, 500 — Jardim Aclimação, Cuiabá-MT',          'Todos os dias, 10h–22h', -15.577000, -56.100000),
    ('TOT-05', 'Totem Parque Mãe Bonifácia',      'Duque de Caxias',       2.9, 50.0, 17.0, 72.00, 26.00, true,
        'Rua 13 de Outubro, s/n — Duque de Caxias, Cuiabá-MT',           'Todos os dias, 08h–18h', -15.574000, -56.097000),
    ('TOT-06', 'Totem UNIC Beira Rio',            'Beira Rio',             3.1, 50.0, 27.0, 26.00, 34.00, true,
        'Av. Fernando Corrêa da Costa, 1195 — Beira Rio, Cuiabá-MT',     'Seg–Sex, 08h–20h',       -15.589000, -56.101000),
    ('TOT-07', 'Totem CPA / Morada do Ouro',      'CPA II',                4.8, 50.0, 42.0, 80.00, 70.00, true,
        'Av. Jornalista Manoel de Menezes, 1300 — CPA II, Cuiabá-MT',    'Seg–Sáb, 08h–18h',       -15.615000, -56.105000),
    ('TOT-08', 'Totem Parque das Águas',          'Centro Político',       4.2, 50.0, 21.0, 42.00, 20.00, false,
        'Av. República do Líbano, s/n — Centro Político, Cuiabá-MT',     'Todos os dias, 08h–18h', -15.598000, -56.101000),
    ('TOT-09', 'Totem Orla do Porto',             'Porto',                 3.6, 50.0,  6.0, 20.00, 76.00, true,
        'Av. Getúlio Vargas, 800 — Porto, Cuiabá-MT',                    'Todos os dias, 06h–20h', -15.604000, -56.110000),
    ('TOT-10', 'Totem Coxipó',                    'Coxipó',                5.4, 50.0,  9.0, 60.00, 86.00, true,
        'Av. Presidente Castelo Branco, 3200 — Coxipó, Cuiabá-MT',       'Seg–Sex, 08h–17h',       -15.632000, -56.090000)
on conflict (codigo) do update
    set nome = excluded.nome,
        bairro = excluded.bairro,
        distancia_km = excluded.distancia_km,
        capacidade_max_kg = excluded.capacidade_max_kg,
        pos_x = excluded.pos_x,
        pos_y = excluded.pos_y,
        online = excluded.online,
        endereco = excluded.endereco,
        horario = excluded.horario,
        lat = excluded.lat,
        lng = excluded.lng;

-- ---------------------------------------------------------------------
-- 6. Estado base — histórico auditado que totaliza 1240 EcoCoins / R$ 62,00
-- ---------------------------------------------------------------------

with base as (
    select *
    from (values
        ('PROTO-2026-0001', 'Monitor/Eletroportátil', 2.50::numeric, 500, 25.00::numeric, false, 'TOT-01', 12),
        ('PROTO-2026-0002', 'Notebook/Placa-mãe',     1.80::numeric, 360, 18.00::numeric, false, 'TOT-03',  8),
        ('PROTO-2026-0003', 'Cabos/Roteador',         1.20::numeric, 240, 12.00::numeric, true,  'TOT-04',  4),
        ('PROTO-2026-0004', 'Smartphone/Tablet',      0.70::numeric, 140,  7.00::numeric, false, 'TOT-05',  2)
    ) as v(protocolo, categoria_item, peso_kg, ecocoins_gerados, valor_iptu_reais,
           sincronizado_offline, codigo_totem, dias)
)
insert into public.descartes
    (usuario_id, totem_id, protocolo, categoria_item, peso_kg, sensor_indutivo_ok,
     camera_circuitos_ok, ecocoins_gerados, valor_iptu_reais, sincronizado_offline,
     itens_detalhe, criado_em)
select
    u.id,
    t.id,
    b.protocolo,
    b.categoria_item,
    b.peso_kg,
    true,
    true,
    b.ecocoins_gerados,
    b.valor_iptu_reais,
    b.sincronizado_offline,
    jsonb_build_array(
        jsonb_build_object(
            'categoria_item', b.categoria_item,
            'quantidade', 1,
            'peso_kg', b.peso_kg,
            'peso_total_kg', b.peso_kg
        )
    ),
    now() - (b.dias::text || ' days')::interval
from base b
join public.usuarios u on u.cpf = '123.456.789-00'
join public.totens t on t.codigo = b.codigo_totem
where not exists (
    select 1 from public.descartes d where d.protocolo = b.protocolo
)
  and not exists (
    select 1 from public.descartes d where d.categoria_item = b.categoria_item
);

-- ---------------------------------------------------------------------
-- 7. Estado base — alerta inicial da cooperativa (TOT-07 a 84%)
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
--    Políticas permissivas para anon/authenticated enquanto a API usa a
--    service_role. Em produção, restrinja por usuario_id/auth.uid().
-- ---------------------------------------------------------------------

alter table public.usuarios enable row level security;
alter table public.totens enable row level security;
alter table public.descartes enable row level security;
alter table public.alertas_cooperativa enable row level security;
alter table public.resgates enable row level security;
alter table public.audit_logs enable row level security;

drop policy if exists "demo_usuarios_all" on public.usuarios;
drop policy if exists "app_usuarios_all" on public.usuarios;
create policy "app_usuarios_all" on public.usuarios
    for all to anon, authenticated using (true) with check (true);

drop policy if exists "demo_totens_all" on public.totens;
drop policy if exists "app_totens_all" on public.totens;
create policy "app_totens_all" on public.totens
    for all to anon, authenticated using (true) with check (true);

drop policy if exists "demo_descartes_all" on public.descartes;
drop policy if exists "app_descartes_all" on public.descartes;
create policy "app_descartes_all" on public.descartes
    for all to anon, authenticated using (true) with check (true);

drop policy if exists "demo_alertas_all" on public.alertas_cooperativa;
drop policy if exists "app_alertas_all" on public.alertas_cooperativa;
create policy "app_alertas_all" on public.alertas_cooperativa
    for all to anon, authenticated using (true) with check (true);

drop policy if exists "demo_resgates_all" on public.resgates;
drop policy if exists "app_resgates_all" on public.resgates;
create policy "app_resgates_all" on public.resgates
    for all to anon, authenticated using (true) with check (true);

drop policy if exists "demo_audit_logs_all" on public.audit_logs;
drop policy if exists "app_audit_logs_all" on public.audit_logs;
create policy "app_audit_logs_all" on public.audit_logs
    for all to anon, authenticated using (true) with check (true);

grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on all tables in schema public to anon, authenticated;
grant select on public.v_totens_lotacao to anon, authenticated;
