import { useEffect, useState } from 'react'
import { Check, Coins, Download, Leaf, LogOut, Pencil, Recycle, ShieldCheck, UserRound } from 'lucide-react'
import { CORES, LEI_REFERENCIA, formatarCpf, inteiro, reais } from '../lib.js'
import { CabecalhoSimples, MiniEstatistica, SeloVerificado } from './base.jsx'

const METAS_SUGERIDAS = [100, 250, 500]

export default function PerfilView({ sessao, resumo, onSalvarMeta, onSair, onLogin, onExportar }) {
  const [meta, setMeta] = useState(String(sessao?.meta_iptu_reais ?? 100))
  const [salvando, setSalvando] = useState(false)

  useEffect(() => {
    setMeta(String(sessao?.meta_iptu_reais ?? 100))
  }, [sessao?.id, sessao?.meta_iptu_reais])

  const salvar = async () => {
    const valor = Number(meta)
    if (!(valor > 0)) return
    setSalvando(true)
    await onSalvarMeta?.(valor)
    setSalvando(false)
  }

  return (
    <div className="animate-eco-rise">
      <CabecalhoSimples titulo="Meu perfil" subtitulo="Identidade tributária e configuração da meta de IPTU Verde." />

      {sessao ? (
        <>
          <section className="overflow-hidden rounded-[26px] border border-[#DCE7FE] bg-white">
            <div className="flex items-center gap-3 bg-[#0D152E] p-4 text-white">
              <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-white/10 text-[20px] font-extrabold">
                {(sessao.nome || 'E')[0].toUpperCase()}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[15px] font-extrabold">{sessao.nome}</p>
                <p className="mt-0.5 text-[11px] text-white/55">{formatarCpf(sessao.cpf)}</p>
              </div>
              <SeloVerificado texto="CPF validado" />
            </div>
            <div className="grid grid-cols-2 gap-2 p-4">
              <MiniEstatistica Icon={Coins} valor={inteiro.format(resumo.ecocoins)} label="EcoCoins" cor={CORES.ouro} />
              <MiniEstatistica Icon={Leaf} valor={reais(resumo.desconto_iptu_reais)} label="Desconto atual" cor={CORES.verde} />
            </div>
          </section>

          <section className="mt-4 rounded-[24px] border border-[#DCE7FE] bg-white p-4">
            <div className="flex items-center gap-2">
              <Pencil size={15} className="text-[#2948D8]" />
              <div>
                <p className="text-[12px] font-extrabold text-[#0D152E]">Meta Anual de Desconto IPTU (R$)</p>
                <p className="mt-0.5 text-[9px] text-[#0D152E]/50">Salva no Supabase e recalcula o anel de progresso na hora.</p>
              </div>
            </div>
            <div className="mt-3 flex gap-2">
              {METAS_SUGERIDAS.map((valor) => (
                <button
                  key={valor}
                  type="button"
                  onClick={() => setMeta(String(valor))}
                  className={`flex-1 rounded-xl border px-2 py-2 text-[10px] font-extrabold ${Number(meta) === valor ? 'border-[#2948D8] bg-[#EAF1FF] text-[#2948D8]' : 'border-[#DCE7FE] text-[#0D152E]/55'}`}
                >
                  {reais(valor)}
                </button>
              ))}
            </div>
            <div className="mt-3 flex gap-2">
              <div className="flex flex-1 items-center rounded-xl border border-[#DCE7FE] bg-[#FAFCFF] px-3">
                <span className="text-[11px] font-bold text-[#0D152E]/45">R$</span>
                <input
                  type="number"
                  min="1"
                  step="0.01"
                  value={meta}
                  onChange={(evento) => setMeta(evento.target.value)}
                  className="w-full bg-transparent px-1 py-2.5 text-[12px] font-extrabold text-[#0D152E] outline-none"
                />
              </div>
              <button
                type="button"
                disabled={salvando || Number(meta) <= 0}
                onClick={salvar}
                className="flex items-center gap-1 rounded-xl bg-[#2948D8] px-3 text-[10px] font-extrabold text-white disabled:opacity-40"
              >
                <Check size={13} /> Salvar
              </button>
            </div>
            <p className="mt-2 text-[10px] font-bold text-[#2948D8]">Falta {reais(resumo.falta_meta_reais)} para atingir a meta.</p>
          </section>

          <section className="mt-4 rounded-[24px] border border-[#DCE7FE] bg-[#EAF1FF] p-4">
            <div className="flex items-start gap-2">
              <ShieldCheck size={17} className="mt-0.5 shrink-0 text-[#2948D8]" />
              <div>
                <p className="text-[12px] font-extrabold text-[#0D152E]">Integração SEFAZ Cuiabá</p>
                <p className="mt-1 text-[10px] leading-relaxed text-[#0D152E]/60">
                  Cada quilograma auditado gera 200 EcoCoins e R$ 10,00 de crédito no IPTU, com protocolo vinculado ao CPF.
                </p>
                <button
                  type="button"
                  onClick={() => onExportar?.({ cpf: sessao.cpf })}
                  className="mt-3 inline-flex items-center gap-1 rounded-xl bg-white px-3 py-2 text-[10px] font-extrabold text-[#2948D8]"
                >
                  <Download size={13} /> Exportar meus créditos (CSV)
                </button>
              </div>
            </div>
          </section>

          <div className="mt-4 grid grid-cols-3 gap-2">
            <MiniEstatistica Icon={Recycle} valor={resumo.kg_reciclados.toFixed(1).replace('.', ',')} label="kg reciclados" />
            <MiniEstatistica Icon={Leaf} valor={resumo.co2_evitado_kg.toFixed(0)} label="kg CO₂" cor={CORES.verde} />
            <MiniEstatistica Icon={UserRound} valor={resumo.total_descartes} label="descartes" cor={CORES.cornflower} />
          </div>

          <p className="mt-4 text-center text-[9px] leading-relaxed text-[#0D152E]/40">{LEI_REFERENCIA}</p>

          <button
            type="button"
            onClick={onSair}
            className="mt-3 flex w-full items-center justify-center gap-2 rounded-2xl border border-[#DCE7FE] py-3 text-[11px] font-extrabold text-[#0D152E]/60"
          >
            <LogOut size={14} /> Sair desta conta
          </button>
        </>
      ) : (
        <div className="rounded-[24px] border border-dashed border-[#DCE7FE] bg-[#FAFCFF] p-6 text-center">
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#EAF1FF] text-[#2948D8]"><UserRound size={21} /></span>
          <p className="mt-3 text-[13px] font-extrabold text-[#0D152E]">Entre com seu CPF</p>
          <p className="mt-1 text-[10px] leading-relaxed text-[#0D152E]/55">
            Acesse seu saldo real, edite a meta e consulte seus comprovantes.
          </p>
          <button
            type="button"
            onClick={onLogin}
            className="mt-4 rounded-xl bg-[#2948D8] px-4 py-2.5 text-[10px] font-extrabold text-white"
          >
            Entrar ou cadastrar
          </button>
        </div>
      )}
    </div>
  )
}
