import { useEffect, useState } from 'react'
import {
  AlertTriangle, Check, Coins, Database, Download, FileJson, Leaf, LockKeyhole,
  LogOut, Pencil, Recycle, ShieldCheck, Trash2, UserRound,
} from 'lucide-react'
import { CORES, LEI_REFERENCIA, dataCurta, formatarCpf, inteiro, reais } from '../lib.js'
import { CabecalhoSimples, MiniEstatistica, SeloVerificado } from './base.jsx'

const METAS_SUGERIDAS = [100, 250, 500]
const PALAVRA_CONFIRMACAO = 'EXCLUIR'

export default function PerfilView({
  sessao, resumo, onSalvarMeta, onSair, onLogin, onExportar,
  onExportarLgpd, onAnonimizar,
}) {
  const [meta, setMeta] = useState(String(sessao?.meta_iptu_reais ?? 100))
  const [salvando, setSalvando] = useState(false)
  const [confirmando, setConfirmando] = useState(false)
  const [palavra, setPalavra] = useState('')
  const [anonimizando, setAnonimizando] = useState(false)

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

  const confirmarAnonimizacao = async () => {
    if (palavra.trim().toUpperCase() !== PALAVRA_CONFIRMACAO) return
    setAnonimizando(true)
    await onAnonimizar?.()
    setAnonimizando(false)
    setConfirmando(false)
    setPalavra('')
  }

  const consentimentoEm = sessao?.consentimento_em

  return (
    <div className="animate-eco-rise">
      <CabecalhoSimples titulo="Meu perfil" subtitulo="Identidade tributária, meta de IPTU Verde e central de privacidade LGPD." />

      {sessao ? (
        <>
          <div className="grid grid-cols-1 items-start gap-0 md:grid-cols-12 md:gap-6">
            <div className="md:col-span-7">
          <section className="overflow-hidden rounded-[26px] border border-[#DCE7FE] bg-white">
            <div className="flex items-center gap-3 bg-[#0D152E] p-4 text-white">
              <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-white/10 text-[20px] font-extrabold">
                {(sessao.nome || 'E')[0].toUpperCase()}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[15px] font-extrabold">{sessao.nome}</p>
                <p className="mt-0.5 text-[11px] text-white/55">{sessao.email || formatarCpf(sessao.cpf)}</p>
                <p className="mt-0.5 text-[10px] text-white/40">{sessao.cpf_mascarado || formatarCpf(sessao.cpf)}</p>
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
              <div className="min-w-0 flex-1">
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
            </div>

            <div className="md:col-span-5">
          <section className="mt-4 overflow-hidden rounded-[24px] border border-[#10B981]/30 bg-white md:mt-0">
            <div className="flex items-center gap-2 border-b border-[#10B981]/20 bg-[#10B981]/8 px-4 py-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#10B981]/15 text-[#087F5B]">
                <Database size={16} />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-[12px] font-extrabold text-[#0D152E]">Central de Privacidade LGPD</p>
                <p className="text-[9px] font-bold text-[#087F5B]">Dados protegidos • Lei nº 13.709/2018</p>
              </div>
              <SeloVerificado texto="Protegido" />
            </div>
            <div className="space-y-3 p-4">
              <div className="rounded-2xl border border-[#DCE7FE] bg-[#FAFCFF] px-3 py-2.5">
                <p className="flex items-center gap-1.5 text-[10px] font-extrabold text-[#0D152E]/70">
                  <LockKeyhole size={12} className="text-[#087F5B]" /> Consentimento registrado
                </p>
                <p className="mt-1 text-[10px] leading-relaxed text-[#0D152E]/55">
                  {consentimentoEm
                    ? `Aceito em ${dataCurta(consentimentoEm)} • versão ${sessao.consentimento_versao || '1.0-2026'}.`
                    : 'Consentimento registrado no cadastro, com trilha de auditoria.'}
                </p>
                <p className="mt-1 text-[9px] leading-relaxed text-[#0D152E]/45">
                  CPF exibido apenas como {sessao.cpf_mascarado || '***.***.***-**'}; senha protegida com PBKDF2-HMAC-SHA256 e salt individual.
                </p>
              </div>

              <button
                type="button"
                onClick={() => onExportarLgpd?.()}
                className="flex w-full items-center justify-between gap-2 rounded-2xl border border-[#2948D8]/25 bg-[#EAF1FF] px-3 py-3 text-left"
              >
                <span className="inline-flex items-center gap-2 text-[11px] font-extrabold text-[#2948D8]">
                  <FileJson size={15} /> Baixar meus dados (JSON)
                </span>
                <Download size={14} className="text-[#2948D8]" />
              </button>

              {!confirmando ? (
                <button
                  type="button"
                  onClick={() => setConfirmando(true)}
                  className="flex w-full items-center justify-between gap-2 rounded-2xl border border-[#EF4444]/25 bg-[#EF4444]/6 px-3 py-3 text-left"
                >
                  <span className="inline-flex items-center gap-2 text-[11px] font-extrabold text-[#B42318]">
                    <Trash2 size={15} /> Anonimizar minha conta
                  </span>
                  <AlertTriangle size={14} className="text-[#B42318]/70" />
                </button>
              ) : (
                <div className="rounded-2xl border border-[#EF4444]/30 bg-[#EF4444]/6 p-3">
                  <p className="flex items-center gap-1.5 text-[10px] font-extrabold text-[#B42318]">
                    <AlertTriangle size={13} /> Esta ação é irreversível
                  </p>
                  <p className="mt-1 text-[9px] leading-relaxed text-[#0D152E]/60">
                    Nome, e-mail, CPF, telefone e senha serão removidos. Os registros contábeis e de auditoria
                    permanecem sem identificação pessoal. Digite <strong>{PALAVRA_CONFIRMACAO}</strong> para confirmar.
                  </p>
                  <input
                    value={palavra}
                    onChange={(evento) => setPalavra(evento.target.value)}
                    placeholder={PALAVRA_CONFIRMACAO}
                    className="mt-2 w-full rounded-xl border border-[#EF4444]/30 bg-white px-3 py-2 text-[11px] font-extrabold uppercase tracking-wide text-[#B42318] outline-none focus:border-[#EF4444]"
                  />
                  <div className="mt-2 flex gap-2">
                    <button
                      type="button"
                      onClick={() => { setConfirmando(false); setPalavra('') }}
                      className="flex-1 rounded-xl border border-[#DCE7FE] bg-white py-2 text-[10px] font-extrabold text-[#0D152E]/60"
                    >
                      Cancelar
                    </button>
                    <button
                      type="button"
                      disabled={anonimizando || palavra.trim().toUpperCase() !== PALAVRA_CONFIRMACAO}
                      onClick={confirmarAnonimizacao}
                      className="flex flex-1 items-center justify-center gap-1 rounded-xl bg-[#B42318] py-2 text-[10px] font-extrabold text-white disabled:opacity-40"
                    >
                      <Trash2 size={12} /> {anonimizando ? 'Anonimizando...' : 'Confirmar'}
                    </button>
                  </div>
                </div>
              )}

              <p className="text-[9px] leading-relaxed text-[#0D152E]/40">
                Direitos do titular (art. 18): confirmação, acesso, correção, portabilidade e eliminação.
                Encarregado de dados: dpo@ecocuiaba.mt.gov.br.
              </p>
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
            </div>
          </div>
        </>
      ) : (
        <div className="rounded-[24px] border border-dashed border-[#DCE7FE] bg-[#FAFCFF] p-6 text-center">
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#EAF1FF] text-[#2948D8]"><UserRound size={21} /></span>
          <p className="mt-3 text-[13px] font-extrabold text-[#0D152E]">Entre com seu e-mail e senha</p>
          <p className="mt-1 text-[10px] leading-relaxed text-[#0D152E]/55">
            Acesse seu saldo real, edite a meta, consulte comprovantes e gerencie seus dados na central LGPD.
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
