import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Leaf, LogOut } from 'lucide-react'
import {
  API_URL, LEI_REFERENCIA, STORAGE, api, baixarJson, baixarRemessa, calcularResumo,
  carregarFila, carregarJson, carregarSessao, dataCurta, estadoInicial, exportarCsv,
  formatarCpf, gerarId, limparToken, mascararCpf, porcentagem, reais, salvarJson,
  salvarToken, somenteDigitos, tokenAtual,
} from './lib.js'
import { Dock, PerfilSwitcher } from './components/base.jsx'
import HomeView from './components/HomeView.jsx'
import MapaView from './components/MapaView.jsx'
import CarteiraView from './components/CarteiraView.jsx'
import PerfilView from './components/PerfilView.jsx'
import FluxoDescarte from './components/FluxoDescarte.jsx'
import InstitucionalView from './components/InstitucionalView.jsx'
import {
  AdminResetModal, AuthModal, ComprovanteModal, MetaModal, VoucherModal,
} from './components/Modais.jsx'

function montarComprovanteLocal(descarte, sessao, totens) {
  const totem = totens.find((item) => item.codigo === descarte.totem_codigo || item.id === descarte.totem_id || item.codigo === descarte.totem_id)
  return {
    protocolo: descarte.protocolo || '—',
    nome: sessao?.nome || descarte.usuario_nome || 'Contribuinte',
    cpf: sessao?.cpf || descarte.cpf || '',
    totem: totem?.codigo || descarte.totem_codigo || '—',
    bairro: totem?.bairro || '—',
    itens: descarte.itens_detalhe || (descarte.categoria_item ? [{ categoria_item: descarte.categoria_item, quantidade: 1, peso_kg: descarte.peso_kg }] : []),
    peso_auditado_kg: descarte.peso_kg || 0,
    ecocoins_creditadas: descarte.ecocoins_gerados || 0,
    valor_iptu_reais: descarte.valor_iptu_reais || 0,
    emitido_em: descarte.criado_em || new Date().toISOString(),
    referencia_legal: LEI_REFERENCIA,
  }
}

function linhasCsvLocais(descartes, sessao) {
  return [
    ['protocolo', 'data_hora', 'cpf', 'usuario', 'totem', 'bairro', 'categoria', 'peso_kg', 'ecocoins', 'valor_iptu_reais', 'lei_referencia'],
    ...descartes.map((d) => [
      d.protocolo || '', dataCurta(d.criado_em), formatarCpf(d.cpf || sessao?.cpf || ''),
      sessao?.nome || 'Contribuinte', d.totem_codigo || '', '', d.categoria_item || '',
      d.peso_kg || 0, d.ecocoins_gerados || 0, d.valor_iptu_reais || 0, LEI_REFERENCIA,
    ]),
  ]
}

function mesclarAlerta(alertas, gerado) {
  if (!gerado) return alertas
  const chave = (a) => a.id || a.totem_id || a.totem_codigo
  const alvo = chave(gerado)
  const existe = alertas.some((a) => chave(a) === alvo || a.totem_codigo === gerado.totem_codigo)
  if (!existe) return [{ ...gerado, id: gerado.id || gerarId('alerta') }, ...alertas]
  return alertas.map((a) => (chave(a) === alvo || a.totem_codigo === gerado.totem_codigo ? { ...a, ...gerado } : a))
}

/* O perfil 'prefeitura' do backend é exibido como 'sefaz' no seletor da UI. */
const perfilParaUi = (perfilUsuario) =>
  perfilUsuario === 'prefeitura' ? 'sefaz' : (perfilUsuario || 'cidadao')
const perfilDoUsuario = (perfilUi) => (perfilUi === 'sefaz' ? 'prefeitura' : perfilUi)
const NOME_PORTAL = {
  cooperativa: 'Cooperativa',
  sefaz: 'Prefeitura & SEFAZ',
  prefeitura: 'Prefeitura & SEFAZ',
}

export default function App() {
  const [estado, setEstado] = useState(() => {
    const salvo = carregarJson(STORAGE.estado, null)
    return salvo && Array.isArray(salvo.totens) && salvo.totens.length ? salvo : estadoInicial()
  })
  const [fila, setFila] = useState(carregarFila)
  const [sessao, setSessao] = useState(carregarSessao)
  const [perfil, setPerfil] = useState(() => perfilParaUi(carregarSessao()?.perfil))
  const [view, setView] = useState('home')
  const [fluxo, setFluxo] = useState(null)
  const [auth, setAuth] = useState(null)
  const [metaAberta, setMetaAberta] = useState(false)
  const [adminAberto, setAdminAberto] = useState(false)
  const [voucherModal, setVoucherModal] = useState(null)
  const [comprovanteModal, setComprovanteModal] = useState(null)
  const [toast, setToast] = useState('')
  const [conectado, setConectado] = useState(API_URL ? 'conectando' : 'local')
  const [dadosInstitucionais, setDadosInstitucionais] = useState(null)
  const [carregandoInstitucional, setCarregandoInstitucional] = useState(false)

  const estadoRef = useRef(estado)
  const sessaoRef = useRef(sessao)
  const filaRef = useRef(fila)
  const toastTimer = useRef(null)
  const cliquesLogo = useRef(0)
  const timerLogo = useRef(null)
  const enviandoRef = useRef(false)
  estadoRef.current = estado
  sessaoRef.current = sessao
  filaRef.current = fila

  const resumo = useMemo(() => calcularResumo({ ...estado, usuario: sessao || estado.usuario }), [estado, sessao])
  const institucionalAtivo = perfil !== 'cidadao'
  const inicialPerfil = (sessao?.nome?.trim()?.[0] || 'V').toUpperCase()

  const avisar = useCallback((texto) => {
    setToast(texto)
    clearTimeout(toastTimer.current)
    toastTimer.current = setTimeout(() => setToast(''), 3800)
  }, [])

  /* Persistência local — funciona também sem rede. */
  useEffect(() => { salvarJson(STORAGE.estado, estado) }, [estado])
  useEffect(() => { salvarJson(STORAGE.fila, fila); filaRef.current = fila }, [fila])
  useEffect(() => {
    if (sessao) salvarJson(STORAGE.sessao, sessao)
    else localStorage.removeItem(STORAGE.sessao)
  }, [sessao])

  const esvaziarFila = useCallback(async () => {
    const pendentes = filaRef.current
    if (!pendentes.length || !API_URL) return
    const restantes = []
    for (const acao of pendentes) {
      const resposta = await api(acao.caminho, { method: acao.method || 'POST', body: acao.corpo })
      if (!resposta.ok) restantes.push(acao)
    }
    setFila(restantes)
  }, [])

  const enfileirar = useCallback((caminho, corpo, method = 'POST') => {
    setFila((anterior) => [...anterior, { caminho, corpo, method }])
  }, [])

  /* Hidratação do banco. Com sessão, traz apenas os dados daquele CPF. */
  useEffect(() => {
    let cancelado = false
    const carregar = async () => {
      if (!API_URL) {
        setConectado('local')
        return
      }
      const sessaoAtual = sessaoRef.current
      const sufixo = sessaoAtual?.id ? `?usuario_id=${encodeURIComponent(sessaoAtual.id)}` : ''
      const resposta = await api(`/api/dashboard${sufixo}`)
      if (cancelado) return
      if (!resposta.ok) {
        setConectado('offline')
        return
      }
      const dados = resposta.dados
      setEstado((anterior) => ({
        ...anterior,
        usuario: sessaoAtual ? { ...anterior.usuario, ...(dados.usuario || {}) } : anterior.usuario,
        totens: dados.totens?.length ? dados.totens : anterior.totens,
        descartes: sessaoAtual ? (dados.descartes || []) : anterior.descartes,
        alertas: dados.alertas || anterior.alertas,
        resgates: sessaoAtual ? (dados.resgates || []) : anterior.resgates,
      }))
      if (sessaoAtual && dados.usuario) setSessao((atual) => (atual ? { ...atual, ...dados.usuario } : atual))
      setConectado(dados.sincronizado ? 'online' : 'local')
      await esvaziarFila()
    }
    carregar()
    return () => { cancelado = true }
  }, [sessao?.id, esvaziarFila])

  const carregarInstitucional = useCallback(async () => {
    if (!API_URL) return
    setCarregandoInstitucional(true)
    const resposta = await api('/api/institucional')
    if (resposta.ok) setDadosInstitucionais(resposta.dados)
    setCarregandoInstitucional(false)
  }, [])

  useEffect(() => {
    if (institucionalAtivo) carregarInstitucional()
  }, [institucionalAtivo, perfil, carregarInstitucional])

  useEffect(() => {
    if (window.location.pathname.replace(/\/+$/, '') === '/admin-reset') setAdminAberto(true)
  }, [])

  const abrirAuth = useCallback((modo) => {
    setAuth({ mensagem: typeof modo === 'string' ? modo : '' })
  }, [])

  const trocarPerfil = useCallback((novoPerfil) => {
    const atual = sessaoRef.current
    if (novoPerfil !== 'cidadao') {
      if (!atual) {
        abrirAuth(`Entre com sua conta institucional para acessar o portal ${NOME_PORTAL[novoPerfil] || ''}.`)
        return
      }
      const perfilUsuario = perfilDoUsuario(novoPerfil)
      if ((atual.perfil || 'cidadao') !== perfilUsuario) {
        abrirAuth(
          `Sua conta (${atual.perfil || 'cidadao'}) não tem acesso ao portal ${NOME_PORTAL[novoPerfil] || ''}. `
          + 'Use as credenciais institucionais correspondentes.',
        )
        return
      }
    }
    setPerfil(novoPerfil)
    setFluxo(null)
    if (novoPerfil === 'cidadao') {
      setView('home')
      return
    }
    setView('institucional')
    carregarInstitucional()
  }, [abrirAuth, carregarInstitucional])

  const aplicarSessao = useCallback(async (usuario, token, mensagem) => {
    if (token) salvarToken(token)
    setSessao(usuario)
    setAuth(null)
    setPerfil(perfilParaUi(usuario?.perfil))
    const ehCidadao = (usuario?.perfil || 'cidadao') === 'cidadao'
    setView(ehCidadao ? 'home' : 'institucional')
    if (API_URL && ehCidadao) {
      const painel = await api('/api/dashboard')
      if (painel.ok) {
        setEstado((anterior) => ({
          ...anterior,
          usuario: { ...anterior.usuario, ...(painel.dados.usuario || {}) },
          totens: painel.dados.totens?.length ? painel.dados.totens : anterior.totens,
          descartes: painel.dados.descartes || [],
          alertas: painel.dados.alertas || anterior.alertas,
          resgates: painel.dados.resgates || [],
        }))
      }
    }
    if (API_URL && !ehCidadao) await carregarInstitucional()
    if (mensagem) avisar(mensagem)
  }, [avisar, carregarInstitucional])

  const loginAuth = useCallback(async ({ email, senha }) => {
    const identificador = String(email || '').trim()
    if (!identificador || !senha) return { erro: 'Informe e-mail (ou CPF) e senha.' }
    if (!API_URL) {
      const usuarioLocal = {
        id: gerarId('usuario'), nome: identificador.split('@')[0],
        email: identificador, cpf: '***.***.***-**', perfil: 'cidadao',
        ecocoins: 100, meta_iptu_reais: 100, criado_em: new Date().toISOString(),
      }
      setSessao(usuarioLocal)
      setEstado((anterior) => ({ ...anterior, usuario: usuarioLocal, descartes: [], resgates: [] }))
      setAuth(null)
      setPerfil('cidadao')
      setView('home')
      avisar('Modo local: sessão restrita a este dispositivo.')
      return { ok: true }
    }
    const resposta = await api('/api/auth/login', {
      method: 'POST',
      body: { email: identificador, senha },
      token: '',
    })
    if (!resposta.ok) return { erro: resposta.detail || 'E-mail/CPF ou senha incorretos.' }
    await aplicarSessao(
      resposta.dados.usuario,
      resposta.dados.access_token,
      resposta.dados.mensagem || 'Bem-vindo ao EcoCuiabá.',
    )
    return { ok: true }
  }, [aplicarSessao, avisar])

  const registrar = useCallback(async (dados) => {
    if (!API_URL) return { erro: 'O cadastro exige conexão com o servidor.' }
    const resposta = await api('/api/auth/register', {
      method: 'POST',
      body: dados,
      token: '',
    })
    if (!resposta.ok) {
      return { erro: resposta.detail || 'Não foi possível criar a conta. Confira os dados.' }
    }
    await aplicarSessao(
      resposta.dados.usuario,
      resposta.dados.access_token,
      resposta.dados.mensagem || 'Conta criada com sucesso.',
    )
    return { ok: true }
  }, [aplicarSessao])

  const sair = useCallback(() => {
    limparToken()
    setSessao(null)
    setPerfil('cidadao')
    setVoucherModal(null)
    setComprovanteModal(null)
    setEstado(estadoInicial())
    setView('home')
    avisar('Você saiu da conta.')
  }, [avisar])

  const exportarDadosLgpd = useCallback(async () => {
    if (!API_URL) {
      avisar('A exportação LGPD exige conexão com o servidor.')
      return
    }
    const resposta = await api('/api/lgpd/exportar')
    if (!resposta.ok) {
      avisar(resposta.detail || 'Não foi possível exportar seus dados.')
      return
    }
    baixarJson('ecocuiaba-meus-dados-lgpd.json', resposta.dados)
    avisar('Seus dados pessoais foram exportados em JSON.')
  }, [avisar])

  const anonimizarConta = useCallback(async () => {
    if (!API_URL) {
      avisar('A anonimização exige conexão com o servidor.')
      return
    }
    const resposta = await api('/api/lgpd/excluir-conta?confirmar=true', { method: 'DELETE' })
    if (!resposta.ok) {
      avisar(resposta.detail || 'Não foi possível anonimizar a conta.')
      return
    }
    limparToken()
    setSessao(null)
    setPerfil('cidadao')
    setVoucherModal(null)
    setComprovanteModal(null)
    setEstado(estadoInicial())
    setView('home')
    avisar('Conta anonimizada. Registros contábeis preservados sem dados pessoais.')
  }, [avisar])

  const salvarMeta = useCallback(async (valor) => {
    const meta = Number(valor)
    if (!(meta > 0)) return
    const atual = sessaoRef.current
    setSessao((anterior) => (anterior ? { ...anterior, meta_iptu_reais: meta } : anterior))
    setEstado((anterior) => ({ ...anterior, usuario: { ...anterior.usuario, meta_iptu_reais: meta } }))
    setMetaAberta(false)
    if (atual?.id && API_URL) {
      const resposta = await api(`/api/usuarios/${encodeURIComponent(atual.id)}`, {
        method: 'PATCH', body: { meta_iptu_reais: meta },
      })
      if (resposta.ok) {
        setSessao(resposta.dados.usuario)
        avisar('Meta atualizada no seu perfil.')
      } else {
        enfileirar(`/api/usuarios/${atual.id}`, { meta_iptu_reais: meta }, 'PATCH')
        avisar('Meta salva no dispositivo; sincronização pendente.')
      }
    } else {
      avisar('Meta atualizada.')
    }
  }, [avisar, enfileirar])

  const abrirFluxo = useCallback((totem) => {
    if (!sessaoRef.current) {
      abrirAuth('Entre com seu CPF para registrar o descarte e receber o crédito no IPTU.')
      return
    }
    setPerfil('cidadao')
    setFluxo({
      step: 1,
      totemId: totem?.codigo || totem?.id || estadoRef.current.totens[0]?.codigo || 'TOT-01',
      itens: [],
      modo: 'exibir',
      resultado: null,
    })
  }, [abrirAuth])

  const concluirDescarte = useCallback(async (fluxoAtual) => {
    if (enviandoRef.current) return
    enviandoRef.current = true
    const atual = estadoRef.current
    const usuarioAtual = sessaoRef.current
    const totem = atual.totens.find((t) => t.codigo === fluxoAtual.totemId || t.id === fluxoAtual.totemId) || atual.totens[0]
    const itens = (fluxoAtual.itens || []).map((item) => {
      const categoria = item.categoriaIndex
      const nome = ['Smartphone/Tablet', 'Notebook/Placa-mãe', 'Cabos/Roteador', 'Monitor/Eletroportátil'][categoria] || 'Eletrônico'
      const pesoItem = Number(item.pesoPersonalizado) > 0 ? Number(item.pesoPersonalizado) : [0.4, 1.8, 1.2, 2.5][categoria] || 0.4
      return { categoria_item: nome, quantidade: Number(item.quantidade) || 1, peso_kg: Number(pesoItem.toFixed(3)) }
    })
    const peso = Number(itens.reduce((soma, item) => soma + item.peso_kg * item.quantidade, 0).toFixed(2))
    const coins = Math.round(peso * 200)
    const credito = Number((peso * 10).toFixed(2))
    const agora = new Date().toISOString()
    const protocoloLocal = `PROTO-${new Date().getFullYear()}-${Date.now().toString().slice(-5)}`

    const registroLocal = {
      id: gerarId('descarte'), protocolo: protocoloLocal,
      categoria_item: itens.map((i) => `${i.quantidade}x ${i.categoria_item}`).join(' + '),
      peso_kg: peso, ecocoins_gerados: coins, valor_iptu_reais: credito,
      criado_em: agora, totem_id: totem?.id || totem?.codigo, totem_codigo: totem?.codigo,
      usuario_id: usuarioAtual?.id, itens_detalhe: itens, sincronizado_offline: false,
    }
    const pesoNovo = Number(((Number(totem?.peso_atual_kg) || 0) + peso).toFixed(2))
    const pct = Number(((pesoNovo / (Number(totem?.capacidade_max_kg) || 50)) * 100).toFixed(0))
    const alertaLocal = pct >= 80 ? {
      id: gerarId('alerta'), totem_id: totem?.codigo, totem_codigo: totem?.codigo,
      status: 'PENDENTE', percentual_lotacao: pct, peso_coletar_kg: pesoNovo, criado_em: agora,
    } : null

    setEstado((anterior) => ({
      ...anterior,
      descartes: [registroLocal, ...anterior.descartes],
      totens: anterior.totens.map((t) => (t.codigo === totem?.codigo ? { ...t, peso_atual_kg: pesoNovo } : t)),
      alertas: mesclarAlerta(anterior.alertas, alertaLocal),
      usuario: { ...anterior.usuario, ecocoins: (Number(anterior.usuario.ecocoins) || 0) + coins },
    }))
    setSessao((anterior) => (anterior ? { ...anterior, ecocoins: (Number(anterior.ecocoins) || 0) + coins } : anterior))

    const corpo = {
      totem_id: fluxoAtual.totemId,
      usuario_id: usuarioAtual?.id,
      itens,
      sensor_indutivo_ok: true,
      camera_circuitos_ok: true,
      modo_offline_sync: false,
    }
    const resposta = await api('/api/descartar', { method: 'POST', body: corpo })
    let resultado = {
      protocolo: protocoloLocal,
      coins,
      reais: credito,
      comprovante: montarComprovanteLocal(registroLocal, usuarioAtual, atual.totens),
    }

    if (resposta.ok) {
      const dados = resposta.dados
      resultado = {
        protocolo: dados.protocolo || protocoloLocal,
        coins: dados.ecocoins_gerados ?? coins,
        reais: dados.valor_iptu_reais ?? credito,
        comprovante: dados.comprovante || resultado.comprovante,
      }
      setEstado((anterior) => ({
        ...anterior,
        descartes: anterior.descartes.map((d) => (d.id === registroLocal.id ? { ...d, ...(dados.descarte || {}), protocolo: dados.protocolo || d.protocolo, comprovante: dados.comprovante } : d)),
        totens: anterior.totens.map((t) => (t.codigo === totem?.codigo ? { ...t, ...(dados.totem || {}), peso_atual_kg: dados.totem?.peso_atual_kg ?? pesoNovo } : t)),
        alertas: mesclarAlerta(anterior.alertas, dados.alerta_gerado),
        usuario: { ...anterior.usuario, ...(dados.usuario || {}) },
      }))
      if (dados.usuario) setSessao((anterior) => (anterior ? { ...anterior, ...dados.usuario } : anterior))
      avisar(`Descarte registrado — protocolo ${resultado.protocolo}.`)
    } else {
      enfileirar('/api/descartar', corpo, 'POST')
      setConectado('offline')
      avisar('Sem conexão com o banco. O descarte ficou na fila de sincronização.')
    }

    setFluxo((anterior) => (anterior ? { ...anterior, step: 4, resultado } : anterior))
    enviandoRef.current = false
  }, [avisar, enfileirar])

  const resgatar = useCallback(async (recompensa) => {
    const usuarioAtual = sessaoRef.current
    if (!usuarioAtual) {
      abrirAuth('Entre com seu CPF para trocar seus EcoCoins.')
      return
    }
    if ((Number(usuarioAtual.ecocoins) || 0) < recompensa.custo) {
      avisar('Saldo insuficiente para este voucher.')
      return
    }
    const codigo = `VOUCH-${new Date().getFullYear()}-${Math.random().toString(36).slice(2, 8).toUpperCase()}`
    const local = {
      id: gerarId('resgate'), item: recompensa.nome, custo_ecocoins: recompensa.custo,
      codigo, codigo_voucher: codigo, status: 'VALIDO',
      criado_em: new Date().toISOString(), usuario_id: usuarioAtual.id,
    }
    setEstado((anterior) => ({
      ...anterior,
      resgates: [local, ...anterior.resgates],
      usuario: { ...anterior.usuario, ecocoins: (Number(anterior.usuario.ecocoins) || 0) - recompensa.custo },
    }))
    setSessao((anterior) => (anterior ? { ...anterior, ecocoins: (Number(anterior.ecocoins) || 0) - recompensa.custo } : anterior))
    setVoucherModal(local)

    if (!API_URL) {
      avisar('Voucher gerado neste dispositivo.')
      return
    }
    const resposta = await api('/api/resgatar', {
      method: 'POST',
      body: { item: recompensa.nome, custo_ecocoins: recompensa.custo, usuario_id: usuarioAtual.id },
    })
    if (resposta.ok) {
      const voucher = resposta.dados.voucher || resposta.dados.resgate
      setEstado((anterior) => ({
        ...anterior,
        resgates: anterior.resgates.map((r) => (r.id === local.id ? { ...r, ...(resposta.dados.resgate || {}), ...(voucher || {}) } : r)),
        usuario: { ...anterior.usuario, ...(resposta.dados.usuario || {}) },
      }))
      if (resposta.dados.usuario) setSessao((anterior) => (anterior ? { ...anterior, ...resposta.dados.usuario } : anterior))
      setVoucherModal((anterior) => ({ ...anterior, ...(voucher || {}) }))
      avisar('Voucher ativo — QR Code disponível na carteira.')
    } else {
      enfileirar('/api/resgatar', { item: recompensa.nome, custo_ecocoins: recompensa.custo, usuario_id: usuarioAtual.id }, 'POST')
      avisar('Voucher salvo na fila de sincronização.')
    }
  }, [abrirAuth, avisar, enfileirar])

  const abrirComprovante = useCallback(async (descarte) => {
    const protocolo = descarte?.protocolo
    if (protocolo && API_URL) {
      const resposta = await api(`/api/comprovantes/${encodeURIComponent(protocolo)}`)
      if (resposta.ok && resposta.dados.comprovante) {
        setComprovanteModal(resposta.dados.comprovante)
        return
      }
    }
    setComprovanteModal(montarComprovanteLocal(descarte || {}, sessaoRef.current, estadoRef.current.totens))
  }, [])

  const acionarAlerta = useCallback(async (alerta, status) => {
    if (!API_URL) {
      avisar('API indisponível para atualizar o chamado.')
      return
    }
    const resposta = await api(`/api/cooperativa/alertas/${encodeURIComponent(alerta.id)}`, { method: 'PATCH', body: { status } })
    if (!resposta.ok) {
      avisar('Não foi possível atualizar o chamado.')
      return
    }
    if (status === 'CONCLUIDO') {
      const codigo = alerta.totem_codigo || (estadoRef.current.totens.find((t) => t.id === alerta.totem_id)?.codigo)
      setEstado((anterior) => ({
        ...anterior,
        totens: anterior.totens.map((t) => (t.codigo === codigo ? { ...t, peso_atual_kg: 0 } : t)),
        alertas: anterior.alertas.map((a) => (a.id === alerta.id ? { ...a, status: 'CONCLUIDO' } : a)),
      }))
      if (resposta.dados.mtr?.codigo) avisar(`MTR ${resposta.dados.mtr.codigo} emitido com sucesso.`)
      else avisar('Coleta concluída e MTR emitido.')
    } else {
      setEstado((anterior) => ({
        ...anterior,
        alertas: anterior.alertas.map((a) => (a.id === alerta.id ? { ...a, status } : a)),
      }))
      avisar('Rota aceita pelo operador.')
    }
    carregarInstitucional()
  }, [avisar, carregarInstitucional])

  const alterarStatusTotem = useCallback(async (totem, online) => {
    if (!API_URL) {
      avisar('API indisponível para alterar o status.')
      return
    }
    const resposta = await api(`/api/totens/${encodeURIComponent(totem.id || totem.codigo)}/status`, {
      method: 'PATCH', body: { online },
    })
    if (resposta.ok) {
      const atualizado = resposta.dados.totem
      setEstado((anterior) => ({
        ...anterior,
        totens: anterior.totens.map((t) => (t.id === totem.id || t.codigo === totem.codigo ? { ...t, ...atualizado } : t)),
      }))
      avisar(online ? `${totem.codigo} voltou à operação.` : `${totem.codigo} em manutenção.`)
      carregarInstitucional()
    } else {
      avisar('Não foi possível alterar o status do totem.')
    }
  }, [avisar, carregarInstitucional])

  const exportarRemessa = useCallback(async (filtros = {}) => {
    const perfilUsuario = sessaoRef.current?.perfil
    if (perfilUsuario === 'cooperativa') {
      avisar('A Cooperativa não tem acesso às remessas tributárias da SEFAZ.')
      return
    }
    const cpf = filtros.cpf || ''
    const totem = filtros.totem || ''
    const params = { ...(cpf ? { cpf } : {}), ...(totem ? { totem } : {}) }
    // A remessa oficial só é emitida pela Prefeitura/SEFAZ; o cidadão baixa
    // os próprios créditos em CSV gerado localmente.
    if (perfilUsuario === 'prefeitura') {
      const remota = await baixarRemessa(params)
      if (remota) {
        avisar('Remessa SEFAZ exportada em CSV e registrada na auditoria.')
        return
      }
    }
    const digitos = somenteDigitos(cpf)
    const linhas = linhasCsvLocais(
      estadoRef.current.descartes.filter((d) =>
        (!digitos || String(d.cpf || sessaoRef.current?.cpf || '').replace(/\D/g, '').includes(digits)) &&
        (!totem || String(d.totem_codigo || '').toUpperCase().includes(totem.toUpperCase()))
      ),
      sessaoRef.current,
    )
    exportarCsv('remessa-sefaz-ecocuiaba.csv', linhas)
    avisar('Remessa SEFAZ gerada localmente.')
  }, [avisar])

  const fecharAdmin = useCallback(() => {
    setAdminAberto(false)
    if (window.location.pathname.replace(/\/+$/, '') === '/admin-reset') {
      window.history.replaceState({}, '', '/')
    }
  }, [])

  const restaurarEstado = useCallback(async () => {
    localStorage.removeItem(STORAGE.estado)
    localStorage.removeItem(STORAGE.fila)
    localStorage.removeItem(STORAGE.sessao)
    limparToken()
    setFila([])
    setSessao(null)
    setPerfil('cidadao')
    setDadosInstitucionais(null)
    setEstado(estadoInicial())
    setFluxo(null)
    setVoucherModal(null)
    setComprovanteModal(null)
    fecharAdmin()
    if (API_URL) {
      const resposta = await api('/api/reset', { method: 'POST', token: '' })
      if (resposta.ok && resposta.dados?.dashboard) {
        setEstado((anterior) => ({
          ...anterior,
          usuario: { ...anterior.usuario, ...(resposta.dados.dashboard.usuario || {}) },
          totens: resposta.dados.dashboard.totens || anterior.totens,
          descartes: resposta.dados.dashboard.descartes || [],
          alertas: resposta.dados.dashboard.alertas || [],
          resgates: resposta.dados.dashboard.resgates || [],
        }))
      }
    }
    avisar('Estado base restaurado.')
  }, [avisar, fecharAdmin])

  const registrarCliqueLogo = () => {
    cliquesLogo.current += 1
    clearTimeout(timerLogo.current)
    timerLogo.current = setTimeout(() => { cliquesLogo.current = 0 }, 3000)
    if (cliquesLogo.current >= 5) {
      cliquesLogo.current = 0
      setAdminAberto(true)
    }
  }

  return (
    <div className="min-h-screen bg-white text-[#0D152E]">
      <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/95 backdrop-blur">
        <div className="mx-auto flex w-full max-w-[1440px] items-center justify-between gap-4 px-4 py-3 md:h-16 md:px-8 md:py-0">
          <button
            type="button"
            onClick={registrarCliqueLogo}
            aria-label="EcoCuiabá"
            className="flex shrink-0 items-center gap-2"
          >
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#2948D8] text-white shadow-md shadow-[#2948D8]/25">
              <Leaf size={17} strokeWidth={2.5} />
            </span>
            <span className="shrink-0 text-[14px] font-extrabold tracking-tight text-[#0D152E]">EcoCuiabá</span>
          </button>

          {!institucionalAtivo ? (
            <nav className="no-scrollbar hidden min-w-0 flex-1 items-center gap-1 overflow-x-auto md:flex lg:justify-center" aria-label="Navegação principal">
              {[
                { id: 'home', label: 'Início', acao: () => setView('home') },
                { id: 'mapa', label: 'Mapa', acao: () => setView('mapa') },
                { id: 'descartar', label: 'Descartar', acao: () => abrirFluxo() },
                { id: 'carteira', label: 'Carteira', acao: () => setView('carteira') },
                { id: 'perfil', label: 'Perfil', acao: () => setView('perfil') },
              ].map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={item.acao}
                  className={`shrink-0 rounded-full px-2.5 py-2 text-[11px] font-bold transition lg:px-3.5 lg:text-[12px] ${
                    view === item.id
                      ? 'bg-blue-50 font-bold text-[#2948D8]'
                      : 'text-slate-500 hover:bg-slate-50 hover:text-[#0D152E]'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </nav>
          ) : null}

          <div className="flex shrink-0 items-center gap-3">
            <PerfilSwitcher perfil={perfil} onChange={trocarPerfil} sessaoPerfil={sessao?.perfil || 'cidadao'} />
            {!institucionalAtivo ? (
              <button
                type="button"
                onClick={() => (sessao ? setView('perfil') : abrirAuth())}
                aria-label={sessao ? 'Meu perfil' : 'Entrar'}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#0D152E] text-[11px] font-extrabold text-white"
              >
                {inicialPerfil}
              </button>
            ) : sessao ? (
              <button
                type="button"
                onClick={sair}
                aria-label="Sair desta conta institucional"
                title={`Sair da conta de ${sessao.nome}`}
                className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-[#DCE7FE] bg-white px-3 py-1.5 text-[10px] font-extrabold text-[#0D152E]/60 transition hover:border-[#2948D8]/40 hover:text-[#2948D8]"
              >
                <LogOut size={12} className="h-3.5 w-3.5 shrink-0" /> Sair
              </button>
            ) : null}
          </div>
        </div>
      </header>

      <div className={institucionalAtivo ? 'mx-auto w-full max-w-[1440px] px-4 pb-16 md:px-8' : 'mx-auto w-full max-w-[1440px] px-4 pb-32 pt-5 md:px-8 md:pb-12 md:pt-6'}>
        <main className={institucionalAtivo ? 'px-4 pt-5' : ''}>
          {institucionalAtivo ? (
            <InstitucionalView
              dados={dadosInstitucionais}
              loading={carregandoInstitucional}
              perfilOperador={perfilDoUsuario(perfil)}
              onAtualizar={carregarInstitucional}
              onAlerta={acionarAlerta}
              onStatusTotem={alterarStatusTotem}
              onExportar={exportarRemessa}
            />
          ) : (
            <>
              {view === 'home' ? (
                <HomeView
                  sessao={sessao}
                  estado={estado}
                  resumo={resumo}
                  conectado={conectado}
                  onDescarte={abrirFluxo}
                  onMapa={() => setView('mapa')}
                  onCarteira={() => setView('carteira')}
                  onLogin={abrirAuth}
                  onEditarMeta={() => setMetaAberta(true)}
                  onPerfil={() => setView('perfil')}
                />
              ) : null}
              {view === 'mapa' ? <MapaView totens={estado.totens} onDescarte={abrirFluxo} /> : null}
              {view === 'carteira' ? (
                <CarteiraView
                  sessao={sessao}
                  estado={estado}
                  onResgatar={resgatar}
                  onVerComprovante={abrirComprovante}
                  onVerVoucher={setVoucherModal}
                  onLogin={abrirAuth}
                />
              ) : null}
              {view === 'perfil' ? (
                <PerfilView
                  sessao={sessao}
                  resumo={resumo}
                  onSalvarMeta={salvarMeta}
                  onSair={sair}
                  onLogin={abrirAuth}
                  onExportar={exportarRemessa}
                  onExportarLgpd={exportarDadosLgpd}
                  onAnonimizar={anonimizarConta}
                />
              ) : null}
            </>
          )}
        </main>
      </div>

      {!institucionalAtivo ? (
        <Dock view={view} setView={setView} onDescarte={() => abrirFluxo()} />
      ) : null}

      {fluxo ? (
        <FluxoDescarte
          fluxo={fluxo}
          setFluxo={setFluxo}
          totens={estado.totens}
          usuario={sessao}
          onConcluir={concluirDescarte}
          onFechar={() => {}}
          onToast={avisar}
        />
      ) : null}

      <AuthModal
        aberto={Boolean(auth)}
        onFechar={() => setAuth(null)}
        onLogin={loginAuth}
        onRegistrar={registrar}
        mensagem={auth?.mensagem || ''}
      />
      <MetaModal aberto={metaAberta} onFechar={() => setMetaAberta(false)} metaAtual={sessao?.meta_iptu_reais || 100} onSalvar={salvarMeta} />
      <VoucherModal voucher={voucherModal} onFechar={() => setVoucherModal(null)} onCopiar={() => avisar('Código do voucher copiado.')} />
      <ComprovanteModal comprovante={comprovanteModal} onFechar={() => setComprovanteModal(null)} onCopiar={() => avisar('Protocolo copiado.')} />
      <AdminResetModal aberto={adminAberto} onFechar={fecharAdmin} onRestaurar={restaurarEstado} />

      {toast ? (
        <div className="fixed left-1/2 top-4 z-[80] w-[calc(100%-32px)] max-w-sm -translate-x-1/2 rounded-2xl bg-[#0D152E] px-4 py-3 text-center text-[10px] font-bold text-white shadow-2xl">
          {toast}
        </div>
      ) : null}
    </div>
  )
}
