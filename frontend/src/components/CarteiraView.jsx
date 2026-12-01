import { useMemo } from 'react'
import { QRCodeSVG } from 'qrcode.react'
import { ArrowRight, Bus, CheckCircle2, Coins, FileCheck2, Ticket, TreePine, Wallet } from 'lucide-react'
import { CATEGORIAS, RECOMPENSAS, CORES, dataCurta, inteiro, reais } from '../lib.js'
import { CabecalhoSimples, CoinIcon, EmptyState } from './base.jsx'

function IconeRecompensa({ nome }) {
  if (nome.includes('Árvore')) return <TreePine size={19} />
  if (nome.includes('Cultural')) return <Ticket size={19} />
  return <Bus size={19} />
}

export default function CarteiraView({ sessao, estado, onResgatar, onVerComprovante, onVerVoucher, onLogin }) {
  const usuarioId = sessao?.id
  const descartes = useMemo(
    () => [...(estado.descartes || [])].sort((a, b) => new Date(b.criado_em || 0) - new Date(a.criado_em || 0)),
    [estado.descartes],
  )
  const vouchers = useMemo(
    () => (estado.resgates || []).filter((r) => !usuarioId || r.usuario_id === usuarioId || r.usuario_id === sessao?.cpf),
    [estado.resgates, usuarioId, sessao?.cpf],
  )
  const saldo = Number(sessao?.ecocoins || 0)

  return (
    <div className="animate-eco-rise">
      <CabecalhoSimples titulo="Carteira" subtitulo="Créditos, vouchers e histórico com lastro tributário." />

      <div className="grid grid-cols-1 items-start gap-0 md:grid-cols-12 md:gap-6">
        <div className="md:col-span-7">
      <section className="rounded-[26px] bg-[#0D152E] p-5 text-white">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-[9px] font-extrabold uppercase tracking-wider text-white/50">Saldo disponível</p>
            <div className="mt-1 flex items-center gap-2">
              <CoinIcon size={19} />
              <span className="text-[29px] font-extrabold leading-none">{inteiro.format(saldo)}</span>
              <span className="text-[10px] font-bold text-white/50">EcoCoins</span>
            </div>
            <p className="mt-2 text-[11px] font-bold text-[#8FB6FF]">Equivale a {reais(saldo * 0.05)} no IPTU</p>
          </div>
          <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/10"><Wallet size={22} /></span>
        </div>
      </section>

      {!sessao ? (
        <button
          type="button"
          onClick={() => onLogin?.()}
          className="mt-3 w-full rounded-2xl border border-[#2948D8]/25 bg-[#EAF1FF] px-4 py-3 text-[10px] font-extrabold text-[#2948D8]"
        >
          Entre com seu CPF para ver seus vouchers e histórico
        </button>
      ) : null}

      <div className="mt-5">
        <p className="mb-2 text-[10px] font-extrabold uppercase tracking-wider text-[#0D152E]/45">Trocar EcoCoins</p>
        <div className="space-y-2.5">
          {RECOMPENSAS.map((recompensa) => {
            const podeTrocar = saldo >= recompensa.custo && Boolean(sessao)
            return (
              <div key={recompensa.nome} className="flex items-center gap-3 rounded-2xl border border-[#DCE7FE] bg-white p-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#EAF1FF] text-[#2948D8]">
                  <IconeRecompensa nome={recompensa.nome} />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[11px] font-extrabold text-[#0D152E]">{recompensa.nome}</p>
                  <p className="truncate text-[9px] text-[#0D152E]/50">{recompensa.descricao}</p>
                  <p className="mt-1 flex items-center gap-1 text-[10px] font-extrabold text-[#2948D8]">
                    <CoinIcon size={12} /> {inteiro.format(recompensa.custo)}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={!podeTrocar}
                  onClick={() => onResgatar(recompensa)}
                  className="shrink-0 rounded-xl bg-[#2948D8] px-3 py-2 text-[9px] font-extrabold text-white disabled:cursor-not-allowed disabled:opacity-35"
                >
                  Trocar
                </button>
              </div>
            )
          })}
        </div>
      </div>
        </div>

        <div className="md:col-span-5">
      <div className="mt-5 md:mt-0">
        <div className="mb-2 flex items-center justify-between">
          <p className="text-[10px] font-extrabold uppercase tracking-wider text-[#0D152E]/45">Meus Vouchers Ativos</p>
          <span className="rounded-full bg-[#10B981]/12 px-2 py-0.5 text-[9px] font-extrabold text-[#087F5B]">{vouchers.length}</span>
        </div>
        {vouchers.length ? (
          <div className="space-y-2.5">
            {vouchers.map((voucher) => {
              const codigo = voucher.codigo_voucher || voucher.codigo || voucher.id
              return (
                <button
                  key={voucher.id || codigo}
                  type="button"
                  onClick={() => onVerVoucher?.(voucher)}
                  className="flex w-full items-center gap-3 rounded-2xl border border-[#DCE7FE] bg-[#FAFCFF] p-3 text-left"
                >
                  <span className="shrink-0 rounded-xl border border-[#DCE7FE] bg-white p-1.5">
                    <QRCodeSVG value={codigo} size={48} level="M" fgColor={CORES.navy} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[11px] font-extrabold text-[#0D152E]">{voucher.item}</span>
                    <span className="mt-0.5 block truncate text-[9px] font-bold text-[#2948D8]">{codigo}</span>
                    <span className="mt-1 flex items-center gap-1 text-[9px] font-bold text-[#087F5B]">
                      <CheckCircle2 size={11} /> {voucher.status === 'VALIDO' ? 'Válido para retirada' : voucher.status}
                    </span>
                  </span>
                  <ArrowRight size={14} className="shrink-0 text-[#0D152E]/30" />
                </button>
              )
            })}
          </div>
        ) : (
          <EmptyState
            Icon={Ticket}
            titulo="Nenhum voucher ativo"
            texto="Troque seus EcoCoins para gerar um voucher com QR Code de retirada."
          />
        )}
      </div>

      <div className="mt-5">
        <p className="mb-2 text-[10px] font-extrabold uppercase tracking-wider text-[#0D152E]/45">Histórico Auditado</p>
        <div className="space-y-2.5">
          {descartes.map((descarte) => (
            <button
              key={descarte.id || descarte.protocolo}
              type="button"
              onClick={() => onVerComprovante?.(descarte)}
              className="flex w-full items-center gap-3 rounded-2xl border border-[#DCE7FE] bg-white p-3 text-left transition hover:border-[#2948D8]/40"
            >
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#EAF1FF] text-[#2948D8]"><FileCheck2 size={16} /></span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[11px] font-extrabold text-[#0D152E]">{descarte.categoria_item || 'Descarte'}</span>
                <span className="mt-0.5 block text-[9px] text-[#0D152E]/50">
                  {dataCurta(descarte.criado_em)} • {descarte.totem_codigo || descarte.totem_id || 'Totem'}
                </span>
                <span className="mt-1 block text-[9px] font-bold text-[#2948D8]">
                  {descarte.protocolo || 'Protocolo pendente'} • {reais(descarte.valor_iptu_reais || 0)}
                </span>
              </span>
              <span className="shrink-0 text-right">
                <span className="block text-[11px] font-extrabold text-[#0D152E]">{Number(descarte.peso_kg || 0).toFixed(1).replace('.', ',')} kg</span>
                <span className="block text-[9px] font-bold text-[#087F5B]">+{inteiro.format(descarte.ecocoins_gerados || 0)}</span>
              </span>
            </button>
          ))}
          {descartes.length === 0 ? (
            <EmptyState Icon={Coins} titulo="Sem descartes registrados" texto="Seu histórico aparecerá aqui após o primeiro descarte." />
          ) : null}
        </div>
      </div>
        </div>
      </div>
    </div>
  )
}
