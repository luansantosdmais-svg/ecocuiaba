import { useEffect, useState } from 'react'
import { QRCodeSVG } from 'qrcode.react'
import { Check, CheckCircle2, Copy, LogIn, RotateCcw, ShieldCheck, UserRound } from 'lucide-react'
import { CORES, dataCurta, formatarCpf, mascaraCpf, reais, somenteDigitos } from '../lib.js'
import { BotaoPrimario, Modal } from './base.jsx'
import Comprovante from './Comprovante.jsx'

export function AuthModal({ aberto, onFechar, onEntrar, mensagem }) {
  const [nome, setNome] = useState('')
  const [cpf, setCpf] = useState('')
  const [erro, setErro] = useState('')

  useEffect(() => {
    if (aberto) {
      setErro('')
      if (mensagem) setErro(mensagem)
    }
  }, [aberto, mensagem])

  const enviar = (evento) => {
    evento?.preventDefault?.()
    if (nome.trim().length < 2) {
      setErro('Informe seu nome completo.')
      return
    }
    if (somenteDigitos(cpf).length !== 11) {
      setErro('Informe um CPF com 11 dígitos.')
      return
    }
    setErro('')
    onEntrar?.({ nome: nome.trim(), cpf: mascaraCpf(cpf) })
  }

  return (
    <Modal aberto={aberto} onFechar={onFechar}>
      <div className="px-1">
        <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#EAF1FF] text-[#2948D8]"><UserRound size={22} /></span>
        <h2 className="mt-3 text-[21px] font-extrabold tracking-tight text-[#0D152E]">Acesse sua conta</h2>
        <p className="mt-1 text-[11px] leading-relaxed text-[#0D152E]/55">
          Entre ou cadastre com seu CPF. Se for novo, você recebe 100 EcoCoins de boas-vindas (R$ 5,00 no IPTU).
        </p>

        <form onSubmit={enviar} className="mt-5 space-y-3">
          <label className="block">
            <span className="text-[9px] font-extrabold uppercase tracking-wide text-[#0D152E]/45">Nome completo</span>
            <input
              value={nome}
              onChange={(evento) => setNome(evento.target.value)}
              placeholder="Seu nome completo"
              className="mt-1 w-full rounded-2xl border border-[#DCE7FE] bg-[#FAFCFF] px-3 py-3 text-[12px] font-bold text-[#0D152E] outline-none focus:border-[#2948D8]"
            />
          </label>
          <label className="block">
            <span className="text-[9px] font-extrabold uppercase tracking-wide text-[#0D152E]/45">CPF</span>
            <input
              value={cpf}
              onChange={(evento) => setCpf(mascaraCpf(evento.target.value))}
              placeholder="000.000.000-00"
              inputMode="numeric"
              className="mt-1 w-full rounded-2xl border border-[#DCE7FE] bg-[#FAFCFF] px-3 py-3 text-[12px] font-bold tracking-wide text-[#0D152E] outline-none focus:border-[#2948D8]"
            />
          </label>

          {erro ? (
            <p className="rounded-xl bg-[#EF4444]/10 px-3 py-2 text-[10px] font-bold text-[#B42318]">{erro}</p>
          ) : null}

          <BotaoPrimario type="submit">
            <LogIn size={15} /> Entrar ou cadastrar
          </BotaoPrimario>
        </form>

        <div className="my-4 flex items-center gap-3">
          <span className="h-px flex-1 bg-[#DCE7FE]" />
          <span className="text-[9px] font-bold text-[#0D152E]/35">ou</span>
          <span className="h-px flex-1 bg-[#DCE7FE]" />
        </div>

        <button
          type="button"
          onClick={() => onEntrar?.({ nome: 'Maria', cpf: '123.456.789-00' })}
          className="w-full rounded-2xl border border-[#2948D8]/30 bg-[#EAF1FF] px-3 py-3 text-[11px] font-extrabold text-[#2948D8]"
        >
          Entrar como Maria (Conta Exemplo)
        </button>

        <p className="mt-4 flex items-center justify-center gap-1.5 text-center text-[9px] text-[#0D152E]/40">
          <ShieldCheck size={12} /> Identidade vinculada ao CPF no Supabase
        </p>
      </div>
    </Modal>
  )
}

export function MetaModal({ aberto, onFechar, metaAtual, onSalvar }) {
  const [valor, setValor] = useState(String(metaAtual ?? 100))
  useEffect(() => { if (aberto) setValor(String(metaAtual ?? 100)) }, [aberto, metaAtual])
  return (
    <Modal aberto={aberto} onFechar={onFechar}>
      <h2 className="text-[20px] font-extrabold text-[#0D152E]">Meta Anual de Desconto IPTU</h2>
      <p className="mt-1 text-[11px] text-[#0D152E]/55">Defina quanto deseja abater do IPTU no ano. A meta é salva no seu perfil.</p>
      <div className="mt-4 flex gap-2">
        {[100, 250, 500].map((opcao) => (
          <button
            key={opcao}
            type="button"
            onClick={() => setValor(String(opcao))}
            className={`flex-1 rounded-xl border px-2 py-2 text-[10px] font-extrabold ${Number(valor) === opcao ? 'border-[#2948D8] bg-[#EAF1FF] text-[#2948D8]' : 'border-[#DCE7FE] text-[#0D152E]/55'}`}
          >
            {reais(opcao)}
          </button>
        ))}
      </div>
      <label className="mt-3 block">
        <span className="text-[9px] font-extrabold uppercase text-[#0D152E]/45">Valor personalizado (R$)</span>
        <input
          type="number"
          min="1"
          step="0.01"
          value={valor}
          onChange={(evento) => setValor(evento.target.value)}
          className="mt-1 w-full rounded-2xl border border-[#DCE7FE] bg-[#FAFCFF] px-3 py-3 text-[12px] font-extrabold outline-none focus:border-[#2948D8]"
        />
      </label>
      <BotaoPrimario className="mt-4" onClick={() => onSalvar?.(Number(valor))}>
        <Check size={15} /> Salvar meta
      </BotaoPrimario>
    </Modal>
  )
}

export function VoucherModal({ voucher, onFechar, onCopiar }) {
  if (!voucher) return null
  const codigo = voucher.codigo_voucher || voucher.codigo || voucher.id
  return (
    <Modal aberto onFechar={onFechar}>
      <div className="text-center">
        <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#10B981]/12 text-[#10B981]"><CheckCircle2 size={22} /></span>
        <h2 className="mt-3 text-[20px] font-extrabold text-[#0D152E]">Seu voucher está ativo</h2>
        <p className="mt-1 text-[11px] text-[#0D152E]/55">{voucher.item}</p>
      </div>
      <div className="mt-4 flex justify-center rounded-3xl border border-[#DCE7FE] bg-white p-4">
        <QRCodeSVG value={codigo} size={190} level="M" fgColor={CORES.navy} />
      </div>
      <p className="mt-3 text-center text-[9px] font-extrabold uppercase tracking-wide text-[#0D152E]/45">Código de validação</p>
      <button
        type="button"
        onClick={() => onCopiar?.(codigo)}
        className="mt-1 flex w-full items-center justify-center gap-2 rounded-2xl bg-[#EAF1FF] py-3 text-[13px] font-extrabold tracking-wide text-[#2948D8]"
      >
        {codigo} <Copy size={14} />
      </button>
      <div className="mt-3 grid grid-cols-2 gap-2 text-left">
        <div className="rounded-xl border border-[#DCE7FE] bg-[#FAFCFF] p-3">
          <p className="text-[8px] font-extrabold uppercase text-[#0D152E]/45">Emitido em</p>
          <p className="mt-0.5 text-[10px] font-bold text-[#0D152E]">{dataCurta(voucher.criado_em)}</p>
        </div>
        <div className="rounded-xl border border-[#DCE7FE] bg-[#FAFCFF] p-3">
          <p className="text-[8px] font-extrabold uppercase text-[#0D152E]/45">Status</p>
          <p className="mt-0.5 text-[10px] font-extrabold text-[#087F5B]">
            {voucher.status === 'VALIDO' ? 'Válido para retirada' : voucher.status}
          </p>
        </div>
      </div>
    </Modal>
  )
}

export function ComprovanteModal({ comprovante, onFechar, onCopiar }) {
  if (!comprovante) return null
  return (
    <Modal aberto onFechar={onFechar} largura="max-w-lg">
      <Comprovante comprovante={comprovante} onCopiar={onCopiar} />
    </Modal>
  )
}

export function AdminResetModal({ aberto, onFechar, onRestaurar }) {
  const [confirmar, setConfirmar] = useState(false)
  useEffect(() => { if (!aberto) setConfirmar(false) }, [aberto])
  return (
    <Modal aberto={aberto} onFechar={onFechar}>
      <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#EAF1FF] text-[#2948D8]"><RotateCcw size={20} /></span>
      <h2 className="mt-3 text-[19px] font-extrabold text-[#0D152E]">
        {confirmar ? 'Confirmar restauração' : 'Acesso restrito'}
      </h2>
      <p className="mt-1 text-[11px] leading-relaxed text-[#0D152E]/55">
        {confirmar
          ? 'Isso apaga descartes, resgates e chamados de teste, e restaura os 10 totens ao estado base. Contas já cadastradas são preservadas.'
          : 'Esta área é usada apenas para preparar o ambiente. Nada é exibido na navegação do aplicativo.'}
      </p>
      {confirmar ? (
        <div className="mt-5 flex gap-2">
          <button type="button" onClick={() => setConfirmar(false)} className="flex-1 rounded-2xl border border-[#DCE7FE] py-3 text-[11px] font-extrabold text-[#0D152E]/60">
            Voltar
          </button>
          <button type="button" onClick={onRestaurar} className="flex-1 rounded-2xl bg-[#2948D8] py-3 text-[11px] font-extrabold text-white">
            Restaurar estado base
          </button>
        </div>
      ) : (
        <button type="button" onClick={() => setConfirmar(true)} className="mt-5 w-full rounded-2xl bg-[#0D152E] py-3 text-[11px] font-extrabold text-white">
          Continuar
        </button>
      )}
    </Modal>
  )
}

export function formatarCpfCurto(cpf) {
  const digitos = somenteDigitos(cpf)
  if (digitos.length !== 11) return formatarCpf(cpf)
  return `***.***.***-${digitos.slice(-2)}`
}
