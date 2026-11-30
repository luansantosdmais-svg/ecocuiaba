import { useEffect, useMemo, useState } from 'react'
import {
  Activity, AlertTriangle, Building2, CheckCircle2, Coins, Download, Leaf, LockKeyhole,
  RefreshCw, Search, ShieldCheck, Truck, Wifi, WifiOff,
} from 'lucide-react'
import { CORES, dataCurta, escaparHtml, inteiro, km, porcentagem, reais } from '../lib.js'
import { StatusBadge } from './base.jsx'

function Kpi({ Icone, valor, rotulo, cor = CORES.royal }) {
  return (
    <div className="rounded-2xl border border-[#DCE7FE] bg-white p-4">
      <span className="flex h-9 w-9 items-center justify-center rounded-xl" style={{ background: `${cor}14`, color: cor }}>
        <Icone size={17} />
      </span>
      <p className="mt-3 text-[20px] font-extrabold leading-none text-[#0D152E]">{valor}</p>
      <p className="mt-1 text-[9px] font-bold uppercase tracking-wide text-[#0D152E]/50">{rotulo}</p>
    </div>
  )
}

const COR_ALERTA = {
  PENDENTE: CORES.laranja,
  EM_ROTA: CORES.royal,
  CONCLUIDO: CORES.verde,
}

export default function InstitucionalView({
  dados, loading, perfilOperador = 'cooperativa',
  onAtualizar, onAlerta, onStatusTotem, onExportar,
}) {
  const ehPrefeitura = perfilOperador === 'prefeitura'
  const [painel, setPainel] = useState(ehPrefeitura ? 'sefaz' : 'cooperativa')
  const [filtroCpf, setFiltroCpf] = useState('')
  const [filtroTotem, setFiltroTotem] = useState('')

  useEffect(() => {
    setPainel(ehPrefeitura ? 'sefaz' : 'cooperativa')
  }, [ehPrefeitura])

  const kpis = dados?.kpis || {}
  const totens = dados?.totens || []
  const alertas = dados?.alertas || []
  const descartes = dados?.descartes || []

  const descartesFiltrados = useMemo(() => {
    const cpf = filtroCpf.replace(/\D/g, '')
    const totem = filtroTotem.trim().toUpperCase()
    return descartes.filter((d) => {
      const cpfOk = !cpf || String(d.cpf || '').replace(/\D/g, '').includes(cpf)
      const totemOk = !totem || String(d.totem_codigo || d.totem || '').toUpperCase().includes(totem)
      return cpfOk && totemOk
    })
  }, [descartes, filtroCpf, filtroTotem])

  const pendentes = alertas.filter((a) => a.status === 'PENDENTE' || a.status === 'EM_ROTA')

  return (
    <div className="animate-eco-rise">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[10px] font-extrabold uppercase tracking-wider text-[#2948D8]">Portal institucional</p>
          <h1 className="mt-1 text-[26px] font-extrabold tracking-tight text-[#0D152E]">Operação & auditoria</h1>
          <p className="mt-1 max-w-2xl text-[11px] leading-relaxed text-[#0D152E]/55">
            Logística reversa e crédito de IPTU Verde com dados diretos do banco — Lei Complementar nº 515/2022.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#DCE7FE] bg-white px-3 py-1.5 text-[9px] font-extrabold uppercase tracking-wide text-[#0D152E]/55">
            {ehPrefeitura ? <ShieldCheck size={12} className="text-[#2948D8]" /> : <LockKeyhole size={12} className="text-[#087F5B]" />}
            {ehPrefeitura ? 'Perfil Prefeitura & SEFAZ' : 'Perfil Cooperativa'}
          </span>
          <button
            type="button"
            onClick={() => onAtualizar?.()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#DCE7FE] bg-white px-3 py-2 text-[10px] font-extrabold text-[#0D152E]/65"
          >
            <RefreshCw size={13} className={loading ? 'animate-spin' : ''} /> Atualizar
          </button>
          {ehPrefeitura ? (
            <button
              type="button"
              onClick={() => onExportar?.({})}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#2948D8] px-3 py-2 text-[10px] font-extrabold text-white"
            >
              <Download size={13} /> Exportar Remessa SEFAZ (CSV)
            </button>
          ) : null}
        </div>
      </div>

      <div className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi Icone={Building2} valor={inteiro.format(kpis.total_usuarios || 0)} rotulo="Usuários cadastrados" />
        <Kpi Icone={Leaf} valor={`${Number(kpis.kg_reciclados || 0).toFixed(0)} kg`} rotulo="Reciclados" cor={CORES.verde} />
        <Kpi Icone={Coins} valor={reais(kpis.creditos_iptu_gerados || 0)} rotulo="Créditos IPTU" cor={CORES.ouro} />
        <Kpi Icone={Activity} valor={`${kpis.totens_ativos || 0}/${kpis.totens_total || 0}`} rotulo="Totens ativos" cor={CORES.cornflower} />
      </div>

      {ehPrefeitura ? (
        <div className="mt-6 inline-flex rounded-full border border-[#DCE7FE] bg-[#EAF1FF]/70 p-1">
          <button
            type="button"
            onClick={() => setPainel('cooperativa')}
            className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-[11px] font-extrabold ${painel === 'cooperativa' ? 'bg-[#2948D8] text-white' : 'text-[#0D152E]/60'}`}
          >
            <Truck size={14} /> Cooperativa (Logística Reversa)
          </button>
          <button
            type="button"
            onClick={() => setPainel('sefaz')}
            className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-[11px] font-extrabold ${painel === 'sefaz' ? 'bg-[#2948D8] text-white' : 'text-[#0D152E]/60'}`}
          >
            <ShieldCheck size={14} /> Prefeitura & SEFAZ Cuiabá
          </button>
        </div>
      ) : (
        <div className="mt-6 flex flex-wrap items-center gap-2 rounded-2xl border border-[#10B981]/25 bg-[#10B981]/8 px-4 py-3">
          <ShieldCheck size={15} className="text-[#087F5B]" />
          <p className="text-[10px] font-bold leading-relaxed text-[#0D152E]/65">
            Portal da Cooperativa: você vê apenas dados operacionais de totens e chamados de coleta.
            Nome e CPF dos cidadãos são protegidos pela LGPD e não são exibidos.
          </p>
        </div>
      )}

      {painel === 'cooperativa' ? (
        <div className="mt-4 grid gap-4 xl:grid-cols-[1.1fr_.9fr]">
          <section className="overflow-hidden rounded-[24px] border border-[#DCE7FE] bg-white">
            <div className="flex items-center justify-between border-b border-[#DCE7FE] px-4 py-3">
              <div>
                <p className="text-[12px] font-extrabold text-[#0D152E]">Chamados de coleta</p>
                <p className="text-[9px] text-[#0D152E]/50">Fluxo: PENDENTE → EM_ROTA → CONCLUIDO</p>
              </div>
              <span className="rounded-full bg-[#E59838]/12 px-2 py-1 text-[9px] font-extrabold text-[#A15F13]">{pendentes.length} abertos</span>
            </div>
            <div className="divide-y divide-[#DCE7FE]">
              {pendentes.map((alerta) => {
                const totem = totens.find((t) => t.id === alerta.totem_id || t.codigo === alerta.totem_id)
                const cor = COR_ALERTA[alerta.status] || CORES.laranja
                return (
                  <div key={alerta.id} className="p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <AlertTriangle size={15} style={{ color: cor }} />
                        <p className="text-[11px] font-extrabold text-[#0D152E]">
                          {totem?.codigo || alerta.totem_codigo || 'Totem'} • {totem?.bairro || alerta.bairro || 'Cuiabá'}
                        </p>
                      </div>
                      <span className="rounded-full px-2 py-0.5 text-[9px] font-extrabold" style={{ background: `${cor}16`, color: cor }}>
                        {alerta.status}
                      </span>
                    </div>
                    <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[10px] text-[#0D152E]/60">
                      <span>Ocupação: <strong className="text-[#0D152E]">{Number(alerta.percentual_lotacao || 0).toFixed(0)}%</strong></span>
                      <span>A recolher: <strong className="text-[#0D152E]">{Number(alerta.peso_coletar_kg || 0).toFixed(1).replace('.', ',')} kg</strong></span>
                      <span>Aberto em: {dataCurta(alerta.criado_em)}</span>
                    </div>
                    <div className="mt-3 flex gap-2">
                      {alerta.status === 'PENDENTE' ? (
                        <button
                          type="button"
                          onClick={() => onAlerta?.(alerta, 'EM_ROTA')}
                          className="rounded-xl bg-[#2948D8] px-3 py-2 text-[10px] font-extrabold text-white"
                        >
                          Aceitar Rota
                        </button>
                      ) : null}
                      {alerta.status === 'EM_ROTA' ? (
                        <button
                          type="button"
                          onClick={() => onAlerta?.(alerta, 'CONCLUIDO')}
                          className="rounded-xl bg-[#10B981] px-3 py-2 text-[10px] font-extrabold text-white"
                        >
                          Confirmar Coleta & Emitir MTR
                        </button>
                      ) : null}
                    </div>
                  </div>
                )
              })}
              {pendentes.length === 0 ? (
                <p className="p-5 text-center text-[11px] font-semibold text-[#0D152E]/50">Nenhum chamado aberto no momento.</p>
              ) : null}
            </div>
          </section>

          <section className="overflow-hidden rounded-[24px] border border-[#DCE7FE] bg-white">
            <div className="border-b border-[#DCE7FE] px-4 py-3">
              <p className="text-[12px] font-extrabold text-[#0D152E]">Telemetria dos totens</p>
              <p className="text-[9px] text-[#0D152E]/50">Status operacional e lotação em tempo real</p>
            </div>
            <div className="max-h-[520px] overflow-y-auto p-3">
              {totens.map((totem) => (
                <div key={totem.id || totem.codigo} className="flex items-center gap-3 rounded-2xl border border-[#DCE7FE] bg-[#FAFCFF] p-3">
                  <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${totem.online === false ? 'bg-[#E59838]/12 text-[#A15F13]' : 'bg-[#10B981]/12 text-[#087F5B]'}`}>
                    {totem.online === false ? <WifiOff size={15} /> : <Wifi size={15} />}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[11px] font-extrabold text-[#0D152E]">{totem.codigo} • {totem.nome}</p>
                    <p className="truncate text-[9px] text-[#0D152E]/50">{totem.bairro} • {km(totem.distancia_km)}</p>
                    <div className="mt-1"><StatusBadge totem={totem} compacto /></div>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="text-[11px] font-extrabold text-[#0D152E]">{porcentagem(totem)}%</p>
                    <p className="text-[9px] text-[#0D152E]/45">{Number(totem.peso_atual_kg || 0).toFixed(1).replace('.', ',')} kg</p>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>
      ) : null}

      {painel === 'sefaz' ? (
        <div className="mt-4 space-y-4">
          <section className="overflow-hidden rounded-[24px] border border-[#DCE7FE] bg-white">
            <div className="flex flex-col gap-3 border-b border-[#DCE7FE] p-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-[12px] font-extrabold text-[#0D152E]">Controle operacional dos totens</p>
                <p className="text-[9px] text-[#0D152E]/50">Alternar Online / Manutenção — persistido no banco</p>
              </div>
              <button
                type="button"
                onClick={() => onExportar?.({})}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#2948D8]/25 px-3 py-2 text-[10px] font-extrabold text-[#2948D8]"
              >
                <Download size={13} /> Baixar remessa
              </button>
            </div>
            <div className="grid gap-2 p-3 md:grid-cols-2">
              {totens.map((totem) => (
                <div key={totem.id || totem.codigo} className="flex items-center gap-3 rounded-2xl border border-[#DCE7FE] bg-[#FAFCFF] p-3">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[11px] font-extrabold text-[#0D152E]">{totem.codigo} • {totem.nome}</p>
                    <p className="truncate text-[9px] text-[#0D152E]/50">{totem.bairro}</p>
                  </div>
                  <select
                    value={totem.online === false ? 'MANUTENCAO' : 'OPERACIONAL'}
                    onChange={(evento) => onStatusTotem?.(totem, evento.target.value === 'OPERACIONAL')}
                    className="rounded-xl border border-[#DCE7FE] bg-white px-2 py-2 text-[10px] font-extrabold text-[#0D152E] outline-none"
                  >
                    <option value="OPERACIONAL">Online</option>
                    <option value="MANUTENCAO">Manutenção</option>
                  </select>
                </div>
              ))}
            </div>
          </section>

          <section className="overflow-hidden rounded-[24px] border border-[#DCE7FE] bg-white">
            <div className="flex flex-col gap-3 border-b border-[#DCE7FE] p-4 lg:flex-row lg:items-center lg:justify-between">
              <div>
                <p className="text-[12px] font-extrabold text-[#0D152E]">Auditoria tributária SEFAZ</p>
                <p className="text-[9px] text-[#0D152E]/50">Filtre por CPF ou totem e exporte a remessa em CSV</p>
              </div>
              <div className="flex flex-col gap-2 sm:flex-row">
                <label className="flex items-center gap-2 rounded-xl border border-[#DCE7FE] bg-[#FAFCFF] px-3 py-2">
                  <Search size={13} className="text-[#2948D8]" />
                  <input
                    value={filtroCpf}
                    onChange={(evento) => setFiltroCpf(evento.target.value)}
                    placeholder="CPF"
                    className="w-32 bg-transparent text-[10px] font-bold outline-none"
                  />
                </label>
                <label className="flex items-center gap-2 rounded-xl border border-[#DCE7FE] bg-[#FAFCFF] px-3 py-2">
                  <Search size={13} className="text-[#2948D8]" />
                  <input
                    value={filtroTotem}
                    onChange={(evento) => setFiltroTotem(evento.target.value)}
                    placeholder="Totem"
                    className="w-24 bg-transparent text-[10px] font-bold outline-none"
                  />
                </label>
                <button
                  type="button"
                  onClick={() => onExportar?.({ cpf: filtroCpf, totem: filtroTotem })}
                  className="rounded-xl bg-[#2948D8] px-3 py-2 text-[10px] font-extrabold text-white"
                >
                  Exportar filtrado
                </button>
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[720px] text-left">
                <thead>
                  <tr className="border-b border-[#DCE7FE] bg-[#FAFCFF] text-[9px] font-extrabold uppercase tracking-wide text-[#0D152E]/45">
                    <th className="px-4 py-2.5">Protocolo</th>
                    <th className="px-3 py-2.5">Data</th>
                    <th className="px-3 py-2.5">CPF</th>
                    <th className="px-3 py-2.5">Totem</th>
                    <th className="px-3 py-2.5">Categoria</th>
                    <th className="px-3 py-2.5 text-right">Peso</th>
                    <th className="px-3 py-2.5 text-right">Crédito</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#DCE7FE]">
                  {descartesFiltrados.slice(0, 60).map((descarte) => (
                    <tr key={descarte.id || descarte.protocolo} className="text-[10px] text-[#0D152E]/70">
                      <td className="px-4 py-2.5 font-extrabold text-[#2948D8]">{descarte.protocolo || '—'}</td>
                      <td className="px-3 py-2.5">{dataCurta(descarte.criado_em)}</td>
                      <td className="px-3 py-2.5">{descarte.cpf || '—'}</td>
                      <td className="px-3 py-2.5">{descarte.totem_codigo || descarte.totem || '—'}</td>
                      <td className="px-3 py-2.5">{descarte.categoria_item || '—'}</td>
                      <td className="px-3 py-2.5 text-right">{Number(descarte.peso_kg || 0).toFixed(2).replace('.', ',')} kg</td>
                      <td className="px-3 py-2.5 text-right font-extrabold text-[#087F5B]">{reais(descarte.valor_iptu_reais || 0)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {descartesFiltrados.length === 0 ? (
                <p className="p-5 text-center text-[11px] text-[#0D152E]/50">Nenhum registro para os filtros informados.</p>
              ) : null}
            </div>
            <div className="flex items-center gap-2 border-t border-[#DCE7FE] bg-[#EAF1FF] px-4 py-3">
              <CheckCircle2 size={14} className="text-[#2948D8]" />
              <p className="text-[9px] font-bold text-[#0D152E]/60">
                1 kg = 200 EcoCoins = R$ 10,00 de crédito • {descartesFiltrados.length} registros no recorte atual
              </p>
            </div>
          </section>
        </div>
      ) : null}
    </div>
  )
}

export function escapar(texto) {
  return escaparHtml(texto)
}
