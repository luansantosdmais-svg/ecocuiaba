import { useState } from 'react'
import { QRCodeSVG } from 'qrcode.react'
import { Check, ChevronRight, Home, Leaf, LockKeyhole, Map as MapIcon, Plus, UserRound, Wallet, X } from 'lucide-react'
import { CORES, porcentagem, statusDoTotem } from '../lib.js'

export function CoinIcon({ size = 16 }) {
  return (
    <span
      className="inline-flex shrink-0 items-center justify-center rounded-full"
      style={{ width: size, height: size, background: CORES.ouro, border: `1.5px solid ${CORES.ouroBorda}` }}
    >
      <span className="font-extrabold leading-none text-[#6B4A00]" style={{ fontSize: size * 0.5 }}>R$</span>
    </span>
  )
}

export function AnelProgresso({ valor = 0, meta = 100, tamanho = 92 }) {
  const pct = Math.max(0, Math.min(100, Number(valor) || 0))
  const raio = 38
  const circunferencia = 2 * Math.PI * raio
  return (
    <div className="relative shrink-0" style={{ width: tamanho, height: tamanho }}>
      <svg viewBox="0 0 100 100" className="h-full w-full -rotate-90">
        <circle cx="50" cy="50" r={raio} fill="none" stroke="rgba(255,255,255,.16)" strokeWidth="9" />
        <circle
          cx="50" cy="50" r={raio} fill="none" stroke={CORES.ouro} strokeWidth="9" strokeLinecap="round"
          strokeDasharray={circunferencia}
          strokeDashoffset={circunferencia * (1 - pct / 100)}
          style={{ transition: 'stroke-dashoffset .5s ease' }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-[19px] font-extrabold leading-none text-white">{pct}%</span>
        <span className="mt-1 text-[8px] font-bold uppercase tracking-wider text-white/60">da meta</span>
      </div>
    </div>
  )
}

export function Tanque({ totem, compacto = false }) {
  const pct = porcentagem(totem)
  const status = statusDoTotem(totem)
  const altura = compacto ? 52 : 68
  const largura = compacto ? 44 : 56
  return (
    <div className="flex flex-col items-center gap-1.5">
      <div
        className="relative overflow-hidden rounded-[15px] border-[2px] border-[#0D152E]/85 bg-[#EAF1FF] shadow-inner"
        style={{ width: largura, height: altura }}
      >
        <div
          className="eco-fill absolute inset-x-0 bottom-0 transition-[height] duration-500"
          style={{ height: `${Math.max(4, pct)}%`, background: `linear-gradient(180deg, ${status.cor}, ${status.cor}BB)` }}
        />
        <div className="absolute inset-0 flex items-center justify-center">
          <span className={`font-extrabold text-[#0D152E] ${compacto ? 'text-[12px]' : 'text-[15px]'}`}>{pct}%</span>
        </div>
        <div className="absolute left-1/2 top-0 h-[7px] w-[18px] -translate-x-1/2 rounded-b-md bg-[#0D152E]/80" />
      </div>
      <span className="text-[9px] font-extrabold uppercase tracking-wide text-[#0D152E]/55">{totem?.codigo}</span>
    </div>
  )
}

export function StatusBadge({ totem, compacto = false }) {
  const status = statusDoTotem(totem)
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-bold ${compacto ? 'text-[9px]' : 'text-[10px]'}`}
      style={{ borderColor: `${status.cor}55`, background: `${status.cor}14`, color: '#0D152E' }}
    >
      <span className="h-2 w-2 rounded-full" style={{ background: status.cor }} />
      {status.texto}
    </span>
  )
}

export function CabecalhoSimples({ titulo, subtitulo, acao }) {
  return (
    <div className="mb-5 flex items-start justify-between gap-3">
      <div>
        <h2 className="text-[22px] font-extrabold tracking-tight text-[#0D152E]">{titulo}</h2>
        {subtitulo ? <p className="mt-1 text-[12px] leading-relaxed text-[#0D152E]/55">{subtitulo}</p> : null}
      </div>
      {acao}
    </div>
  )
}

const PERFIS = [
  { id: 'cidadao', label: 'Cidadão', curto: 'Cidadão' },
  { id: 'cooperativa', label: 'Cooperativa', curto: 'Cooperativa' },
  { id: 'sefaz', label: 'Prefeitura & SEFAZ', curto: 'Prefeitura & SEFAZ' },
]

export function PerfilSwitcher({ perfil, onChange, sessaoPerfil = 'cidadao' }) {
  const [aberto, setAberto] = useState(false)
  const atual = PERFIS.find((item) => item.id === perfil) || PERFIS[0]
  const liberado = (item) => {
    if (item.id === 'cidadao') return true
    if (item.id === 'cooperativa') return sessaoPerfil === 'cooperativa'
    return sessaoPerfil === 'prefeitura'
  }
  return (
    <>
      <div className="hidden max-w-full shrink-0 items-center overflow-x-auto rounded-full border border-[#DCE7FE] bg-[#EAF1FF]/70 p-1 md:inline-flex">
        {PERFIS.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => onChange(item.id)}
            title={liberado(item) ? item.label : 'Requer credenciais institucionais'}
            className={`inline-flex shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1.5 text-[11px] font-extrabold transition lg:px-3.5 lg:text-sm ${perfil === item.id ? 'bg-[#2948D8] text-white shadow-sm' : 'text-[#0D152E]/60 hover:text-[#0D152E]'}`}
          >
            {liberado(item) ? null : <LockKeyhole className={`w-3.5 h-3.5 shrink-0 ${perfil === item.id ? 'text-white/70' : 'text-[#0D152E]/35'}`} />}
            {item.label}
          </button>
        ))}
      </div>
      <div className="relative md:hidden">
        <button
          type="button"
          onClick={() => setAberto((v) => !v)}
          className="flex max-w-full shrink-0 items-center gap-1 overflow-x-auto whitespace-nowrap rounded-full border border-[#DCE7FE] bg-white px-2.5 py-1.5 text-[10px] font-extrabold text-[#0D152E]"
        >
          {liberado(atual) ? null : <LockKeyhole className="w-3.5 h-3.5 shrink-0 text-[#0D152E]/40" />}
          {atual.curto} <ChevronRight className={`h-3.5 w-3.5 shrink-0 transition ${aberto ? 'rotate-90' : ''}`} />
        </button>
        {aberto ? (
          <div className="absolute right-0 top-9 z-50 w-52 overflow-hidden rounded-2xl border border-[#DCE7FE] bg-white p-1 shadow-xl">
            {PERFIS.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => { onChange(item.id); setAberto(false) }}
                className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-[11px] font-bold ${perfil === item.id ? 'bg-[#EAF1FF] text-[#2948D8]' : 'text-[#0D152E]/70'}`}
              >
                <span className="inline-flex min-w-0 items-center gap-1.5 whitespace-nowrap">
                  {liberado(item) ? null : <LockKeyhole className="w-3.5 h-3.5 shrink-0 text-[#0D152E]/35" />}
                  {item.label}
                </span>
                {perfil === item.id ? <Check size={13} /> : null}
              </button>
            ))}
          </div>
        ) : null}
      </div>
    </>
  )
}

export function Dock({ view, setView, onDescarte }) {
  const itens = [
    { id: 'home', label: 'Início', Icon: Home },
    { id: 'mapa', label: 'Mapa', Icon: MapIcon },
    { id: 'carteira', label: 'Carteira', Icon: Wallet },
    { id: 'perfil', label: 'Perfil', Icon: UserRound },
  ]
  return (
    <nav className="fixed bottom-3 left-1/2 z-30 flex w-[calc(100%-24px)] max-w-[440px] -translate-x-1/2 items-center justify-around rounded-[28px] border border-white/10 bg-[#0D152E] p-2 shadow-2xl md:hidden">
      {itens.slice(0, 2).map(({ id, label, Icon }) => (
        <DockItem key={id} id={id} label={label} Icon={Icon} ativo={view === id} onClick={() => setView(id)} />
      ))}
      <button
        type="button"
        onClick={onDescarte}
        aria-label="Descartar"
        className="-mt-7 flex h-14 w-14 items-center justify-center rounded-full border-4 border-[#0D152E] bg-[#4F7CF6] text-white shadow-lg transition active:scale-95"
      >
        <Plus size={24} strokeWidth={2.5} />
      </button>
      {itens.slice(2).map(({ id, label, Icon }) => (
        <DockItem key={id} id={id} label={label} Icon={Icon} ativo={view === id} onClick={() => setView(id)} />
      ))}
    </nav>
  )
}

function DockItem({ id, label, Icon, ativo, onClick }) {
  return (
    <button
      key={id}
      type="button"
      onClick={onClick}
      className={`flex min-w-[58px] flex-col items-center gap-0.5 rounded-2xl px-2 py-1.5 transition ${ativo ? 'bg-white/10 text-white' : 'text-white/50'}`}
    >
      <Icon size={18} strokeWidth={ativo ? 2.5 : 2} />
      <span className="text-[9px] font-bold">{label}</span>
    </button>
  )
}

export function Modal({ aberto, onFechar, children, largura = 'max-w-md' }) {
  if (!aberto) return null
  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center bg-[#0D152E]/55 p-0 backdrop-blur-sm sm:items-center sm:p-4">
      <div className={`no-scrollbar relative max-h-[92vh] w-full ${largura} overflow-y-auto rounded-t-[28px] bg-white p-5 shadow-2xl sm:rounded-[28px]`}>
        <button
          type="button"
          onClick={onFechar}
          aria-label="Fechar"
          className="absolute right-4 top-4 z-10 flex h-8 w-8 items-center justify-center rounded-full bg-[#EAF1FF] text-[#0D152E] transition hover:bg-[#DCE7FE]"
        >
          <X size={16} />
        </button>
        {children}
      </div>
    </div>
  )
}

export function EmptyState({ Icon = Leaf, titulo, texto, acao }) {
  return (
    <div className="flex flex-col items-center rounded-3xl border border-dashed border-[#DCE7FE] bg-[#FAFCFF] px-5 py-8 text-center">
      <span className="mb-3 flex h-11 w-11 items-center justify-center rounded-2xl bg-[#EAF1FF] text-[#2948D8]">
        <Icon size={20} />
      </span>
      <p className="text-[13px] font-extrabold text-[#0D152E]">{titulo}</p>
      <p className="mt-1 max-w-[260px] text-[11px] leading-relaxed text-[#0D152E]/55">{texto}</p>
      {acao}
    </div>
  )
}

export function MiniEstatistica({ Icon, valor, label, cor = CORES.royal }) {
  return (
    <div className="rounded-2xl border border-[#DCE7FE] bg-white p-3">
      <span className="mb-2 flex h-7 w-7 items-center justify-center rounded-lg" style={{ background: `${cor}14`, color: cor }}>
        <Icon size={14} />
      </span>
      <p className="text-[15px] font-extrabold leading-none text-[#0D152E]">{valor}</p>
      <p className="mt-1 text-[9px] font-bold uppercase tracking-wide text-[#0D152E]/50">{label}</p>
    </div>
  )
}

export function QrCodeBloco({ valor, tamanho = 168 }) {
  return (
    <div className="flex items-center justify-center rounded-2xl border border-[#DCE7FE] bg-white p-3">
      <QRCodeSVG value={valor || 'ECOCUIABA'} size={tamanho} level="M" bgColor="#FFFFFF" fgColor={CORES.navy} />
    </div>
  )
}

export function BotaoPrimario({ children, className = '', ...props }) {
  return (
    <button
      type="button"
      {...props}
      className={`flex w-full items-center justify-center gap-2 rounded-2xl bg-[#2948D8] px-4 py-3 text-[12px] font-extrabold text-white shadow-lg shadow-[#2948D8]/20 transition hover:bg-[#1E3BB8] disabled:cursor-not-allowed disabled:opacity-40 ${className}`}
    >
      {children}
    </button>
  )
}

export function SeloVerificado({ texto = 'Validado' }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-[#10B981]/12 px-2 py-1 text-[9px] font-extrabold text-[#087F5B]">
      <Check size={11} strokeWidth={3} /> {texto}
    </span>
  )
}

export function LinhaResumo({ Icon, titulo, valor, destaque }) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-2xl border border-[#DCE7FE] bg-[#FAFCFF] px-3 py-2.5">
      <span className="flex items-center gap-2 text-[11px] font-bold text-[#0D152E]/60">
        <Icon size={14} className="text-[#2948D8]" /> {titulo}
      </span>
      <span className={`text-[12px] font-extrabold ${destaque ? 'text-[#2948D8]' : 'text-[#0D152E]'}`}>{valor}</span>
    </div>
  )
}

