import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  BatteryFull,
  Bell,
  Building2,
  Bus,
  Cable,
  Camera,
  Check,
  CheckCircle2,
  ChevronRight,
  CircleDollarSign,
  Coins,
  FileCheck2,
  HandCoins,
  Home,
  Laptop,
  Leaf,
  Map as MapIcon,
  MapPin,
  Monitor,
  Plus,
  QrCode as QrCodeIcon,
  Recycle,
  RefreshCw,
  RotateCcw,
  ScanLine,
  Scale,
  ShieldCheck,
  Smartphone,
  Ticket,
  TreePine,
  UserRound,
  Wallet,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react'

const API_URL = (import.meta.env.VITE_API_URL || '').trim().replace(/\/+$/, '')
const STORAGE_KEY = 'ecocuiaba.estado.v1'
const QUEUE_KEY = 'ecocuiaba.fila.v1'

const CORES = {
  navy: '#0D152E',
  royal: '#2948D8',
  royalHover: '#1E3BB8',
  cornflower: '#4F7CF6',
  ice: '#EAF1FF',
  iceBorder: '#DCE7FE',
  verde: '#10B981',
  laranja: '#E59838',
  vermelho: '#EF4444',
  ouro: '#F5B82E',
  ouroBorda: '#D99B16',
}

const TOTENS_SEED = [
  { id: 'TOT-01', codigo: 'TOT-01', nome: 'Totem Ganha Tempo Centro', bairro: 'Centro Sul', distancia_km: 1.9, capacidade_max_kg: 50, peso_atual_kg: 38.5, percentual_lotacao: 77, pos_x: 58, pos_y: 30, online: true },
  { id: 'TOT-02', codigo: 'TOT-02', nome: 'Totem Rodoviária', bairro: 'Rodoviária Parque', distancia_km: 2.0, capacidade_max_kg: 50, peso_atual_kg: 34.0, percentual_lotacao: 68, pos_x: 34, pos_y: 62, online: true },
  { id: 'TOT-03', codigo: 'TOT-03', nome: 'Totem UFMT', bairro: 'Boa Esperança', distancia_km: 2.4, capacidade_max_kg: 50, peso_atual_kg: 31.0, percentual_lotacao: 62, pos_x: 68, pos_y: 54, online: true },
  { id: 'TOT-04', codigo: 'TOT-04', nome: 'Totem Pantanal Shopping', bairro: 'Jardim Aclimação', distancia_km: 2.5, capacidade_max_kg: 50, peso_atual_kg: 12.0, percentual_lotacao: 24, pos_x: 48, pos_y: 42, online: true },
  { id: 'TOT-05', codigo: 'TOT-05', nome: 'Totem Parque Mãe Bonifácia', bairro: 'Duque de Caxias', distancia_km: 2.9, capacidade_max_kg: 50, peso_atual_kg: 17.0, percentual_lotacao: 34, pos_x: 72, pos_y: 26, online: true },
  { id: 'TOT-06', codigo: 'TOT-06', nome: 'Totem UNIC Beira Rio', bairro: 'Beira Rio', distancia_km: 3.1, capacidade_max_kg: 50, peso_atual_kg: 27.0, percentual_lotacao: 54, pos_x: 26, pos_y: 34, online: true },
  { id: 'TOT-07', codigo: 'TOT-07', nome: 'Totem CPA / Morada do Ouro', bairro: 'CPA II', distancia_km: 4.8, capacidade_max_kg: 50, peso_atual_kg: 42.0, percentual_lotacao: 84, pos_x: 80, pos_y: 70, online: true },
  { id: 'TOT-08', codigo: 'TOT-08', nome: 'Totem Parque das Águas', bairro: 'Centro Político', distancia_km: 4.2, capacidade_max_kg: 50, peso_atual_kg: 21.0, percentual_lotacao: 42, pos_x: 42, pos_y: 20, online: false },
  { id: 'TOT-09', codigo: 'TOT-09', nome: 'Totem Orla do Porto', bairro: 'Porto', distancia_km: 3.6, capacidade_max_kg: 50, peso_atual_kg: 6.0, percentual_lotacao: 12, pos_x: 20, pos_y: 76, online: true },
  { id: 'TOT-10', codigo: 'TOT-10', nome: 'Totem Coxipó', bairro: 'Coxipó', distancia_km: 5.4, capacidade_max_kg: 50, peso_atual_kg: 9.0, percentual_lotacao: 18, pos_x: 60, pos_y: 86, online: true },
]

const AGORA = Date.now()
const DESCARTES_SEED = [
  { id: 'seed-1', totem_id: 'TOT-01', totem_codigo: 'TOT-01', categoria_item: 'Monitor/Eletroportátil', peso_kg: 2.5, ecocoins_gerados: 500, valor_iptu_reais: 25, sensor_indutivo_ok: true, camera_circuitos_ok: true, sincronizado_offline: false, criado_em: new Date(AGORA - 12 * 86400000).toISOString() },
  { id: 'seed-2', totem_id: 'TOT-03', totem_codigo: 'TOT-03', categoria_item: 'Notebook/Placa-mãe', peso_kg: 1.8, ecocoins_gerados: 360, valor_iptu_reais: 18, sensor_indutivo_ok: true, camera_circuitos_ok: true, sincronizado_offline: false, criado_em: new Date(AGORA - 8 * 86400000).toISOString() },
  { id: 'seed-3', totem_id: 'TOT-04', totem_codigo: 'TOT-04', categoria_item: 'Cabos/Roteador', peso_kg: 1.2, ecocoins_gerados: 240, valor_iptu_reais: 12, sensor_indutivo_ok: true, camera_circuitos_ok: true, sincronizado_offline: true, criado_em: new Date(AGORA - 4 * 86400000).toISOString() },
  { id: 'seed-4', totem_id: 'TOT-05', totem_codigo: 'TOT-05', categoria_item: 'Smartphone/Tablet', peso_kg: 0.7, ecocoins_gerados: 140, valor_iptu_reais: 7, sensor_indutivo_ok: true, camera_circuitos_ok: true, sincronizado_offline: false, criado_em: new Date(AGORA - 2 * 86400000).toISOString() },
]

const CATEGORIAS = [
  { nome: 'Smartphone/Tablet', peso: 0.4, Icone: Smartphone, descricao: 'Aparelhos e tablets' },
  { nome: 'Notebook/Placa-mãe', peso: 1.8, Icone: Laptop, descricao: 'Circuitos e placas' },
  { nome: 'Cabos/Roteador', peso: 1.2, Icone: Cable, descricao: 'Cabos e periféricos' },
  { nome: 'Monitor/Eletroportátil', peso: 2.5, Icone: Monitor, descricao: 'Telas e eletroportáteis' },
]

const RECOMPENSAS = [
  { nome: 'Muda de Árvore Nativa', custo: 100, Icone: TreePine, descricao: 'Espécie nativa do Cerrado' },
  { nome: 'Ingresso Cultural', custo: 250, Icone: Ticket, descricao: 'Teatro, cinema ou museu' },
  { nome: 'Passe de Ônibus', custo: 120, Icone: Bus, descricao: 'Tarifa única de transporte' },
]

const ESTADO_SEED = {
  usuario: {
    id: 'usuario-maria',
    nome: 'Maria',
    cpf: '123.456.789-00',
    ecocoins: 1240,
    meta_iptu_reais: 100,
    criado_em: new Date(AGORA - 120 * 86400000).toISOString(),
  },
  totens: TOTENS_SEED,
  descartes: DESCARTES_SEED,
  alertas: [
    {
      id: 'alerta-inicial',
      totem_id: 'TOT-07',
      totem_codigo: 'TOT-07',
      percentual_lotacao: 84,
      peso_coletar_kg: 42,
      status: 'PENDENTE',
      criado_em: new Date(AGORA - 3600000).toISOString(),
    },
  ],
  resgates: [],
}

function estadoInicial() {
  return JSON.parse(JSON.stringify(ESTADO_SEED))
}

function calcularResumo(estado) {
  const moedas = Math.max(0, Number(estado.usuario?.ecocoins) || 0)
  const meta = Number(estado.usuario?.meta_iptu_reais) || 100
  const desconto = Number((moedas * 0.05).toFixed(2))
  const kg = Number(estado.descartes.reduce((total, item) => total + (Number(item.peso_kg) || 0), 0).toFixed(2))
  return {
    ecocoins: moedas,
    desconto_iptu_reais: desconto,
    meta_iptu_reais: meta,
    falta_meta_reais: Number(Math.max(0, meta - desconto).toFixed(2)),
    progresso_percentual: meta > 0 ? Math.min(100, Math.round((desconto / meta) * 100)) : 0,
    total_descartes: estado.descartes.length,
    kg_reciclados: kg,
    co2_evitado_kg: Number((kg * 2.5).toFixed(2)),
    totens_online: estado.totens.filter((totem) => totem.online).length,
    totens_total: estado.totens.length,
    alertas_ativos: estado.alertas.filter((alerta) => alerta.status === 'PENDENTE').length,
    peso_total_totens_kg: Number(estado.totens.reduce((total, totem) => total + (Number(totem.peso_atual_kg) || 0), 0).toFixed(2)),
  }
}

function carregarEstado() {
  const inicial = estadoInicial()
  try {
    const bruto = localStorage.getItem(STORAGE_KEY)
    if (!bruto) return inicial
    const salvo = JSON.parse(bruto)
    if (!Array.isArray(salvo.totens) || !Array.isArray(salvo.descartes)) return inicial
    return {
      ...inicial,
      ...salvo,
      usuario: { ...inicial.usuario, ...(salvo.usuario || {}) },
      alertas: Array.isArray(salvo.alertas) ? salvo.alertas : inicial.alertas,
      resgates: Array.isArray(salvo.resgates) ? salvo.resgates : [],
    }
  } catch {
    return inicial
  }
}

function carregarFila() {
  try {
    const bruto = localStorage.getItem(QUEUE_KEY)
    const itens = bruto ? JSON.parse(bruto) : []
    return Array.isArray(itens) ? itens : []
  } catch {
    return []
  }
}

function porcentagem(totem) {
  if (totem.percentual_lotacao !== undefined && totem.percentual_lotacao !== null) {
    return Math.round(Number(totem.percentual_lotacao))
  }
  const capacidade = Number(totem.capacidade_max_kg) || 50
  return Math.round((Number(totem.peso_atual_kg) / capacidade) * 100)
}

function statusDoTotem(totem) {
  const percentual = porcentagem(totem)
  if (!totem.online) {
    return {
      chave: 'offline',
      percentual,
      cor: CORES.laranja,
      badge: 'bg-[#FFF3E2] text-[#9A5A13]',
      texto: 'Sem conexão',
      legenda: 'Enchendo ou sem conexão',
    }
  }
  if (percentual >= 80) {
    return {
      chave: 'cheio',
      percentual,
      cor: CORES.vermelho,
      badge: 'bg-red-100 text-red-700',
      texto: 'Cheio • Coleta acionada',
      legenda: 'Cheio',
    }
  }
  if (percentual >= 50) {
    return {
      chave: 'enchendo',
      percentual,
      cor: CORES.laranja,
      badge: 'bg-[#E6F7F0] text-[#0F766E]',
      texto: 'Disponível',
      legenda: 'Enchendo ou sem conexão',
    }
  }
  return {
    chave: 'livre',
    percentual,
    cor: CORES.verde,
    badge: 'bg-[#E6F7F0] text-[#0F766E]',
    texto: 'Disponível',
    legenda: 'Livre',
  }
}

const BRL = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })
const inteiro = new Intl.NumberFormat('pt-BR')

function reais(valor) {
  return BRL.format(Number(valor) || 0)
}

function dataCurta(valor) {
  try {
    return new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: 'short' }).format(new Date(valor))
  } catch {
    return '—'
  }
}

function km(valor) {
  return `${Number(valor || 0).toFixed(1).replace('.', ',')} km`
}

async function chamarApi(caminho, opcoes = {}) {
  if (!API_URL) return { ok: false, motivo: 'sem-url' }
  try {
    const resposta = await fetch(`${API_URL}${caminho}`, {
      ...opcoes,
      headers: { 'Content-Type': 'application/json', ...(opcoes.headers || {}) },
    })
    if (!resposta.ok) return { ok: false, motivo: `http-${resposta.status}` }
    return { ok: true, dados: await resposta.json() }
  } catch {
    return { ok: false, motivo: 'rede' }
  }
}

function montarMatrizQr(semente) {
  let hash = 2166136261
  for (let i = 0; i < semente.length; i += 1) {
    hash ^= semente.charCodeAt(i)
    hash = Math.imul(hash, 16777619) >>> 0
  }
  const tamanho = 21
  const celulas = Array.from({ length: tamanho * tamanho }, () => {
    hash = (Math.imul(hash, 1103515245) + 12345) >>> 0
    return ((hash >>> 16) & 1) === 1
  })
  const marca = (origemX, origemY) => {
    for (let y = 0; y < 7; y += 1) {
      for (let x = 0; x < 7; x += 1) {
        const borda = x === 0 || x === 6 || y === 0 || y === 6
        const centro = x >= 2 && x <= 4 && y >= 2 && y <= 4
        celulas[(origemY + y) * tamanho + (origemX + x)] = borda || centro
      }
    }
  }
  marca(0, 0)
  marca(14, 0)
  marca(0, 14)
  return celulas
}

function CoinIcon({ size = 20 }) {
  return (
    <span
      className="inline-flex shrink-0 items-center justify-center rounded-full border-2 border-[#D99B16] bg-[#F5B82E] shadow-sm"
      style={{ width: size, height: size }}
      aria-hidden="true"
    >
      <span
        className="rounded-full bg-white/35"
        style={{ width: Math.max(3, size * 0.18), height: Math.max(3, size * 0.18) }}
      />
    </span>
  )
}

function Tanque({ totem, compacto = false }) {
  const status = statusDoTotem(totem)
  return (
    <div
      className={`relative flex items-end overflow-hidden rounded-2xl border border-[#E2E8F0] bg-[#F1F5F9] ${compacto ? 'h-[52px] w-[44px]' : 'h-[66px] w-[56px]'}`}
      aria-label={`Lotação ${status.percentual}%`}
    >
      <div
        className="eco-fill absolute inset-x-0 bottom-0"
        style={{ height: `${Math.min(100, status.percentual)}%`, backgroundColor: status.cor, opacity: 0.94 }}
      />
      <span className={`relative z-10 w-full text-center font-extrabold tracking-tight text-[#0D152E] ${compacto ? 'text-[13px]' : 'text-[15px]'}`}>
        {status.percentual}%
      </span>
    </div>
  )
}

function StatusBadge({ totem }) {
  const status = statusDoTotem(totem)
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-bold ${status.badge}`}>
      <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: status.cor }} />
      {status.texto}
    </span>
  )
}

function CabecalhoSimples({ titulo, subtitulo, acao }) {
  return (
    <div className="mb-5 flex items-start justify-between gap-3">
      <div>
        <h1 className="text-[26px] font-extrabold leading-tight tracking-tight text-[#0D152E]">{titulo}</h1>
        {subtitulo ? <p className="mt-1 text-[12px] font-medium text-[#7A869C]">{subtitulo}</p> : null}
      </div>
      {acao}
    </div>
  )
}

function HomeView({ estado, resumo, sincronizado, onMapa, onCarteira, onDescarte }) {
  const maisPerto = [...estado.totens].sort((a, b) => Number(a.distancia_km) - Number(b.distancia_km))[0]
  const circunferencia = 2 * Math.PI * 72

  return (
    <div className="px-4 pt-5">
      <div className="mb-5 flex items-center justify-between">
        <div>
          <p className="text-[13px] font-medium text-[#7A869C]">Bom dia,</p>
          <h1 className="text-[24px] font-extrabold leading-tight tracking-tight text-[#0D152E]">Maria</h1>
          <p className="mt-1 text-[10px] font-semibold tracking-wide text-[#9AA6BA]">ECOCUIABÁ • LC 515/2022</p>
        </div>
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            className="relative flex h-10 w-10 items-center justify-center rounded-full border border-[#E8EEF8] bg-white text-[#0D152E] shadow-sm transition hover:border-[#DCE7FE]"
            aria-label="Notificações"
          >
            <Bell size={17} />
            <span className="absolute right-2.5 top-2 h-2 w-2 rounded-full bg-[#EF4444] ring-2 ring-white" />
          </button>
          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#0D152E] text-[15px] font-extrabold text-white shadow-md">
            M
          </div>
        </div>
      </div>

      <section className="rounded-[28px] border border-[#DCE7FE] bg-[#EAF1FF] p-5 shadow-[0_12px_30px_-20px_rgba(41,72,216,0.45)]">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-extrabold uppercase tracking-[0.12em] text-[#2948D8]">Seu IPTU Verde</span>
          <span className={`rounded-full bg-white px-2 py-1 text-[9px] font-bold ${sincronizado === 'online' ? 'text-[#0F766E]' : 'text-[#9A5A13]'}`}>
            {sincronizado === 'online' ? 'Sincronizado' : 'Modo offline'}
          </span>
        </div>

        <div className="relative mx-auto mt-3 h-[176px] w-[176px]">
          <svg viewBox="0 0 176 176" className="h-full w-full -rotate-90" aria-hidden="true">
            <circle cx="88" cy="88" r="72" fill="none" stroke="#DCE7FE" strokeWidth="12" />
            <circle
              cx="88"
              cy="88"
              r="72"
              fill="none"
              stroke={CORES.royal}
              strokeWidth="12"
              strokeLinecap="round"
              strokeDasharray={circunferencia}
              strokeDashoffset={circunferencia * (1 - resumo.progresso_percentual / 100)}
              style={{ transition: 'stroke-dashoffset 700ms ease' }}
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <CoinIcon size={30} />
            <span className="mt-1.5 text-[27px] font-extrabold leading-none tracking-tight text-[#0D152E]">
              {inteiro.format(resumo.ecocoins)}
            </span>
            <span className="mt-1 text-[11px] font-semibold text-[#5D6B85]">EcoCoins</span>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-3">
          <div className="rounded-2xl bg-white p-3 shadow-sm">
            <p className="text-[10px] font-semibold text-[#7A869C]">Desconto IPTU</p>
            <p className="mt-1 text-[18px] font-extrabold tracking-tight text-[#0D152E]">{reais(resumo.desconto_iptu_reais)}</p>
            <p className="mt-0.5 text-[9px] font-medium text-[#A0AABD]"> IPTU Sustentável</p>
          </div>
          <div className="rounded-2xl bg-white p-3 shadow-sm">
            <p className="text-[10px] font-semibold text-[#7A869C]">Falta p/ meta</p>
            <p className="mt-1 text-[18px] font-extrabold tracking-tight text-[#0D152E]">{reais(resumo.falta_meta_reais)}</p>
            <p className="mt-0.5 text-[9px] font-medium text-[#A0AABD]">Meta {reais(resumo.meta_iptu_reais)}</p>
          </div>
        </div>

        <div className="mt-4 flex gap-2.5">
          <button
            type="button"
            onClick={onDescarte}
            className="flex flex-1 items-center justify-center gap-2 rounded-full bg-[#2948D8] px-4 py-3 text-[12px] font-extrabold text-white shadow-md transition hover:bg-[#1E3BB8] active:scale-[0.98]"
          >
            <Recycle size={16} /> Descartar
          </button>
          <button
            type="button"
            onClick={onCarteira}
            className="flex items-center justify-center gap-2 rounded-full border border-[#DCE7FE] bg-white px-5 py-3 text-[12px] font-extrabold text-[#0D152E] transition hover:border-[#2948D8]"
          >
            <Wallet size={16} /> Carteira
          </button>
        </div>
      </section>

      <div className="mb-3 mt-7 flex items-center justify-between">
        <h2 className="text-[15px] font-extrabold tracking-tight text-[#0D152E]">Totem mais perto</h2>
        <button type="button" onClick={onMapa} className="flex items-center gap-1 text-[11px] font-extrabold text-[#2948D8]">
          Ver mapa <ChevronRight size={13} />
        </button>
      </div>

      {maisPerto ? (
        <div className="eco-rise rounded-[24px] border border-[#EEF2F8] bg-white p-4 shadow-[0_14px_34px_-24px_rgba(13,21,46,0.45)]">
          <div className="flex gap-3">
            <Tanque totem={maisPerto} />
            <div className="min-w-0 flex-1 pt-0.5">
              <h3 className="truncate text-[14px] font-extrabold leading-tight tracking-tight text-[#0D152E]">{maisPerto.nome}</h3>
              <div className="mt-2">
                <StatusBadge totem={maisPerto} />
              </div>
              <p className="mt-2 text-[11px] font-semibold text-[#6C7890]">
                A {km(maisPerto.distancia_km)}, em {maisPerto.bairro}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onDescarte(maisPerto)}
            className="mt-4 flex w-full items-center justify-center gap-2 rounded-full bg-[#0D152E] px-4 py-3 text-[12px] font-extrabold text-white transition hover:bg-[#24304E] active:scale-[0.98]"
          >
            Descartar aqui <ArrowRight size={15} />
          </button>
        </div>
      ) : null}

      <div className="mt-5 flex items-center gap-2 rounded-2xl bg-[#F7F9FD] p-3 text-[10px] font-medium text-[#7A869C]">
        <ShieldCheck size={14} className="text-[#10B981]" />
        Descarte auditado por sensores IoT com benefício tributário previsto na LC nº 515/2022.
      </div>
    </div>
  )
}

function MapaCanvas({ totens, onSelecionar }) {
  return (
    <div className="relative h-[300px] w-full overflow-hidden rounded-[24px] bg-[#EEF3F8]">
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 h-full w-full" aria-hidden="true">
        <rect width="100" height="100" fill="#EEF3F8" />
        <path d="M4 8 Q18 4 27 13 T45 12 L49 3 L58 5 L55 17 Q70 19 74 9 L92 11 L96 25 Q82 29 78 40 T60 43 Q52 54 38 49 T17 56 Q7 48 3 37 Z" fill="#DCEBD9" opacity="0.85" />
        <path d="M70 61 Q84 55 96 62 L99 92 Q82 99 66 88 Z" fill="#DCEBD9" opacity="0.7" />
        <path d="M-6 74 C12 69 20 58 36 55 C50 52 55 42 68 39 C82 35 90 25 106 20" fill="none" stroke="#BEDBF6" strokeWidth="7" strokeLinecap="round" />
        <path d="M-6 74 C12 69 20 58 36 55 C50 52 55 42 68 39 C82 35 90 25 106 20" fill="none" stroke="#D7EAFB" strokeWidth="3" strokeLinecap="round" />
        <g stroke="#FFFFFF" strokeWidth="2.6" fill="none" strokeLinecap="round">
          <path d="M0 28 L100 18" />
          <path d="M0 47 L100 58" />
          <path d="M0 86 L100 80" />
          <path d="M14 0 L24 100" />
          <path d="M45 0 L40 100" />
          <path d="M76 0 L88 100" />
        </g>
        <g stroke="#DEE7F0" strokeWidth="0.7" fill="none">
          <path d="M0 12 L100 9" /><path d="M0 37 L100 34" /><path d="M0 63 L100 70" /><path d="M0 94 L100 91" />
          <path d="M8 0 L4 100" /><path d="M32 0 L30 100" /><path d="M60 0 L64 100" /><path d="M94 0 L98 100" />
        </g>
        <text x="29" y="57" fill="#9BB2C7" fontSize="3.4" fontWeight="700">RIO CUIABÁ</text>
        <text x="66" y="16" fill="#8FAE96" fontSize="3" fontWeight="700">MÃE BONIFÁCIA</text>
      </svg>

      <div className="absolute left-3 top-3 z-20 flex items-center gap-2 rounded-full bg-white px-3 py-2 text-[10px] font-extrabold text-[#0D152E] shadow-md">
        <span className="h-2 w-2 rounded-full bg-[#10B981]" /> Você <span className="text-[#B6C0D0]">•</span> {totens.length} totens em Cuiabá
      </div>

      <div className="absolute left-[38%] top-[46%] z-20 -translate-x-1/2 -translate-y-1/2">
        <span className="eco-halo absolute inset-0 -m-4 rounded-full bg-[#4F7CF6]" />
        <span className="relative block h-4 w-4 rounded-full border-[3px] border-white bg-[#2948D8] shadow-lg" />
      </div>

      {totens.map((totem) => {
        const status = statusDoTotem(totem)
        return (
          <button
            key={totem.id}
            type="button"
            onClick={() => onSelecionar(totem)}
            style={{ left: `${Number(totem.pos_x) || 50}%`, top: `${Number(totem.pos_y) || 50}%` }}
            className="absolute z-10 -translate-x-1/2 -translate-y-full rounded-full bg-[#0D152E] px-2 py-1 text-[10px] font-extrabold text-white shadow-[0_6px_14px_rgba(13,21,46,0.3)] transition hover:z-20 hover:scale-110"
            aria-label={`${totem.nome}, ${status.percentual}%`}
          >
            {status.percentual}%
            <span
              className="absolute -right-0.5 -top-0.5 h-3 w-3 rounded-full border-2 border-white"
              style={{ backgroundColor: status.cor }}
            />
          </button>
        )
      })}
    </div>
  )
}

function MapaView({ estado, onSelecionar, onVoltar }) {
  const ordenados = [...estado.totens].sort((a, b) => Number(a.distancia_km) - Number(b.distancia_km))
  return (
    <div className="px-4 pt-5">
      <CabecalhoSimples
        titulo="Mapa"
        subtitulo="Totens IoT ativos em Cuiabá • tempo real"
        acao={
          <button type="button" onClick={onVoltar} className="rounded-full border border-[#E8EEF8] p-2 text-[#7A869C]">
            <X size={15} />
          </button>
        }
      />
      <MapaCanvas totens={estado.totens} onSelecionar={onSelecionar} />
      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[10px] font-semibold text-[#6C7890]">
        <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-[#10B981]" /> Livre</span>
        <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-[#E59838]" /> Enchendo ou sem conexão</span>
        <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-[#EF4444]" /> Cheio</span>
      </div>

      <h2 className="mb-3 mt-6 text-[15px] font-extrabold tracking-tight text-[#0D152E]">Totens perto de você</h2>
      <div className="space-y-3">
        {ordenados.map((totem) => {
          const status = statusDoTotem(totem)
          return (
            <div key={totem.id} className="rounded-[22px] border border-[#EEF2F8] bg-white p-3 shadow-sm">
              <div className="flex gap-3">
                <Tanque totem={totem} />
                <div className="min-w-0 flex-1">
                  <h3 className="truncate text-[13px] font-extrabold leading-tight tracking-tight text-[#0D152E]">{totem.nome}</h3>
                  <p className="mt-0.5 text-[10px] font-medium text-[#8B97AA]">{totem.bairro} • {km(totem.distancia_km)}</p>
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    <StatusBadge totem={totem} />
                    <span className="text-[10px] font-semibold text-[#6C7890]">{Number(totem.peso_atual_kg).toFixed(1).replace('.', ',')} kg de 50 kg</span>
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onSelecionar(totem)}
                disabled={status.chave === 'offline'}
                className="mt-3 w-full rounded-full bg-[#2948D8] px-4 py-2.5 text-[11px] font-extrabold text-white transition hover:bg-[#1E3BB8] disabled:bg-[#B9C6E8]"
              >
                {status.chave === 'offline' ? 'Totem sem conexão' : 'Descartar aqui'}
              </button>
            </div>
          )
        })}
      </div>
    </div>
  )
}

function EtapaProgresso({ etapa }) {
  return (
    <div className="flex gap-1.5">
      {[1, 2, 3, 4].map((numero) => (
        <span
          key={numero}
          className={`h-1.5 flex-1 rounded-full transition-colors ${numero <= etapa ? 'bg-[#2948D8]' : 'bg-[#DCE7FE]'}`}
        />
      ))}
    </div>
  )
}

function QRCode({ semente }) {
  const celulas = useMemo(() => montarMatrizQr(semente), [semente])
  return (
    <div className="inline-flex rounded-2xl border border-[#DCE7FE] bg-white p-3 shadow-sm">
      <svg viewBox="0 0 21 21" className="h-[148px] w-[148px]" shapeRendering="crispEdges" aria-label="QR Code de pareamento">
        <rect width="21" height="21" fill="#FFFFFF" />
        {celulas.map((ativo, indice) =>
          ativo ? <rect key={indice} x={indice % 21} y={Math.floor(indice / 21)} width="1" height="1" fill={CORES.navy} /> : null,
        )}
      </svg>
    </div>
  )
}

function FluxoDescarte({ fluxo, setFluxo, totens, resultado, onConcluir, onFechar, onIrPara }) {
  const [estadosSensores, setEstadosSensores] = useState(['pendente', 'pendente', 'pendente'])
  const enviado = useRef(false)
  const totem = totens.find((item) => item.id === fluxo.totemId || item.codigo === fluxo.totemId) || totens[0]
  const categoria = CATEGORIAS[fluxo.categoriaIndex]
  const status = totem ? statusDoTotem(totem) : null

  useEffect(() => {
    if (fluxo.step === 1 || fluxo.step === 2) enviado.current = false
  }, [fluxo.step])

  useEffect(() => {
    if (fluxo.step !== 3) return undefined
    const timers = [
      window.setTimeout(() => setEstadosSensores(['ok', 'pendente', 'pendente']), 650),
      window.setTimeout(() => setEstadosSensores(['ok', 'scaneando', 'pendente']), 800),
      window.setTimeout(() => setEstadosSensores(['ok', 'ok', 'pendente']), 1450),
      window.setTimeout(() => setEstadosSensores(['ok', 'ok', 'scaneando']), 1600),
      window.setTimeout(() => setEstadosSensores(['ok', 'ok', 'ok']), 2300),
      window.setTimeout(() => {
        if (!enviado.current) {
          enviado.current = true
          onConcluir()
        }
      }, 2750),
    ]
    return () => timers.forEach((timer) => window.clearTimeout(timer))
  }, [fluxo.step, onConcluir])

  const titulos = {
    1: 'Confirmar ecoponto',
    2: 'Parear com o totem',
    3: 'Validação dos sensores',
    4: 'Descarte confirmado',
  }

  const sensores = [
    { nome: 'Balança de precisão', detalhe: 'Peso do eletrônico', Icone: Scale },
    { nome: 'Sensor indutivo', detalhe: 'Detecção de metais', Icone: ScanLine },
    { nome: 'Câmera interna', detalhe: 'Inspeção de circuitos', Icone: Camera },
  ]

  return (
    <div className="absolute inset-0 z-40 flex flex-col bg-white">
      <div className="border-b border-[#EEF2F8] px-4 pb-4 pt-5">
        <div className="mb-4 flex items-center justify-between">
          <button type="button" onClick={onFechar} className="flex h-9 w-9 items-center justify-center rounded-full bg-[#F4F7FC] text-[#0D152E]">
            <X size={17} />
          </button>
          <span className="text-[11px] font-extrabold text-[#7A869C]">Passo {fluxo.step} de 4</span>
          <div className="h-9 w-9" />
        </div>
        <EtapaProgresso etapa={fluxo.step} />
        <h2 className="mt-4 text-[22px] font-extrabold tracking-tight text-[#0D152E]">{titulos[fluxo.step]}</h2>
      </div>

      <div className="no-scrollbar flex-1 overflow-y-auto px-4 pb-8 pt-5">
        {fluxo.step === 1 ? (
          <div className="eco-rise space-y-5">
            <div>
              <label className="text-[11px] font-extrabold uppercase tracking-wide text-[#7A869C]" htmlFor="totem-select">
                Ecoponto
              </label>
              <select
                id="totem-select"
                value={totem?.codigo || totem?.id || ''}
                onChange={(evento) => setFluxo((atual) => ({ ...atual, totemId: evento.target.value }))}
                className="mt-2 w-full rounded-2xl border border-[#DCE7FE] bg-[#F8FAFF] px-4 py-3 text-[12px] font-bold text-[#0D152E] outline-none focus:border-[#2948D8]"
              >
                {totens.map((item) => (
                  <option key={item.id} value={item.codigo || item.id}>
                    {item.codigo} • {item.nome}
                  </option>
                ))}
              </select>
              {totem ? (
                <div className="mt-3 flex items-center gap-3 rounded-2xl border border-[#EEF2F8] bg-white p-3">
                  <Tanque totem={totem} compacto />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[12px] font-extrabold text-[#0D152E]">{totem.nome}</p>
                    <p className="text-[10px] font-medium text-[#8B97AA]">{totem.bairro} • {km(totem.distancia_km)}</p>
                  </div>
                  <StatusBadge totem={totem} />
                </div>
              ) : null}
            </div>

            <div>
              <p className="text-[11px] font-extrabold uppercase tracking-wide text-[#7A869C]">O que você vai descartar?</p>
              <div className="mt-2 space-y-2.5">
                {CATEGORIAS.map((item, indice) => {
                  const Icone = item.Icone
                  const ativo = fluxo.categoriaIndex === indice
                  return (
                    <button
                      key={item.nome}
                      type="button"
                      onClick={() => setFluxo((atual) => ({ ...atual, categoriaIndex: indice }))}
                      className={`flex w-full items-center gap-3 rounded-2xl border p-3 text-left transition ${
                        ativo ? 'border-[#2948D8] bg-[#F2F6FF] shadow-sm' : 'border-[#E8EEF8] bg-white'
                      }`}
                    >
                      <span className={`flex h-10 w-10 items-center justify-center rounded-xl ${ativo ? 'bg-[#2948D8] text-white' : 'bg-[#F4F7FC] text-[#2948D8]'}`}>
                        <Icone size={18} />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-[12px] font-extrabold text-[#0D152E]">{item.nome}</span>
                        <span className="block text-[10px] font-medium text-[#8B97AA]">{item.descricao}</span>
                      </span>
                      <span className="text-right">
                        <span className="block text-[12px] font-extrabold text-[#2948D8]">{item.peso.toFixed(1).replace('.', ',')} kg</span>
                        <span className="block text-[9px] font-semibold text-[#A0AABD]">+{inteiro.format(item.peso * 200)} coins</span>
                      </span>
                    </button>
                  )
                })}
              </div>
            </div>

            <button
              type="button"
              disabled={fluxo.categoriaIndex === null || !totem?.online}
              onClick={() => setFluxo((atual) => ({ ...atual, step: 2 }))}
              className="flex w-full items-center justify-center gap-2 rounded-full bg-[#2948D8] px-5 py-3.5 text-[12px] font-extrabold text-white transition hover:bg-[#1E3BB8] disabled:bg-[#B9C6E8]"
            >
              Continuar <ArrowRight size={16} />
            </button>
            {totem && !totem.online ? <p className="text-center text-[10px] font-semibold text-[#9A5A13]">Este totem está offline. Escolha outro para descarte imediato.</p> : null}
          </div>
        ) : null}

        {fluxo.step === 2 ? (
          <div className="eco-rise flex flex-col items-center text-center">
            <div className="mb-4 flex items-center gap-2 rounded-full bg-[#EAF1FF] px-3 py-1.5 text-[10px] font-extrabold text-[#2948D8]">
              <Wifi size={13} /> {totem?.codigo} • PRÉ-CÂMARA
            </div>
            <QRCode semente={`${totem?.codigo || 'TOT-03'}-PRE-CAMARA-ECOCUIABA`} />
            <p className="mt-5 text-[13px] font-extrabold text-[#0D152E]">Aponte a câmera para o QR Code</p>
            <p className="mt-1.5 max-w-[280px] text-[11px] font-medium leading-relaxed text-[#7A869C]">
              O pareamento libera a pré-câmara e autoriza a leitura dos sensores do totem {totem?.nome}.
            </p>
            <div className="mt-6 w-full rounded-2xl bg-[#F7F9FD] p-4 text-left">
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-semibold text-[#7A869C]">Item selecionado</span>
                <span className="font-extrabold text-[#0D152E]">{categoria?.nome}</span>
              </div>
              <div className="mt-2 flex items-center justify-between text-[11px]">
                <span className="font-semibold text-[#7A869C]">Peso estimado</span>
                <span className="font-extrabold text-[#0D152E]">{categoria?.peso.toFixed(1).replace('.', ',')} kg</span>
              </div>
              <div className="mt-2 flex items-center justify-between text-[11px]">
                <span className="font-semibold text-[#7A869C]">Crédito previsto</span>
                <span className="flex items-center gap-1 font-extrabold text-[#2948D8]">
                  <CoinIcon size={14} /> +{inteiro.format((categoria?.peso || 0) * 200)}
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setFluxo((atual) => ({ ...atual, step: 3 }))}
              className="mt-6 flex w-full items-center justify-center gap-2 rounded-full bg-[#2948D8] px-5 py-3.5 text-[12px] font-extrabold text-white transition hover:bg-[#1E3BB8]"
            >
              <Camera size={16} /> Simular Leitura & Abrir Pré-Câmara
            </button>
            <button type="button" onClick={() => setFluxo((atual) => ({ ...atual, step: 1 }))} className="mt-3 text-[11px] font-bold text-[#7A869C]">
              Voltar
            </button>
          </div>
        ) : null}

        {fluxo.step === 3 ? (
          <div className="eco-rise">
            <div className="relative mb-6 h-40 overflow-hidden rounded-[24px] bg-[#0D152E]">
              <div className="absolute inset-0 opacity-25" style={{ backgroundImage: 'linear-gradient(#4F7CF6 1px, transparent 1px), linear-gradient(90deg, #4F7CF6 1px, transparent 1px)', backgroundSize: '18px 18px' }} />
              <div className="eco-scan-line absolute left-1/2 top-1/2 h-16 w-28 -translate-x-1/2 rounded-xl border border-[#4F7CF6] bg-[#2948D8]/20" />
              <div className="absolute inset-x-0 bottom-3 text-center text-[10px] font-bold tracking-widest text-white/70">
                INSPEÇÃO IoT EM ANDAMENTO
              </div>
              <ScanLine size={30} className="absolute left-4 top-4 text-[#4F7CF6]" />
            </div>
            <div className="space-y-3">
              {sensores.map((sensor, indice) => {
                const estadoSensor = estadosSensores[indice]
                const Icone = sensor.Icone
                return (
                  <div key={sensor.nome} className={`flex items-center gap-3 rounded-2xl border p-3 transition ${estadoSensor === 'ok' ? 'border-[#B9EBD8] bg-[#F1FBF7]' : estadoSensor === 'scaneando' ? 'border-[#DCE7FE] bg-[#F5F8FF]' : 'border-[#E8EEF8] bg-white'}`}>
                    <span className={`flex h-10 w-10 items-center justify-center rounded-xl ${estadoSensor === 'ok' ? 'bg-[#10B981] text-white' : 'bg-[#F4F7FC] text-[#2948D8]'}`}>
                      <Icone size={18} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-[12px] font-extrabold text-[#0D152E]">{sensor.nome}</span>
                      <span className="block text-[10px] font-medium text-[#8B97AA]">{sensor.detalhe}</span>
                    </span>
                    {estadoSensor === 'ok' ? (
                      <span className="flex items-center gap-1 text-[10px] font-extrabold text-[#0F766E]"><Check size={14} /> OK</span>
                    ) : estadoSensor === 'scaneando' ? (
                      <span className="flex items-center gap-1.5 text-[10px] font-extrabold text-[#2948D8]"><RefreshCw size={13} className="eco-spin" /> Lendo</span>
                    ) : (
                      <span className="h-2 w-2 rounded-full bg-[#D7DEEA]" />
                    )}
                  </div>
                )
              })}
            </div>
            <p className="mt-5 text-center text-[10px] font-medium text-[#8B97AA]">Aguarde a validação dos três sensores físicos…</p>
          </div>
        ) : null}

        {fluxo.step === 4 && resultado ? (
          <div className="eco-rise">
            <div className="flex flex-col items-center text-center">
              <span className="flex h-16 w-16 items-center justify-center rounded-full bg-[#E6F7F0] text-[#10B981]">
                <CheckCircle2 size={34} />
              </span>
              <h3 className="mt-4 text-[20px] font-extrabold tracking-tight text-[#0D152E]">Descarte registrado!</h3>
              <p className="mt-1 text-[11px] font-medium text-[#7A869C]">{categoria?.nome} • {totem?.codigo}</p>
              <div className="mt-5 flex items-center gap-2 rounded-2xl bg-[#EAF1FF] px-5 py-3">
                <CoinIcon size={24} />
                <span className="text-[22px] font-extrabold tracking-tight text-[#2948D8]">+{inteiro.format(resultado.coins)}</span>
                <span className="text-[11px] font-extrabold text-[#2948D8]">EcoCoins</span>
              </div>
            </div>

            <div className="mt-6 space-y-3">
              <div className="flex items-center justify-between rounded-2xl border border-[#EEF2F8] p-3">
                <span className="flex items-center gap-2 text-[11px] font-semibold text-[#7A869C]"><Coins size={15} className="text-[#F5B82E]" /> Saldo de EcoCoins</span>
                <span className="text-[14px] font-extrabold tracking-tight text-[#0D152E]">{inteiro.format(resultado.saldo)}</span>
              </div>
              <div className="flex items-center justify-between rounded-2xl border border-[#EEF2F8] p-3">
                <span className="flex items-center gap-2 text-[11px] font-semibold text-[#7A869C]"><CircleDollarSign size={15} className="text-[#10B981]" /> Desconto no IPTU</span>
                <span className="text-[14px] font-extrabold tracking-tight text-[#0D152E]">+{reais(resultado.reais)}</span>
              </div>
              <div className="rounded-2xl border border-[#EEF2F8] p-3">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold text-[#7A869C]">Lotação do {totem?.codigo}</span>
                  <span className="text-[12px] font-extrabold text-[#0D152E]">{resultado.percentual}%</span>
                </div>
                <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-[#F1F5F9]">
                  <div className="h-full rounded-full transition-all duration-700" style={{ width: `${Math.min(100, resultado.percentual)}%`, backgroundColor: resultado.percentual >= 80 ? CORES.vermelho : resultado.percentual >= 50 ? CORES.laranja : CORES.verde }} />
                </div>
              </div>
            </div>

            {resultado.percentual >= 80 ? (
              <div className="mt-4 flex gap-2.5 rounded-2xl bg-red-50 p-3 text-red-700">
                <AlertTriangle size={17} className="shrink-0" />
                <p className="text-[10px] font-bold leading-relaxed">Limiar de 80% atingido. Alerta enviado à cooperativa para coleta imediata.</p>
              </div>
            ) : null}

            <div className="mt-4 flex items-center gap-2 rounded-2xl bg-[#F7F9FD] p-3 text-[10px] font-semibold text-[#7A869C]">
              {resultado.sincronizado ? <CheckCircle2 size={14} className="text-[#10B981]" /> : <WifiOff size={14} className="text-[#E59838]" />}
              {resultado.sincronizado ? 'Sincronizado com a API EcoCuiabá' : 'Salvo na fila offline • sincronizará depois'}
            </div>

            <div className="mt-6 flex gap-2.5">
              <button type="button" onClick={onFechar} className="flex-1 rounded-full bg-[#0D152E] px-4 py-3 text-[12px] font-extrabold text-white">Concluir</button>
              <button type="button" onClick={() => onIrPara('mapa')} className="rounded-full border border-[#DCE7FE] px-4 py-3 text-[12px] font-extrabold text-[#2948D8]">Ver mapa</button>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  )
}

function CarteiraView({ estado, resumo, sincronizado, onResgatar, onVoltar }) {
  return (
    <div className="px-4 pt-5">
      <CabecalhoSimples
        titulo="Carteira"
        subtitulo="Seus créditos de IPTU Verde • LC 515/2022"
        acao={<button type="button" onClick={onVoltar} className="rounded-full border border-[#E8EEF8] p-2 text-[#7A869C]"><X size={15} /></button>}
      />

      <section className="rounded-[28px] bg-[#0D152E] p-5 text-white shadow-xl">
        <div className="flex items-center justify-between">
          <span className="text-[10px] font-extrabold uppercase tracking-[0.14em] text-white/60">Saldo disponível</span>
          <CoinIcon size={26} />
        </div>
        <p className="mt-3 text-[34px] font-extrabold leading-none tracking-tight">{inteiro.format(resumo.ecocoins)}</p>
        <p className="mt-1 text-[11px] font-semibold text-white/60">EcoCoins</p>
        <div className="mt-5 flex items-center justify-between rounded-2xl bg-white/10 p-3">
          <span className="text-[11px] font-semibold text-white/70">Equivalente em IPTU Verde</span>
          <span className="text-[16px] font-extrabold tracking-tight text-[#F5B82E]">{reais(resumo.desconto_iptu_reais)}</span>
        </div>
      </section>

      <div className="mt-5 flex items-center justify-between">
        <h2 className="text-[15px] font-extrabold tracking-tight">Troque seus EcoCoins</h2>
        <span className={`text-[9px] font-bold ${sincronizado === 'online' ? 'text-[#0F766E]' : 'text-[#9A5A13]'}`}>{sincronizado === 'online' ? 'Online' : 'Offline'}</span>
      </div>
      <div className="mt-3 grid grid-cols-1 gap-2.5">
        {RECOMPENSAS.map((recompensa) => {
          const Icone = recompensa.Icone
          const podeTrocar = resumo.ecocoins >= recompensa.custo
          return (
            <div key={recompensa.nome} className="flex items-center gap-3 rounded-2xl border border-[#EEF2F8] bg-white p-3 shadow-sm">
              <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#EAF1FF] text-[#2948D8]"><Icone size={20} /></span>
              <span className="min-w-0 flex-1">
                <span className="block text-[12px] font-extrabold text-[#0D152E]">{recompensa.nome}</span>
                <span className="block text-[10px] font-medium text-[#8B97AA]">{recompensa.descricao}</span>
              </span>
              <button
                type="button"
                disabled={!podeTrocar}
                onClick={() => onResgatar(recompensa)}
                className="flex items-center gap-1 rounded-full bg-[#2948D8] px-3 py-2 text-[10px] font-extrabold text-white transition hover:bg-[#1E3BB8] disabled:bg-[#B9C6E8]"
              >
                <CoinIcon size={13} /> {inteiro.format(recompensa.custo)}
              </button>
            </div>
          )
        })}
      </div>

      <h2 className="mb-3 mt-7 text-[15px] font-extrabold tracking-tight">Histórico auditado</h2>
      <div className="space-y-2.5">
        {estado.descartes.length === 0 ? <p className="rounded-2xl bg-[#F7F9FD] p-4 text-center text-[11px] font-medium text-[#8B97AA]">Nenhum descarte registrado.</p> : null}
        {estado.descartes.slice(0, 10).map((descarte) => (
          <div key={descarte.id} className="flex items-center gap-3 rounded-2xl border border-[#EEF2F8] bg-white p-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#E6F7F0] text-[#0F766E]"><Recycle size={16} /></span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[11px] font-extrabold text-[#0D152E]">{descarte.categoria_item}</span>
              <span className="block text-[9px] font-medium text-[#8B97AA]">{dataCurta(descarte.criado_em)} • {descarte.totem_codigo || descarte.totem_id} • {Number(descarte.peso_kg).toFixed(1).replace('.', ',')} kg</span>
            </span>
            <span className="text-right">
              <span className="block text-[11px] font-extrabold text-[#2948D8]">+{inteiro.format(descarte.ecocoins_gerados)}</span>
              <span className="block text-[9px] font-semibold text-[#8B97AA]">{reais(descarte.valor_iptu_reais)}</span>
            </span>
          </div>
        ))}
      </div>
    </div>
  )
}

function PerfilView({ estado, resumo, onVoltar }) {
  return (
    <div className="px-4 pt-5">
      <CabecalhoSimples
        titulo="Perfil"
        subtitulo="Dados cadastrais e impacto ambiental"
        acao={<button type="button" onClick={onVoltar} className="rounded-full border border-[#E8EEF8] p-2 text-[#7A869C]"><X size={15} /></button>}
      />

      <div className="flex items-center gap-3 rounded-[24px] border border-[#EEF2F8] bg-white p-4 shadow-sm">
        <div className="flex h-14 w-14 items-center justify-center rounded-full bg-[#0D152E] text-[22px] font-extrabold text-white">M</div>
        <div>
          <p className="text-[16px] font-extrabold tracking-tight">{estado.usuario.nome}</p>
          <p className="text-[11px] font-semibold text-[#7A869C]">CPF {estado.usuario.cpf}</p>
          <span className="mt-1 inline-flex items-center gap-1 rounded-full bg-[#E6F7F0] px-2 py-0.5 text-[9px] font-extrabold text-[#0F766E]"><Check size={11} /> CPF validado</span>
        </div>
      </div>

      <div className="mt-4 rounded-[24px] border border-[#DCE7FE] bg-[#EAF1FF] p-4">
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-[#2948D8]"><Building2 size={19} /></span>
          <div>
            <p className="text-[12px] font-extrabold text-[#0D152E]">Integração SEFAZ Cuiabá</p>
            <p className="mt-1 text-[10px] font-medium leading-relaxed text-[#5D6B85]">
              Lei Complementar nº 515/2022 — IPTU Sustentável. CPF vinculado ao cadastro municipal para apuração do desconto.
            </p>
            <div className="mt-3 flex items-center gap-2 rounded-xl bg-white px-3 py-2">
              <ShieldCheck size={14} className="text-[#10B981]" />
              <span className="text-[10px] font-extrabold text-[#0F766E]">Status: integrado e ativo</span>
            </div>
          </div>
        </div>
      </div>

      <h2 className="mb-3 mt-7 text-[15px] font-extrabold tracking-tight">Impacto ambiental</h2>
      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-2xl border border-[#EEF2F8] bg-white p-4">
          <Leaf size={18} className="text-[#10B981]" />
          <p className="mt-3 text-[24px] font-extrabold tracking-tight text-[#0D152E]">{resumo.kg_reciclados.toFixed(1).replace('.', ',')}</p>
          <p className="text-[10px] font-semibold text-[#7A869C]">kg reciclados</p>
        </div>
        <div className="rounded-2xl border border-[#EEF2F8] bg-white p-4">
          <Activity size={18} className="text-[#2948D8]" />
          <p className="mt-3 text-[24px] font-extrabold tracking-tight text-[#0D152E]">{resumo.co2_evitado_kg.toFixed(1).replace('.', ',')}</p>
          <p className="text-[10px] font-semibold text-[#7A869C]">kg de CO₂ evitado</p>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-3">
        <div className="rounded-2xl bg-[#F7F9FD] p-4">
          <p className="text-[20px] font-extrabold tracking-tight text-[#0D152E]">{resumo.total_descartes}</p>
          <p className="text-[10px] font-semibold text-[#7A869C]">descartes auditados</p>
        </div>
        <div className="rounded-2xl bg-[#F7F9FD] p-4">
          <p className="text-[20px] font-extrabold tracking-tight text-[#0D152E]">{reais(resumo.desconto_iptu_reais)}</p>
          <p className="text-[10px] font-semibold text-[#7A869C]">desconto conquistado</p>
        </div>
      </div>

      <div className="mt-6 flex items-start gap-2 rounded-2xl bg-[#F7F9FD] p-3 text-[10px] font-medium leading-relaxed text-[#7A869C]">
        <FileCheck2 size={14} className="mt-0.5 shrink-0 text-[#2948D8]" />
        Cada descarte é validado por balança, sensor indutivo e câmera interna, gerando comprovante de logística reversa.
      </div>
    </div>
  )
}

function Dock({ view, setView, onDescartar }) {
  const basico = 'flex items-center justify-center rounded-2xl px-3 py-2.5 transition'
  const ativo = 'bg-[#24304E] text-white px-4 py-2.5 rounded-2xl flex items-center gap-2'
  return (
    <div className="pointer-events-none absolute inset-x-3 bottom-3 z-30">
      <nav className="pointer-events-auto flex items-center justify-between rounded-[28px] bg-[#0D152E] p-2 shadow-2xl" aria-label="Navegação principal">
        <button type="button" onClick={() => setView('home')} className={view === 'home' ? `${basico} ${ativo} text-[11px] font-extrabold` : `${basico} text-white/55`} aria-label="Início">
          <Home size={19} /> {view === 'home' ? 'Início' : null}
        </button>
        <button type="button" onClick={() => setView('mapa')} className={view === 'mapa' ? `${basico} ${ativo} text-[11px] font-extrabold` : `${basico} text-white/55`} aria-label="Mapa">
          <MapIcon size={19} /> {view === 'mapa' ? 'Mapa' : null}
        </button>
        <button
          type="button"
          onClick={onDescartar}
          className="flex h-11 w-12 items-center justify-center rounded-2xl bg-[#4F7CF6] text-white shadow-md transition hover:bg-[#3D69E4] active:scale-95"
          aria-label="Novo descarte"
        >
          <Plus size={24} strokeWidth={2.6} />
        </button>
        <button type="button" onClick={() => setView('carteira')} className={`${basico} ${view === 'carteira' ? 'text-white' : 'text-white/55'}`} aria-label="Carteira">
          <Wallet size={19} />
        </button>
        <button type="button" onClick={() => setView('perfil')} className={`${basico} ${view === 'perfil' ? 'text-white' : 'text-white/55'}`} aria-label="Perfil">
          <UserRound size={19} />
        </button>
      </nav>
    </div>
  )
}

function StatusBar() {
  return (
    <div className="relative flex h-9 shrink-0 items-center justify-between bg-white px-6 pt-1 text-[11px] font-extrabold text-[#0D152E]">
      <span>13:31</span>
      <span className="absolute left-1/2 top-2 h-[22px] w-[92px] -translate-x-1/2 rounded-full bg-[#0D152E]" />
      <span className="flex items-center gap-1.5">
        <span className="tracking-[-1px]">•••</span>
        <BatteryFull size={14} />
        <span>100%</span>
      </span>
    </div>
  )
}

function InstitucionalView({ estado, resumo, sincronizado, onColetar, onVoltar }) {
  return (
    <div className="soft-scroll mx-auto w-full max-w-6xl px-6 pb-14 pt-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-[11px] font-extrabold uppercase tracking-[0.16em] text-[#2948D8]">Painel institucional</p>
          <h1 className="mt-1 text-[30px] font-extrabold tracking-tight text-[#0D152E]">Prefeitura, Cooperativa & IoT</h1>
          <p className="mt-1 text-[12px] font-medium text-[#7A869C]">Telemetria dos totens, logística reversa e auditoria tributária — Lei Complementar nº 515/2022</p>
        </div>
        <button type="button" onClick={onVoltar} className="rounded-full bg-[#0D152E] px-5 py-2.5 text-[11px] font-extrabold text-white">Ver App Cidadão</button>
      </div>

      <div className="mt-7 grid grid-cols-2 gap-4 lg:grid-cols-4">
        {[
          { rotulo: 'EcoCoins emitidos', valor: inteiro.format(resumo.ecocoins), detalhe: `${reais(resumo.desconto_iptu_reais)} em IPTU`, Icone: Coins, cor: '#F5B82E' },
          { rotulo: 'Resíduo em totens', valor: `${resumo.peso_total_totens_kg.toFixed(1).replace('.', ',')} kg`, detalhe: `${resumo.totens_total} pontos monitorados`, Icone: Recycle, cor: '#2948D8' },
          { rotulo: 'Alertas ativos', valor: String(resumo.alertas_ativos), detalhe: 'Coleta pendente', Icone: AlertTriangle, cor: '#EF4444' },
          { rotulo: 'Totens online', valor: `${resumo.totens_online}/${resumo.totens_total}`, detalhe: 'Telemetria em tempo real', Icone: Activity, cor: '#10B981' },
        ].map((kpi) => {
          const Icone = kpi.Icone
          return (
            <div key={kpi.rotulo} className="rounded-[24px] border border-[#EEF2F8] bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-extrabold uppercase tracking-wide text-[#8B97AA]">{kpi.rotulo}</span>
                <Icone size={17} style={{ color: kpi.cor }} />
              </div>
              <p className="mt-3 text-[28px] font-extrabold tracking-tight text-[#0D152E]">{kpi.valor}</p>
              <p className="text-[10px] font-semibold text-[#8B97AA]">{kpi.detalhe}</p>
            </div>
          )
        })}
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-[1.6fr_1fr]">
        <section className="overflow-hidden rounded-[24px] border border-[#EEF2F8] bg-white shadow-sm">
          <div className="flex items-center justify-between border-b border-[#EEF2F8] px-5 py-4">
            <div>
              <h2 className="text-[15px] font-extrabold tracking-tight">Telemetria em tempo real</h2>
              <p className="text-[10px] font-medium text-[#8B97AA]">Peso, lotação e conectividade dos 10 totens</p>
            </div>
            <span className={`flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[9px] font-extrabold ${sincronizado === 'online' ? 'bg-[#E6F7F0] text-[#0F766E]' : 'bg-[#FFF3E2] text-[#9A5A13]'}`}>
              <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: sincronizado === 'online' ? '#10B981' : '#E59838' }} />
              {sincronizado === 'online' ? 'Supabase conectado' : 'Modo demonstração'}
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[660px] text-left">
              <thead>
                <tr className="bg-[#F7F9FD] text-[9px] font-extrabold uppercase tracking-wide text-[#8B97AA]">
                  <th className="px-5 py-3">Totem</th>
                  <th className="px-3 py-3">Bairro</th>
                  <th className="px-3 py-3">Carga</th>
                  <th className="px-3 py-3">Lotação</th>
                  <th className="px-3 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Ação</th>
                </tr>
              </thead>
              <tbody>
                {estado.totens.map((totem) => {
                  const info = statusDoTotem(totem)
                  return (
                    <tr key={totem.id} className="border-t border-[#F0F3F9] text-[11px]">
                      <td className="px-5 py-3">
                        <p className="font-extrabold text-[#0D152E]">{totem.codigo}</p>
                        <p className="text-[9px] font-medium text-[#8B97AA]">{totem.nome}</p>
                      </td>
                      <td className="px-3 py-3 font-medium text-[#6C7890]">{totem.bairro}</td>
                      <td className="px-3 py-3 font-bold text-[#0D152E]">{Number(totem.peso_atual_kg).toFixed(1).replace('.', ',')} / {Number(totem.capacidade_max_kg).toFixed(0)} kg</td>
                      <td className="px-3 py-3">
                        <div className="flex items-center gap-2">
                          <div className="h-1.5 w-20 overflow-hidden rounded-full bg-[#F1F5F9]">
                            <div className="h-full rounded-full" style={{ width: `${Math.min(100, info.percentual)}%`, backgroundColor: info.cor }} />
                          </div>
                          <span className="font-extrabold text-[#0D152E]">{info.percentual}%</span>
                        </div>
                      </td>
                      <td className="px-3 py-3"><StatusBadge totem={totem} /></td>
                      <td className="px-5 py-3 text-right">
                        <button
                          type="button"
                          disabled={Number(totem.peso_atual_kg) <= 0}
                          onClick={() => onColetar(totem)}
                          className="rounded-full border border-[#DCE7FE] px-3 py-1.5 text-[10px] font-extrabold text-[#2948D8] transition hover:bg-[#EAF1FF] disabled:border-[#EEF2F8] disabled:text-[#B6C0D0]"
                        >
                          Acionar Coleta
                        </button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </section>

        <section className="rounded-[24px] border border-[#EEF2F8] bg-white p-5 shadow-sm">
          <div className="flex items-center gap-2">
            <ShieldCheck size={18} className="text-[#10B981]" />
            <h2 className="text-[15px] font-extrabold tracking-tight">Auditoria tributária SEFAZ</h2>
          </div>
          <p className="mt-1 text-[10px] font-medium text-[#8B97AA]">Conferência dos créditos aplicados ao IPTU Sustentável</p>
          <div className="mt-4 grid grid-cols-2 gap-3">
            <div className="rounded-2xl bg-[#F7F9FD] p-3">
              <p className="text-[17px] font-extrabold tracking-tight">{inteiro.format(resumo.total_descartes)}</p>
              <p className="text-[9px] font-semibold text-[#8B97AA]">lançamentos auditados</p>
            </div>
            <div className="rounded-2xl bg-[#F7F9FD] p-3">
              <p className="text-[17px] font-extrabold tracking-tight">{resumo.kg_reciclados.toFixed(1).replace('.', ',')} kg</p>
              <p className="text-[9px] font-semibold text-[#8B97AA]">reciclados</p>
            </div>
          </div>
          <div className="no-scrollbar mt-4 max-h-[300px] space-y-2 overflow-y-auto">
            {estado.descartes.slice(0, 12).map((descarte) => (
              <div key={descarte.id} className="flex items-center gap-2 rounded-xl border border-[#F0F3F9] p-2.5">
                <FileCheck2 size={14} className="shrink-0 text-[#2948D8]" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[10px] font-extrabold text-[#0D152E]">{descarte.categoria_item}</span>
                  <span className="block text-[9px] font-medium text-[#8B97AA]">CPF {estado.usuario.cpf} • {dataCurta(descarte.criado_em)}</span>
                </span>
                <span className="text-right">
                  <span className="block text-[10px] font-extrabold text-[#0F766E]">{reais(descarte.valor_iptu_reais)}</span>
                  <span className="block text-[8px] font-semibold text-[#8B97AA]">{descarte.sincronizado_offline ? 'sync offline' : 'auditado'}</span>
                </span>
              </div>
            ))}
          </div>
          <div className="mt-4 flex items-center gap-2 rounded-xl bg-[#EAF1FF] p-3 text-[9px] font-semibold leading-relaxed text-[#2948D8]">
            <HandCoins size={14} className="shrink-0" /> 1 kg = 200 EcoCoins = R$ 10,00 de desconto (1 EcoCoin = R$ 0,05).
          </div>
        </section>
      </div>
    </div>
  )
}

export default function App() {
  const [estado, setEstado] = useState(carregarEstado)
  const [fila, setFila] = useState(carregarFila)
  const [sincronizado, setSincronizado] = useState('demo')
  const [view, setView] = useState('home')
  const [fluxo, setFluxo] = useState(null)
  const [institucional, setInstitucional] = useState(false)
  const [offlineSimulado, setOfflineSimulado] = useState(false)
  const [qrAberto, setQrAberto] = useState(false)
  const [toast, setToast] = useState('')
  const [desktop, setDesktop] = useState(() => typeof window !== 'undefined' && window.matchMedia('(min-width: 768px)').matches)
  const filaRef = useRef(fila)

  const resumo = useMemo(() => calcularResumo(estado), [estado])

  useEffect(() => {
    filaRef.current = fila
    try {
      localStorage.setItem(QUEUE_KEY, JSON.stringify(fila))
    } catch {
      /* armazenamento indisponível não interrompe a demonstração */
    }
  }, [fila])

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(estado))
    } catch {
      /* armazenamento indisponível não interrompe a demonstração */
    }
  }, [estado])

  useEffect(() => {
    if (!window.matchMedia) return undefined
    const consulta = window.matchMedia('(min-width: 768px)')
    const atualizar = (evento) => {
      setDesktop(evento.matches)
      if (!evento.matches) setInstitucional(false)
    }
    if (consulta.addEventListener) consulta.addEventListener('change', atualizar)
    else consulta.addListener(atualizar)
    return () => {
      if (consulta.removeEventListener) consulta.removeEventListener('change', atualizar)
      else consulta.removeListener(atualizar)
    }
  }, [])

  useEffect(() => {
    if (!toast) return undefined
    const timer = window.setTimeout(() => setToast(''), 3400)
    return () => window.clearTimeout(timer)
  }, [toast])

  const esvaziarFila = useCallback(async () => {
    const pendentes = filaRef.current
    if (!pendentes.length || !API_URL) return
    const restantes = []
    for (const acao of pendentes) {
      const resposta = await chamarApi(acao.caminho, { method: 'POST', body: JSON.stringify(acao.corpo) })
      if (!resposta.ok) restantes.push(acao)
    }
    filaRef.current = restantes
    setFila(restantes)
    setSincronizado(restantes.length ? 'offline' : 'online')
    if (!restantes.length && pendentes.length) setToast('Fila offline sincronizada com sucesso.')
  }, [])

  useEffect(() => {
    if (!API_URL) {
      setSincronizado('demo')
      return
    }
    let ativo = true
    chamarApi('/api/dashboard').then((resposta) => {
      if (!ativo || !resposta.ok) {
        if (ativo) setSincronizado('offline')
        return
      }
      const dados = resposta.dados
      setEstado((anterior) => ({
        ...anterior,
        usuario: dados.usuario || anterior.usuario,
        totens: Array.isArray(dados.totens) ? dados.totens : anterior.totens,
        descartes: Array.isArray(dados.descartes) ? dados.descartes : anterior.descartes,
        alertas: Array.isArray(dados.alertas) ? dados.alertas : anterior.alertas,
        resgates: Array.isArray(dados.resgates) ? dados.resgates : anterior.resgates,
      }))
      setSincronizado('online')
      esvaziarFila()
    })
    return () => {
      ativo = false
    }
  }, [esvaziarFila])

  const enfileirar = useCallback((acao) => {
    setFila((anterior) => {
      const proxima = [...anterior, acao]
      filaRef.current = proxima
      return proxima
    })
  }, [])

  const abrirFluxo = useCallback((totem) => {
    const escolhido = totem || estado.totens.find((item) => item.codigo === 'TOT-03') || estado.totens[0]
    setFluxo({ step: 1, totemId: escolhido?.codigo || escolhido?.id || 'TOT-03', categoriaIndex: null, resultado: null })
  }, [estado.totens])

  const concluirDescarte = useCallback(async () => {
    if (!fluxo) return
    const totem = estado.totens.find((item) => item.id === fluxo.totemId || item.codigo === fluxo.totemId) || estado.totens[0]
    const categoria = CATEGORIAS[fluxo.categoriaIndex] || CATEGORIAS[0]
    const peso = categoria.peso
    const coins = Math.round(peso * 200)
    const reaisCreditados = Number((peso * 10).toFixed(2))
    const pesoNovo = Number((Number(totem.peso_atual_kg) + peso).toFixed(2))
    const percentual = Math.round((pesoNovo / (Number(totem.capacidade_max_kg) || 50)) * 100)
    const temporario = `offline-${Date.now()}`
    const registro = {
      id: temporario,
      usuario_id: estado.usuario.id,
      totem_id: totem.id,
      totem_codigo: totem.codigo,
      categoria_item: categoria.nome,
      peso_kg: peso,
      ecocoins_gerados: coins,
      valor_iptu_reais: reaisCreditados,
      sensor_indutivo_ok: true,
      camera_circuitos_ok: true,
      sincronizado_offline: sincronizado !== 'online',
      criado_em: new Date().toISOString(),
    }
    const alertaNovo = percentual >= 80 ? {
      id: `alerta-${temporario}`,
      totem_id: totem.id,
      totem_codigo: totem.codigo,
      percentual_lotacao: percentual,
      peso_coletar_kg: pesoNovo,
      status: 'PENDENTE',
      criado_em: new Date().toISOString(),
    } : null

    setEstado((anterior) => ({
      ...anterior,
      usuario: { ...anterior.usuario, ecocoins: Number(anterior.usuario.ecocoins) + coins },
      totens: anterior.totens.map((item) => item.id === totem.id ? { ...item, peso_atual_kg: pesoNovo, percentual_lotacao: percentual } : item),
      descartes: [registro, ...anterior.descartes],
      alertas: alertaNovo && !anterior.alertas.some((alerta) => alerta.totem_id === totem.id && alerta.status === 'PENDENTE')
        ? [alertaNovo, ...anterior.alertas]
        : anterior.alertas.map((alerta) => alerta.totem_id === totem.id && alerta.status === 'PENDENTE'
          ? { ...alerta, percentual_lotacao: percentual, peso_coletar_kg: pesoNovo }
          : alerta),
    }))

    const corpo = {
      totem_id: totem.codigo || totem.id,
      categoria_item: categoria.nome,
      peso_kg: peso,
      sensor_indutivo_ok: true,
      camera_circuitos_ok: true,
      modo_offline_sync: sincronizado !== 'online',
    }
    let sincronizadoAgora = false
    if (sincronizado === 'online') {
      const resposta = await chamarApi('/api/descartar', { method: 'POST', body: JSON.stringify(corpo) })
      sincronizadoAgora = resposta.ok
      if (resposta.ok) {
        const dados = resposta.dados
        setEstado((anterior) => ({
          ...anterior,
          usuario: dados.usuario || anterior.usuario,
          totens: anterior.totens.map((item) => item.id === totem.id ? { ...item, ...(dados.totem || {}) } : item),
          descartes: anterior.descartes.map((item) => item.id === temporario ? (dados.descarte || item) : item),
          alertas: dados.alerta_gerado
            ? (anterior.alertas.some((alerta) => alerta.totem_id === totem.id && alerta.status === 'PENDENTE')
              ? anterior.alertas.map((alerta) => alerta.totem_id === totem.id && alerta.status === 'PENDENTE' ? dados.alerta_gerado : alerta)
              : [dados.alerta_gerado, ...anterior.alertas])
            : anterior.alertas,
        }))
      } else {
        setSincronizado('offline')
        enfileirar({ caminho: '/api/descartar', corpo })
      }
    } else {
      enfileirar({ caminho: '/api/descartar', corpo })
    }

    setFluxo((atual) => atual ? {
      ...atual,
      step: 4,
      resultado: {
        coins,
        reais: reaisCreditados,
        saldo: Number(estado.usuario.ecocoins) + coins,
        percentual,
        sincronizado: sincronizadoAgora,
      },
    } : atual)
  }, [fluxo, estado, sincronizado, enfileirar])

  const resgatar = useCallback(async (recompensa) => {
    if (resumo.ecocoins < recompensa.custo) return
    const codigo = `RESG-${Date.now().toString(36).toUpperCase()}`
    setEstado((anterior) => ({
      ...anterior,
      usuario: { ...anterior.usuario, ecocoins: Number(anterior.usuario.ecocoins) - recompensa.custo },
      resgates: [{ id: codigo, item: recompensa.nome, custo_ecocoins: recompensa.custo, codigo, criado_em: new Date().toISOString() }, ...anterior.resgates],
    }))
    const corpo = { item: recompensa.nome, custo_ecocoins: recompensa.custo }
    if (sincronizado === 'online') {
      const resposta = await chamarApi('/api/resgatar', { method: 'POST', body: JSON.stringify(corpo) })
      if (resposta.ok) {
        setEstado((anterior) => ({
          ...anterior,
          usuario: resposta.dados.usuario || anterior.usuario,
          resgates: anterior.resgates.map((item) => item.id === codigo ? (resposta.dados.resgate || item) : item),
        }))
      } else {
        enfileirar({ caminho: '/api/resgatar', corpo })
      }
    } else {
      enfileirar({ caminho: '/api/resgatar', corpo })
    }
    setToast(`${recompensa.nome} resgatado com ${recompensa.custo} EcoCoins!`)
  }, [resumo.ecocoins, sincronizado, enfileirar])

  const coletar = useCallback(async (totem) => {
    const codigo = `LGR-${Date.now().toString(36).toUpperCase()}`
    const pesoColetado = Number(totem.peso_atual_kg)
    setEstado((anterior) => ({
      ...anterior,
      totens: anterior.totens.map((item) => item.id === totem.id ? { ...item, peso_atual_kg: 0, percentual_lotacao: 0 } : item),
      alertas: anterior.alertas.map((alerta) => alerta.totem_id === totem.id && alerta.status === 'PENDENTE'
        ? { ...alerta, status: 'CONCLUIDO', comprovante_codigo: codigo, concluido_em: new Date().toISOString() }
        : alerta),
    }))
    if (sincronizado === 'online') {
      const resposta = await chamarApi(`/api/cooperativa/coletar/${encodeURIComponent(totem.codigo || totem.id)}`, { method: 'POST' })
      if (!resposta.ok) enfileirar({ caminho: `/api/cooperativa/coletar/${encodeURIComponent(totem.codigo || totem.id)}`, corpo: {} })
    }
    setToast(`Coleta de ${totem.codigo} concluída • ${pesoColetado.toFixed(1).replace('.', ',')} kg • comprovante ${codigo}`)
  }, [sincronizado, enfileirar])

  const alternarSimulacao = useCallback(() => {
    if (offlineSimulado) {
      setOfflineSimulado(false)
      setEstado((anterior) => ({
        ...anterior,
        totens: anterior.totens.map((item) => item.codigo === 'TOT-08' ? { ...item, online: true } : item),
      }))
      setSincronizado(API_URL ? 'online' : 'demo')
      esvaziarFila()
      setToast('Totem Parque das Águas sincronizado. Fila processada.')
    } else {
      setOfflineSimulado(true)
      setEstado((anterior) => ({
        ...anterior,
        totens: anterior.totens.map((item) => item.codigo === 'TOT-08' ? { ...item, online: false } : item),
      }))
      setToast('Totem Parque das Águas simulado offline. Use Sincronizar para restabelecer.')
    }
  }, [offlineSimulado, esvaziarFila])

  const resetarDemo = useCallback(async () => {
    filaRef.current = []
    setFila([])
    try {
      localStorage.removeItem(QUEUE_KEY)
      localStorage.removeItem(STORAGE_KEY)
    } catch {
      /* armazenamento indisponível não interrompe o reset */
    }
    const inicial = estadoInicial()
    setFluxo(null)
    setView('home')
    setQrAberto(false)
    if (!API_URL) {
      setEstado(inicial)
      setSincronizado('demo')
      setToast('Demo resetada para o estado inicial dos slides.')
      return
    }
    const resposta = await chamarApi('/api/reset', { method: 'POST' })
    if (resposta.ok && resposta.dados?.dashboard) {
      const dados = resposta.dados.dashboard
      setEstado({
        ...inicial,
        usuario: dados.usuario || inicial.usuario,
        totens: Array.isArray(dados.totens) ? dados.totens : inicial.totens,
        descartes: Array.isArray(dados.descartes) ? dados.descartes : inicial.descartes,
        alertas: Array.isArray(dados.alertas) ? dados.alertas : inicial.alertas,
        resgates: Array.isArray(dados.resgates) ? dados.resgates : [],
      })
      setSincronizado('online')
      setToast('Demo resetada no app e no Supabase.')
    } else {
      setEstado(inicial)
      setSincronizado('offline')
      setToast('Demo resetada localmente; API indisponível.')
    }
  }, [])

  const fecharFluxo = useCallback(() => {
    setFluxo(null)
    setView('home')
  }, [])

  const irPara = useCallback((destino) => {
    setFluxo(null)
    setView(destino)
  }, [])

  return (
    <div className={desktop ? 'min-h-screen w-full bg-[#F3F6FB]' : 'h-[100dvh] w-screen overflow-hidden bg-white'}>
      {desktop ? (
        <header className="sticky top-0 z-50 flex items-center justify-between border-b border-[#E4EAF4] bg-white px-6 py-3">
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#0D152E] text-white"><Leaf size={18} /></span>
            <div>
              <p className="text-[13px] font-extrabold leading-tight tracking-tight">EcoCuiabá</p>
              <p className="text-[9px] font-semibold text-[#8B97AA]">LC nº 515/2022 • IPTU Sustentável</p>
            </div>
          </div>
          <div className="flex items-center gap-2 rounded-full bg-[#F3F6FB] p-1">
            <button
              type="button"
              onClick={() => setInstitucional(false)}
              className={`rounded-full px-4 py-2 text-[11px] font-extrabold transition ${!institucional ? 'bg-white text-[#0D152E] shadow-sm' : 'text-[#7A869C]'}`}
            >
              App Cidadão (Mobile)
            </button>
            <button
              type="button"
              onClick={() => setInstitucional(true)}
              className={`rounded-full px-4 py-2 text-[11px] font-extrabold transition ${institucional ? 'bg-[#0D152E] text-white shadow-sm' : 'text-[#7A869C]'}`}
            >
              Prefeitura, Cooperativa & IoT (Desktop)
            </button>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={alternarSimulacao}
              className={`flex items-center gap-2 rounded-full px-4 py-2.5 text-[11px] font-extrabold transition ${offlineSimulado ? 'bg-[#E59838] text-white' : 'border border-[#DCE7FE] bg-white text-[#2948D8] hover:bg-[#EAF1FF]'}`}
            >
              {offlineSimulado ? <RefreshCw size={14} /> : <WifiOff size={14} />}
              {offlineSimulado ? 'Sincronizar' : 'Simular Totem Offline / Sincronizar'}
            </button>
            <button
              type="button"
              onClick={resetarDemo}
              className="flex items-center gap-1.5 rounded-full border border-[#E4EAF4] bg-white px-3 py-2.5 text-[10px] font-extrabold text-[#6C7890] transition hover:border-[#2948D8] hover:text-[#2948D8]"
            >
              <RotateCcw size={13} /> Resetar Demo
            </button>
            <button
              type="button"
              onClick={() => setQrAberto(true)}
              className="flex items-center gap-1.5 rounded-full border border-[#E4EAF4] bg-white px-3 py-2.5 text-[10px] font-extrabold text-[#6C7890] transition hover:border-[#2948D8] hover:text-[#2948D8]"
            >
              <QrCodeIcon size={13} /> QR Code
            </button>
          </div>
        </header>
      ) : null}

      {desktop && institucional ? (
        <InstitucionalView estado={estado} resumo={resumo} sincronizado={sincronizado} onColetar={coletar} onVoltar={() => setInstitucional(false)} />
      ) : (
        <div className={desktop ? 'flex min-h-[calc(100vh-65px)] items-center justify-center px-6 py-8' : 'h-full'}>
          <div
            className={
              desktop
                ? 'relative flex h-[812px] w-[400px] shrink-0 flex-col overflow-hidden rounded-[44px] border-[10px] border-[#0D152E] bg-white shadow-2xl'
                : 'relative flex h-full w-full flex-col overflow-hidden bg-white'
            }
          >
            {desktop ? <StatusBar /> : null}
            <main className="no-scrollbar relative flex-1 overflow-y-auto pb-24">
              {view === 'home' ? (
                <HomeView estado={estado} resumo={resumo} sincronizado={sincronizado} onMapa={() => setView('mapa')} onCarteira={() => setView('carteira')} onDescarte={abrirFluxo} />
              ) : null}
              {view === 'mapa' ? <MapaView estado={estado} onSelecionar={abrirFluxo} onVoltar={() => setView('home')} /> : null}
              {view === 'carteira' ? <CarteiraView estado={estado} resumo={resumo} sincronizado={sincronizado} onResgatar={resgatar} onVoltar={() => setView('home')} /> : null}
              {view === 'perfil' ? <PerfilView estado={estado} resumo={resumo} onVoltar={() => setView('home')} /> : null}
            </main>

            <Dock view={view} setView={setView} onDescartar={abrirFluxo} />

            {fluxo ? (
              <FluxoDescarte
                fluxo={fluxo}
                setFluxo={setFluxo}
                totens={estado.totens}
                resultado={fluxo.resultado}
                onConcluir={concluirDescarte}
                onFechar={fecharFluxo}
                onIrPara={irPara}
              />
            ) : null}

            {toast ? (
              <div className="eco-rise pointer-events-none absolute bottom-[92px] left-4 right-4 z-50 rounded-2xl bg-[#0D152E] px-4 py-3 text-center text-[10px] font-bold text-white shadow-xl">
                {toast}
              </div>
            ) : null}
          </div>
        </div>
      )}

      {qrAberto ? (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-[#0D152E]/60 px-6 backdrop-blur-sm"
          onClick={() => setQrAberto(false)}
        >
          <div
            className="w-full max-w-sm rounded-[28px] bg-white p-6 shadow-2xl"
            onClick={(evento) => evento.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-[18px] font-extrabold tracking-tight text-[#0D152E]">QR Code</h2>
                <p className="text-[10px] font-semibold text-[#8B97AA]">Acesso rápido ao aplicativo</p>
              </div>
              <button
                type="button"
                onClick={() => setQrAberto(false)}
                className="flex h-9 w-9 items-center justify-center rounded-full bg-[#F4F7FC] text-[#0D152E]"
                aria-label="Fechar QR Code"
              >
                <X size={16} />
              </button>
            </div>
            <div className="mt-5 flex flex-col items-center">
              <div className="rounded-2xl border border-[#DCE7FE] bg-white p-4 shadow-sm">
                <img
                  src={`https://api.qrserver.com/v1/create-qr-code/?size=240x240&data=${encodeURIComponent(window.location.origin)}`}
                  alt="QR Code da URL do EcoCuiabá"
                  className="h-[240px] w-[240px]"
                />
              </div>
              <p className="mt-5 text-center text-[12px] font-extrabold text-[#0D152E]">
                Aponte a câmera para testar o EcoCuiabá no seu celular
              </p>
              <p className="mt-1 break-all text-center text-[10px] font-medium text-[#8B97AA]">{window.location.origin}</p>
              <button
                type="button"
                onClick={() => setQrAberto(false)}
                className="mt-5 w-full rounded-full bg-[#2948D8] px-4 py-3 text-[12px] font-extrabold text-white transition hover:bg-[#1E3BB8]"
              >
                Fechar
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  )
}
