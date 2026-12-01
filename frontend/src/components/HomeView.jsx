import { ArrowRight, Bell, Coins, Leaf, MapPin, Pencil, Plus, Recycle, ShieldCheck, Wallet } from 'lucide-react'
import { CORES, inteiro, km, reais } from '../lib.js'
import { AnelProgresso, CoinIcon, MiniEstatistica, StatusBadge, Tanque } from './base.jsx'

export default function HomeView({ sessao, estado, resumo, conectado, onDescarte, onMapa, onCarteira, onLogin, onEditarMeta, onPerfil }) {
  const totens = estado.totens || []
  const maisPerto = [...totens].sort((a, b) => (Number(a.distancia_km) || 99) - (Number(b.distancia_km) || 99))[0]
  const proximos = [...totens]
    .sort((a, b) => (Number(a.distancia_km) || 99) - (Number(b.distancia_km) || 99))
    .slice(0, 4)
  const nome = sessao?.nome || 'visitante'
  const logado = Boolean(sessao)
  const inicialPerfil = (sessao?.nome?.trim()?.[0] || 'V').toUpperCase()

  return (
    <div className="animate-eco-rise">
      <div className="grid grid-cols-1 items-stretch gap-0 lg:grid-cols-12 lg:gap-6">
        <div className="flex flex-col lg:col-span-7 lg:justify-between lg:space-y-4 lg:pb-5">
          <div className="mb-4 flex items-start justify-between gap-3 lg:mb-0">
            <div>
              <p className="text-[10px] font-extrabold uppercase tracking-wider text-[#2948D8]">EcoCuiabá • IPTU sustentável</p>
              <h1 className="mt-1 text-[25px] font-extrabold leading-tight tracking-tight text-[#0D152E]">
                Olá, {nome.split(' ')[0]} <span className="text-[#2948D8]">👋</span>
              </h1>
              <p className="mt-1 text-[11px] leading-relaxed text-[#0D152E]/55">
                Descarte eletrônico com rastreabilidade e desconto real no IPTU.
              </p>
            </div>
            <button
              type="button"
              onClick={logado ? onPerfil : onLogin}
              aria-label={logado ? 'Abrir perfil' : 'Entrar'}
              className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#0D152E] text-[13px] font-extrabold text-white md:hidden"
            >
              {inicialPerfil}
              <span className="absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-white" style={{ background: conectado === 'online' ? CORES.verde : CORES.laranja }} />
            </button>
          </div>

          {!logado ? (
            <div className="mb-4 rounded-[24px] border border-[#2948D8]/25 bg-[#EAF1FF] p-4 lg:mb-0">
              <div className="flex items-center gap-2">
                <ShieldCheck size={17} className="text-[#2948D8]" />
                <p className="text-[12px] font-extrabold text-[#0D152E]">Acesse com seu CPF</p>
              </div>
              <p className="mt-1 text-[10px] leading-relaxed text-[#0D152E]/60">
                Seu saldo, seu histórico e seu comprovante ficam vinculados ao seu CPF no banco.
              </p>
              <div className="mt-3 flex gap-2">
                <button
                  type="button"
                  onClick={onLogin}
                  className="flex-1 rounded-xl bg-[#2948D8] px-3 py-2.5 text-[10px] font-extrabold text-white"
                >
                  Entrar ou cadastrar
                </button>
                <button
                  type="button"
                  onClick={() => onLogin?.('maria')}
                  className="flex-1 rounded-xl border border-[#2948D8]/30 bg-white px-2 py-2.5 text-[9px] font-extrabold text-[#2948D8]"
                >
                  Entrar como Maria (Conta Exemplo)
                </button>
              </div>
            </div>
          ) : null}

          <section className="relative overflow-hidden rounded-[28px] bg-[#0D152E] p-5 text-white shadow-xl lg:p-4">
            <div className="pointer-events-none absolute -right-10 -top-10 h-40 w-40 rounded-full bg-[#2948D8]/30 blur-2xl" />
            <div className="relative flex items-center justify-between gap-3">
              <div>
                <p className="text-[9px] font-extrabold uppercase tracking-wider text-white/50">Seu saldo EcoCuiabá</p>
                <div className="mt-1 flex items-center gap-1.5">
                  <CoinIcon size={20} />
                  <span className="text-[31px] font-extrabold leading-none tracking-tight">
                    {inteiro.format(resumo.ecocoins)}
                  </span>
                  <span className="mt-1 text-[10px] font-bold text-white/55">EcoCoins</span>
                </div>
                <p className="mt-2 text-[11px] font-bold text-[#8FB6FF]">
                  {reais(resumo.desconto_iptu_reais)} de desconto no IPTU
                </p>
              </div>
              <AnelProgresso valor={resumo.progresso_percentual} meta={resumo.meta_iptu_reais} />
            </div>

            <div className="relative mt-5 grid grid-cols-2 gap-2 lg:mt-4">
              <div className="rounded-2xl bg-white/8 p-3">
                <p className="text-[9px] font-bold text-white/50">Falta p/ meta</p>
                <p className="mt-1 text-[15px] font-extrabold text-white">{reais(resumo.falta_meta_reais)}</p>
              </div>
              <button
                type="button"
                onClick={onEditarMeta}
                className="rounded-2xl bg-white/8 p-3 text-left transition hover:bg-white/12"
              >
                <p className="flex items-center gap-1 text-[9px] font-bold text-white/50">
                  Meta anual <Pencil size={10} />
                </p>
                <p className="mt-1 text-[15px] font-extrabold text-white">{reais(resumo.meta_iptu_reais)}</p>
              </button>
            </div>
          </section>

          <div className="mt-4 grid grid-cols-2 gap-3 lg:mt-0">
            <button
              type="button"
              onClick={onDescarte}
              className="flex flex-col items-start rounded-[22px] border border-[#DCE7FE] bg-white p-4 text-left transition hover:border-[#2948D8]/40"
            >
              <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#2948D8] text-white"><Plus size={19} /></span>
              <span className="mt-3 text-[12px] font-extrabold text-[#0D152E]">Descartar agora</span>
              <span className="mt-0.5 text-[9px] text-[#0D152E]/50">Registre eletrônicos e ganhe créditos</span>
            </button>
            <button
              type="button"
              onClick={onCarteira}
              className="flex flex-col items-start rounded-[22px] border border-[#DCE7FE] bg-white p-4 text-left transition hover:border-[#2948D8]/40"
            >
              <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#EAF1FF] text-[#2948D8]"><Wallet size={19} /></span>
              <span className="mt-3 text-[12px] font-extrabold text-[#0D152E]">Minha carteira</span>
              <span className="mt-0.5 text-[9px] text-[#0D152E]/50">Vouchers e histórico auditado</span>
            </button>
          </div>

          {maisPerto ? (
            <button
              type="button"
              onClick={() => onDescarte(maisPerto)}
              className="mt-4 flex w-full items-center gap-3 rounded-[24px] border border-[#DCE7FE] bg-[#FAFCFF] p-3 text-left md:hidden"
            >
              <Tanque totem={maisPerto} compacto />
              <div className="min-w-0 flex-1">
                <p className="flex items-center gap-1 text-[9px] font-extrabold uppercase tracking-wide text-[#2948D8]">
                  <MapPin size={10} /> Mais perto de você • {km(maisPerto.distancia_km)}
                </p>
                <p className="mt-1 truncate text-[12px] font-extrabold text-[#0D152E]">{maisPerto.nome}</p>
                <p className="mt-0.5 truncate text-[10px] text-[#0D152E]/55">{maisPerto.bairro}</p>
                <div className="mt-1.5"><StatusBadge totem={maisPerto} compacto /></div>
              </div>
              <ArrowRight size={16} className="shrink-0 text-[#0D152E]/30" />
            </button>
          ) : null}

          <button
            type="button"
            onClick={onMapa}
            className="mt-3 flex w-full items-center justify-between rounded-2xl border border-[#DCE7FE] bg-white px-4 py-3 md:hidden"
          >
            <span className="flex items-center gap-2 text-[11px] font-extrabold text-[#0D152E]">
              <Recycle size={15} className="text-[#2948D8]" /> Ver todos os {totens.length} ecopontos no mapa
            </span>
            <ArrowRight size={14} className="text-[#2948D8]" />
          </button>

          <div className="mt-5 lg:mt-0">
            <p className="mb-2 text-[10px] font-extrabold uppercase tracking-wider text-[#0D152E]/45">Impacto registrado</p>
            <div className="grid grid-cols-3 gap-2">
              <MiniEstatistica Icon={Recycle} valor={resumo.kg_reciclados.toFixed(1).replace('.', ',')} label="kg reciclados" />
              <MiniEstatistica Icon={Leaf} valor={resumo.co2_evitado_kg.toFixed(0)} label="kg CO₂ evitados" cor={CORES.verde} />
              <MiniEstatistica Icon={Coins} valor={resumo.total_descartes} label="descartes" cor={CORES.ouro} />
            </div>
          </div>

          <div className="mt-4 flex items-center justify-between rounded-2xl bg-[#EAF1FF] px-3 py-2.5 lg:mt-0">
            <span className="flex items-center gap-1.5 text-[9px] font-bold text-[#0D152E]/55">
              <Bell size={12} className="text-[#2948D8]" />
              {conectado === 'online' ? 'Dados sincronizados com o banco' : conectado === 'offline' ? 'Rede indisponível — ações na fila' : 'Armazenamento local ativo'}
            </span>
            <span className="text-[9px] font-extrabold text-[#2948D8]">{resumo.totens_online}/{resumo.totens_total} online</span>
          </div>
        </div>

        <aside className="hidden lg:col-span-5 lg:flex lg:flex-col">
          <section className="rounded-[26px] border border-[#DCE7FE] bg-white p-5 shadow-sm lg:flex lg:h-full lg:flex-col">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[10px] font-extrabold uppercase tracking-wider text-[#2948D8]">Rede de coleta</p>
                <h2 className="mt-1 text-[17px] font-extrabold tracking-tight text-[#0D152E]">Totens Próximos em Cuiabá</h2>
              </div>
              <button
                type="button"
                onClick={onMapa}
                className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full bg-[#EAF1FF] px-3 py-1.5 text-[10px] font-extrabold text-[#2948D8] transition hover:bg-[#DCE7FE]"
              >
                Ver mapa completo <ArrowRight size={12} />
              </button>
            </div>

            <div className="mt-4 space-y-3 lg:mt-4 lg:flex lg:flex-1 lg:flex-col lg:justify-between lg:gap-3 lg:space-y-0">
              {proximos.map((totem) => {
                const disponivel = Math.max(0, Number(totem.capacidade_max_kg || 50) - Number(totem.peso_atual_kg || 0))
                return (
                  <div key={totem.codigo || totem.id} className="flex items-center gap-3 rounded-2xl border border-[#DCE7FE] bg-[#FAFCFF] p-3">
                    <Tanque totem={totem} compacto />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[12px] font-extrabold text-[#0D152E]">{totem.nome}</p>
                      <p className="mt-0.5 flex items-center gap-1 truncate text-[10px] text-[#0D152E]/55">
                        <MapPin size={10} className="shrink-0 text-[#2948D8]" /> {totem.bairro} • {km(totem.distancia_km)}
                      </p>
                      <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1">
                        <StatusBadge totem={totem} compacto />
                        <span className="text-[9px] font-bold text-[#0D152E]/50">Livre: {disponivel.toFixed(1).replace('.', ',')} kg</span>
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={totem.online === false}
                      onClick={() => onDescarte(totem)}
                      className="shrink-0 rounded-xl bg-[#2948D8] px-3 py-2 text-[9px] font-extrabold text-white transition hover:bg-[#1E3BB8] disabled:cursor-not-allowed disabled:opacity-35"
                    >
                      Descartar aqui
                    </button>
                  </div>
                )
              })}
            </div>

            <div className="mt-4 flex items-center justify-between rounded-2xl bg-[#EAF1FF] px-3 py-2.5">
              <span className="flex items-center gap-1.5 text-[9px] font-bold text-[#0D152E]/55">
                <Recycle size={12} className="text-[#2948D8]" /> {totens.length} ecopontos em Cuiabá
              </span>
              <span className="text-[9px] font-extrabold text-[#2948D8]">{resumo.totens_online}/{resumo.totens_total} online</span>
            </div>
          </section>
        </aside>
      </div>
    </div>
  )
}
