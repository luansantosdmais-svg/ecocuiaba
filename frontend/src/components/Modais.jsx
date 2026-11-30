import { useEffect, useState } from 'react'
import { QRCodeSVG } from 'qrcode.react'
import {
  BadgeCheck, Check, CheckCircle2, Copy, Eye, EyeOff, LogIn, LockKeyhole, Mail,
  RotateCcw, ShieldCheck, UserPlus, UserRound,
} from 'lucide-react'
import {
  CORES, PERFIS, TERMOS_LGPD, dataCurta, forcaSenha, formatarCpf, mascaraCpf,
  reais, somenteDigitos, validarCpf,
} from '../lib.js'
import { BotaoPrimario, Modal } from './base.jsx'
import Comprovante from './Comprovante.jsx'

const CONTAS_DEMO = [
  { rotulo: 'Cidadã Maria', email: 'maria@ecocuiaba.mt.gov.br', cor: 'border-[#2948D8]/25 bg-[#EAF1FF] text-[#2948D8]' },
  { rotulo: 'Cooperativa', email: 'coleta@cooperativa.mt.gov.br', cor: 'border-[#10B981]/25 bg-[#10B981]/10 text-[#087F5B]' },
  { rotulo: 'Prefeitura & SEFAZ', email: 'sefaz@cuiaba.mt.gov.br', cor: 'border-[#F5B82E]/40 bg-[#F5B82E]/12 text-[#8A5A00]' },
]

const CAMPO =
  'mt-1 w-full rounded-2xl border border-[#DCE7FE] bg-[#FAFCFF] px-3 py-3 text-[12px] font-bold text-[#0D152E] outline-none focus:border-[#2948D8]'

export function AuthModal({ aberto, onFechar, onLogin, onRegistrar, mensagem }) {
  const [modo, setModo] = useState('entrar')
  const [email, setEmail] = useState('')
  const [senha, setSenha] = useState('')
  const [mostrarSenha, setMostrarSenha] = useState(false)
  const [nome, setNome] = useState('')
  const [cpf, setCpf] = useState('')
  const [telefone, setTelefone] = useState('')
  const [bairro, setBairro] = useState('')
  const [perfil, setPerfil] = useState('cidadao')
  const [confirmarSenha, setConfirmarSenha] = useState('')
  const [consentimento, setConsentimento] = useState(false)
  const [erro, setErro] = useState('')
  const [enviando, setEnviando] = useState(false)

  useEffect(() => {
    if (aberto) {
      setErro(mensagem || '')
      setModo('entrar')
      setMostrarSenha(false)
      setEnviando(false)
      setConsentimento(false)
    }
  }, [aberto, mensagem])

  useEffect(() => {
    if (mensagem) setErro(mensagem)
  }, [mensagem])

  const entrar = async (credenciais) => {
    setErro('')
    if (!credenciais?.email || !credenciais?.senha) {
      setErro('Informe e-mail e senha.')
      return
    }
    setEnviando(true)
    const resultado = await onLogin?.(credenciais)
    setEnviando(false)
    if (resultado?.erro) setErro(resultado.erro)
  }

  const enviarLogin = (evento) => {
    evento?.preventDefault?.()
    entrar({ email: email.trim(), senha })
  }

  const enviarCadastro = async (evento) => {
    evento?.preventDefault?.()
    setErro('')
    if (nome.trim().length < 2) {
      setErro('Informe seu nome completo.')
      return
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setErro('Informe um e-mail válido.')
      return
    }
    if (!validarCpf(cpf)) {
      setErro('CPF inválido. Confira os 11 dígitos e os verificadores.')
      return
    }
    const forca = forcaSenha(senha)
    if (senha.length < 8 || !/[A-Za-z]/.test(senha) || !/\d/.test(senha)) {
      setErro('A senha deve ter 8+ caracteres, combinando letras e números.')
      return
    }
    if (forca.score < 2) {
      setErro('Escolha uma senha mais forte.')
      return
    }
    if (senha !== confirmarSenha) {
      setErro('As senhas não conferem.')
      return
    }
    if (!consentimento) {
      setErro('É obrigatório aceitar os Termos e a Política de Privacidade (LGPD).')
      return
    }
    setEnviando(true)
    const resultado = await onRegistrar?.({
      nome: nome.trim(),
      email: email.trim().toLowerCase(),
      cpf: mascaraCpf(cpf),
      senha,
      perfil,
      telefone: telefone.trim() || null,
      bairro: bairro.trim() || null,
      consentimento_lgpd: true,
    })
    setEnviando(false)
    if (resultado?.erro) setErro(resultado.erro)
  }

  const forca = forcaSenha(senha)

  return (
    <Modal aberto={aberto} onFechar={onFechar} largura="max-w-md">
      <div className="px-1">
        <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#EAF1FF] text-[#2948D8]">
          <UserRound size={22} />
        </span>
        <h2 className="mt-3 text-[21px] font-extrabold tracking-tight text-[#0D152E]">Sua conta EcoCuiabá</h2>
        <p className="mt-1 text-[11px] leading-relaxed text-[#0D152E]/55">
          Acesso com e-mail e senha, CPF validado e consentimento LGPD registrado.
        </p>

        <div className="mt-4 grid grid-cols-2 gap-1 rounded-2xl bg-[#EAF1FF]/70 p-1">
          {[
            { id: 'entrar', label: 'Entrar', Icon: LogIn },
            { id: 'criar', label: 'Criar Conta', Icon: UserPlus },
          ].map(({ id, label, Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => { setModo(id); setErro('') }}
              className={`flex items-center justify-center gap-1.5 rounded-xl px-3 py-2.5 text-[11px] font-extrabold transition ${modo === id ? 'bg-[#2948D8] text-white shadow-sm' : 'text-[#0D152E]/60'}`}
            >
              <Icon size={14} /> {label}
            </button>
          ))}
        </div>

        {modo === 'entrar' ? (
          <form onSubmit={enviarLogin} className="mt-4 space-y-3">
            <label className="block">
              <span className="text-[9px] font-extrabold uppercase tracking-wide text-[#0D152E]/45">E-mail ou CPF</span>
              <div className="relative">
                <Mail size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#2948D8]/60" />
                <input
                  value={email}
                  onChange={(evento) => setEmail(evento.target.value)}
                  placeholder="voce@exemplo.com"
                  autoComplete="username"
                  className={`${CAMPO} pl-9`}
                />
              </div>
            </label>
            <label className="block">
              <span className="text-[9px] font-extrabold uppercase tracking-wide text-[#0D152E]/45">Senha</span>
              <div className="relative">
                <LockKeyhole size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#2948D8]/60" />
                <input
                  type={mostrarSenha ? 'text' : 'password'}
                  value={senha}
                  onChange={(evento) => setSenha(evento.target.value)}
                  placeholder="Sua senha"
                  autoComplete="current-password"
                  className={`${CAMPO} pl-9 pr-10`}
                />
                <button
                  type="button"
                  onClick={() => setMostrarSenha((v) => !v)}
                  aria-label={mostrarSenha ? 'Ocultar senha' : 'Mostrar senha'}
                  className="absolute right-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-xl text-[#0D152E]/45"
                >
                  {mostrarSenha ? <EyeOff size={15} /> : <Eye size={15} />}
                </button>
              </div>
            </label>

            {erro ? <p className="rounded-xl bg-[#EF4444]/10 px-3 py-2 text-[10px] font-bold text-[#B42318]">{erro}</p> : null}

            <BotaoPrimario type="submit" disabled={enviando}>
              <LogIn size={15} /> {enviando ? 'Entrando...' : 'Entrar'}
            </BotaoPrimario>
          </form>
        ) : (
          <form onSubmit={enviarCadastro} className="mt-4 space-y-3">
            <label className="block">
              <span className="text-[9px] font-extrabold uppercase tracking-wide text-[#0D152E]/45">Nome completo</span>
              <input value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Seu nome completo" className={CAMPO} />
            </label>
            <div className="grid grid-cols-2 gap-2">
              <label className="block">
                <span className="text-[9px] font-extrabold uppercase tracking-wide text-[#0D152E]/45">CPF</span>
                <input
                  value={cpf}
                  onChange={(e) => setCpf(mascaraCpf(e.target.value))}
                  placeholder="000.000.000-00"
                  inputMode="numeric"
                  className={CAMPO}
                />
              </label>
              <label className="block">
                <span className="text-[9px] font-extrabold uppercase tracking-wide text-[#0D152E]/45">Tipo de conta</span>
                <select value={perfil} onChange={(e) => setPerfil(e.target.value)} className={CAMPO}>
                  {PERFIS.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}
                </select>
              </label>
            </div>
            <label className="block">
              <span className="text-[9px] font-extrabold uppercase tracking-wide text-[#0D152E]/45">E-mail</span>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="voce@exemplo.com"
                autoComplete="email"
                className={CAMPO}
              />
            </label>
            <div className="grid grid-cols-2 gap-2">
              <label className="block">
                <span className="text-[9px] font-extrabold uppercase tracking-wide text-[#0D152E]/45">Telefone</span>
                <input value={telefone} onChange={(e) => setTelefone(e.target.value)} placeholder="(65) 9....." className={CAMPO} />
              </label>
              <label className="block">
                <span className="text-[9px] font-extrabold uppercase tracking-wide text-[#0D152E]/45">Bairro</span>
                <input value={bairro} onChange={(e) => setBairro(e.target.value)} placeholder="Centro" className={CAMPO} />
              </label>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <label className="block">
                <span className="text-[9px] font-extrabold uppercase tracking-wide text-[#0D152E]/45">Senha</span>
                <div className="relative">
                  <input
                    type={mostrarSenha ? 'text' : 'password'}
                    value={senha}
                    onChange={(e) => setSenha(e.target.value)}
                    placeholder="8+ caracteres"
                    autoComplete="new-password"
                    className={`${CAMPO} pr-10`}
                  />
                  <button
                    type="button"
                    onClick={() => setMostrarSenha((v) => !v)}
                    aria-label={mostrarSenha ? 'Ocultar senha' : 'Mostrar senha'}
                    className="absolute right-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-xl text-[#0D152E]/45"
                  >
                    {mostrarSenha ? <EyeOff size={15} /> : <Eye size={15} />}
                  </button>
                </div>
              </label>
              <label className="block">
                <span className="text-[9px] font-extrabold uppercase tracking-wide text-[#0D152E]/45">Confirmar</span>
                <input
                  type={mostrarSenha ? 'text' : 'password'}
                  value={confirmarSenha}
                  onChange={(e) => setConfirmarSenha(e.target.value)}
                  placeholder="Repita a senha"
                  autoComplete="new-password"
                  className={CAMPO}
                />
              </label>
            </div>

            {senha ? (
              <div>
                <div className="flex gap-1">
                  {[0, 1, 2, 3].map((indice) => (
                    <span
                      key={indice}
                      className="h-1.5 flex-1 rounded-full"
                      style={{ background: indice < forca.score ? forca.cor : '#DCE7FE' }}
                    />
                  ))}
                </div>
                <p className="mt-1 text-[9px] font-bold" style={{ color: forca.cor }}>
                  Força da senha: {forca.label}
                </p>
              </div>
            ) : null}

            <label className="flex items-start gap-2 rounded-2xl border border-[#DCE7FE] bg-[#FAFCFF] p-3">
              <input
                type="checkbox"
                checked={consentimento}
                onChange={(e) => setConsentimento(e.target.checked)}
                className="mt-0.5 h-4 w-4 accent-[#2948D8]"
              />
              <span className="text-[10px] font-bold leading-relaxed text-[#0D152E]/70">
                Li e aceito os Termos de Uso e a Política de Privacidade. Autorizo o tratamento dos meus dados conforme a LGPD.
              </span>
            </label>
            <div className="max-h-32 overflow-y-auto rounded-2xl border border-[#DCE7FE] bg-white p-3">
              {TERMOS_LGPD.map((paragrafo) => (
                <p key={paragrafo.slice(0, 24)} className="mb-2 text-[9px] leading-relaxed text-[#0D152E]/55 last:mb-0">
                  {paragrafo}
                </p>
              ))}
            </div>

            {erro ? <p className="rounded-xl bg-[#EF4444]/10 px-3 py-2 text-[10px] font-bold text-[#B42318]">{erro}</p> : null}

            <BotaoPrimario type="submit" disabled={enviando || !consentimento}>
              <UserPlus size={15} /> {enviando ? 'Criando conta...' : 'Criar conta com segurança'}
            </BotaoPrimario>
          </form>
        )}

        <div className="my-4 flex items-center gap-3">
          <span className="h-px flex-1 bg-[#DCE7FE]" />
          <span className="text-[9px] font-bold text-[#0D152E]/35">contas de demonstração</span>
          <span className="h-px flex-1 bg-[#DCE7FE]" />
        </div>

        <div className="grid grid-cols-1 gap-2">
          {CONTAS_DEMO.map((conta) => (
            <button
              key={conta.email}
              type="button"
              disabled={enviando}
              onClick={() => {
                setEmail(conta.email)
                setSenha('@Eco2026')
                entrar({ email: conta.email, senha: '@Eco2026' })
              }}
              className={`flex w-full items-center justify-between gap-2 rounded-2xl border px-3 py-2.5 text-[10px] font-extrabold disabled:opacity-50 ${conta.cor}`}
            >
              <span className="inline-flex items-center gap-1.5"><BadgeCheck size={13} /> {conta.rotulo}</span>
              <span className="opacity-60">@Eco2026</span>
            </button>
          ))}
        </div>

        <p className="mt-4 flex items-center justify-center gap-1.5 text-center text-[9px] text-[#0D152E]/40">
          <ShieldCheck size={12} /> JWT 24h • PBKDF2 • CPF mascarado • LGPD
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
