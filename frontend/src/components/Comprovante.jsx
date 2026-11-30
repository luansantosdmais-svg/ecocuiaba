import { CheckCircle2, Copy, FileCheck2, Leaf, ShieldCheck } from 'lucide-react'
import { CORES, LEI_REFERENCIA, dataCurta, formatarCpf, reais } from '../lib.js'

export default function Comprovante({ comprovante, onCopiar, compacto = false }) {
  if (!comprovante) return null
  const protocolo = comprovante.protocolo || comprovante.codigo || '—'
  const itens = Array.isArray(comprovante.itens) ? comprovante.itens : []
  const copiar = () => {
    if (navigator.clipboard?.writeText) navigator.clipboard.writeText(protocolo).catch(() => {})
    onCopiar?.(protocolo)
  }
  return (
    <div className="overflow-hidden rounded-[24px] border border-[#DCE7FE] bg-white">
      <div className="flex items-center justify-between gap-3 bg-[#0D152E] px-4 py-3 text-white">
        <div className="flex items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-white/10"><FileCheck2 size={16} /></span>
          <div>
            <p className="text-[12px] font-extrabold leading-tight">Comprovante Digital Oficial</p>
            <p className="text-[9px] font-semibold text-white/60">Logística reversa & crédito IPTU</p>
          </div>
        </div>
        <Leaf size={18} className="text-[#4F7CF6]" />
      </div>

      <div className="p-4">
        <button
          type="button"
          onClick={copiar}
          className="flex w-full items-center justify-between gap-2 rounded-2xl border border-dashed border-[#2948D8]/40 bg-[#EAF1FF] px-3 py-2.5 text-left"
        >
          <span>
            <span className="block text-[9px] font-extrabold uppercase tracking-wider text-[#2948D8]">Protocolo oficial</span>
            <span className="mt-0.5 block text-[14px] font-extrabold tracking-tight text-[#0D152E]">{protocolo}</span>
          </span>
          <Copy size={15} className="text-[#2948D8]" />
        </button>

        <div className="mt-3 grid grid-cols-2 gap-2.5">
          <Campo titulo="Contribuinte" valor={comprovante.nome || '—'} />
          <Campo titulo="CPF" valor={formatarCpf(comprovante.cpf)} />
          <Campo titulo="Totem" valor={comprovante.totem || comprovante.totem_codigo || '—'} />
          <Campo titulo="Bairro" valor={comprovante.bairro || '—'} />
          <Campo titulo="Emitido em" valor={dataCurta(comprovante.emitido_em || comprovante.criado_em)} />
          <Campo titulo="Peso auditado" valor={`${Number(comprovante.peso_auditado_kg || comprovante.peso_kg || 0).toFixed(2).replace('.', ',')} kg`} />
        </div>

        {itens.length ? (
          <div className="mt-3 rounded-2xl border border-[#DCE7FE] bg-[#FAFCFF] p-3">
            <p className="text-[9px] font-extrabold uppercase tracking-wider text-[#0D152E]/50">Itens auditados</p>
            <div className="mt-2 space-y-1.5">
              {itens.map((item, indice) => (
                <div key={indice} className="flex items-center justify-between gap-2 text-[10px] font-semibold text-[#0D152E]/75">
                  <span className="truncate">{item.categoria_item || item.nome || 'Item eletrônico'} {item.quantidade ? `• ${item.quantidade}x` : ''}</span>
                  <span className="shrink-0 font-extrabold">{Number(item.peso_kg || 0).toFixed(2).replace('.', ',')} kg</span>
                </div>
              ))}
            </div>
          </div>
        ) : null}

        <div className="mt-3 grid grid-cols-2 gap-2.5">
          <div className="rounded-2xl bg-[#EAF1FF] p-3">
            <p className="text-[9px] font-extrabold uppercase tracking-wide text-[#0D152E]/50">EcoCoins creditadas</p>
            <p className="mt-1 text-[18px] font-extrabold leading-none text-[#2948D8]">
              {Number(comprovante.ecocoins_creditadas || comprovante.ecocoins_gerados || 0).toLocaleString('pt-BR')}
            </p>
          </div>
          <div className="rounded-2xl bg-[#10B981]/10 p-3">
            <p className="text-[9px] font-extrabold uppercase tracking-wide text-[#087F5B]/70">Abatimento no IPTU</p>
            <p className="mt-1 text-[18px] font-extrabold leading-none text-[#087F5B]">
              {reais(comprovante.valor_iptu_reais || comprovante.valor || 0)}
            </p>
          </div>
        </div>

        {!compacto ? (
          <div className="mt-3 flex items-start gap-2 rounded-2xl border border-[#DCE7FE] bg-white p-3">
            <ShieldCheck size={15} className="mt-0.5 shrink-0 text-[#2948D8]" />
            <p className="text-[9px] leading-relaxed text-[#0D152E]/55">
              {comprovante.referencia_legal || LEI_REFERENCIA}. Registro auditável gerado no ato do depósito na pré-câmara do totem.
            </p>
          </div>
        ) : null}

        <div className="mt-3 flex items-center justify-center gap-1.5 text-[9px] font-extrabold text-[#10B981]">
          <CheckCircle2 size={13} /> Crédito homologado para remessa à SEFAZ
        </div>
      </div>
    </div>
  )
}

function Campo({ titulo, valor }) {
  return (
    <div className="rounded-2xl border border-[#DCE7FE] bg-[#FAFCFF] px-3 py-2">
      <p className="text-[8px] font-extrabold uppercase tracking-wide text-[#0D152E]/45">{titulo}</p>
      <p className="mt-0.5 truncate text-[11px] font-extrabold text-[#0D152E]">{valor}</p>
    </div>
  )
}
