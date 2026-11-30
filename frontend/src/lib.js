export const API_URL = (import.meta.env.VITE_API_URL || '').trim().replace(/\/+$/, '')

export const LEI_REFERENCIA = 'Lei Complementar nº 515/2022 — IPTU Sustentável'

export const CORES = {
  navy: '#0D152E',
  royal: '#2948D8',
  royalHover: '#1E3BB8',
  cornflower: '#4F7CF6',
  ice: '#EAF1FF',
  iceBorder: '#DCE7FE',
  verde: '#10B981',
  laranja: '#E59838',
  vermelho: '#EF4444',
  ouro: '#F5B82E',
  ouroBorda: '#D99B16',
}

export const STORAGE = {
  estado: 'ecocuiaba.estado.v2',
  fila: 'ecocuiaba.fila.v2',
  sessao: 'ecocuiaba.sessao.v2',
  token: 'ecocuiaba.token.v2',
}

export const CPFS_SEED = ['12345678900', '23456789011', '34567890122']

export const PERFIS = [
  { id: 'cidadao', label: 'Cidadão', descricao: 'Descarte, EcoCoins e desconto no IPTU' },
  { id: 'cooperativa', label: 'Cooperativa', descricao: 'Logística reversa e chamados de coleta' },
  { id: 'prefeitura', label: 'Prefeitura & SEFAZ', descricao: 'Auditoria tributária e remessas' },
]

export const TERMOS_LGPD = [
  'Ao criar sua conta, você autoriza o EcoCuiabá a tratar seus dados pessoais (nome, CPF, e-mail, telefone e bairro) para registrar descartes de lixo eletrônico, creditar EcoCoins, calcular o desconto no IPTU Sustentável (LC nº 515/2022) e emitir comprovantes.',
  'Seu CPF é armazenado de forma protegida: exibimos apenas a máscara (***.***.***-XX), mantemos um hash irreversível para deduplicação e uma versão criptografada para auditoria. A senha é guardada com PBKDF2-HMAC-SHA256 e salt individual — nunca em texto puro.',
  'A Cooperativa Cuiabá Verde recebe apenas dados operacionais dos totens e chamados de coleta. Ela não tem acesso ao seu nome ou CPF. A Prefeitura de Cuiabá/SEFAZ acessa os créditos tributários e registra em log cada exportação de CSV.',
  'Você pode, a qualquer momento, exportar todos os seus dados em JSON ou solicitar a anonimização da conta. A anonimização remove nome, e-mail, CPF, telefone e senha; os registros contábeis e de auditoria são preservados sem identificação pessoal, conforme o art. 18 da LGPD (Lei nº 13.709/2018).',
  'Base legal: execução de política pública de sustentabilidade e consentimento do titular. Encarregado de dados: dpo@ecocuiaba.mt.gov.br. Você pode revogar o consentimento excluindo a conta na Central de Privacidade do seu perfil.',
]

export function validarCpf(valor) {
  const digitos = somenteDigitos(valor)
  if (CPFS_SEED.includes(digitos)) return true
  if (digitos.length !== 11 || /^(\d)\1{10}$/.test(digitos)) return false
  for (const posicao of [9, 10]) {
    let soma = 0
    for (let indice = 0; indice < posicao; indice += 1) {
      soma += Number(digitos[indice]) * ((posicao + 1) - indice)
    }
    let digito = (soma * 10) % 11
    if (digito === 10) digito = 0
    if (digito !== Number(digitos[posicao])) return false
  }
  return true
}

export function forcaSenha(senha) {
  const texto = String(senha || '')
  let pontos = 0
  if (texto.length >= 8) pontos += 1
  if (texto.length >= 12) pontos += 1
  if (/[A-Z]/.test(texto) && /[a-z]/.test(texto)) pontos += 1
  if (/\d/.test(texto)) pontos += 1
  if (/[^A-Za-z0-9]/.test(texto)) pontos += 1
  const score = Math.min(4, pontos)
  const rotulos = ['Muito fraca', 'Fraca', 'Média', 'Forte', 'Muito forte']
  const cores = ['#EF4444', '#EF4444', '#E59838', '#10B981', '#087F5B']
  return { score, label: rotulos[score], cor: cores[score] }
}

export function mascararCpf(valor) {
  const digitos = somenteDigitos(valor)
  return digitos.length === 11 ? `***.***.***-${digitos.slice(-2)}` : '***.***.***-**'
}

export function tokenAtual() {
  try {
    return localStorage.getItem(STORAGE.token) || ''
  } catch {
    return ''
  }
}

export function salvarToken(token) {
  try {
    if (token) localStorage.setItem(STORAGE.token, token)
    else localStorage.removeItem(STORAGE.token)
  } catch { /* armazenamento indisponível */ }
}

export function limparToken() {
  salvarToken('')
}

export const TOTENS_BASE = [
  {
    codigo: 'TOT-01', nome: 'Totem Ganha Tempo Centro', bairro: 'Centro Sul',
    endereco: 'Praça da República, 315 — Centro, Cuiabá-MT',
    horario: 'Seg–Sex, 08h–18h',
    distancia_km: 1.9, capacidade_max_kg: 50, peso_atual_kg: 38.5,
    lat: -15.6010, lng: -56.0990, pos_x: 58, pos_y: 30, online: true,
  },
  {
    codigo: 'TOT-02', nome: 'Totem Rodoviária', bairro: 'Rodoviária Parque',
    endereco: 'Av. Cavalcante Nunes, 500 — Rodoviária, Cuiabá-MT',
    horario: 'Todos os dias, 06h–22h',
    distancia_km: 2.0, capacidade_max_kg: 50, peso_atual_kg: 34.0,
    lat: -15.6090, lng: -56.1030, pos_x: 34, pos_y: 62, online: true,
  },
  {
    codigo: 'TOT-03', nome: 'Totem UFMT', bairro: 'Boa Esperança',
    endereco: 'Av. Fernando Corrêa da Costa, 2367 — Boa Esperança, Cuiabá-MT',
    horario: 'Seg–Sex, 07h–19h',
    distancia_km: 2.4, capacidade_max_kg: 50, peso_atual_kg: 31.0,
    lat: -15.6060, lng: -56.0960, pos_x: 68, pos_y: 54, online: true,
  },
  {
    codigo: 'TOT-04', nome: 'Totem Pantanal Shopping', bairro: 'Jardim Aclimação',
    endereco: 'Av. Isaac Póvoas, 500 — Jardim Aclimação, Cuiabá-MT',
    horario: 'Todos os dias, 10h–22h',
    distancia_km: 2.5, capacidade_max_kg: 50, peso_atual_kg: 12.0,
    lat: -15.5770, lng: -56.1000, pos_x: 48, pos_y: 42, online: true,
  },
  {
    codigo: 'TOT-05', nome: 'Totem Parque Mãe Bonifácia', bairro: 'Duque de Caxias',
    endereco: 'Rua 13 de Outubro, s/n — Duque de Caxias, Cuiabá-MT',
    horario: 'Todos os dias, 08h–18h',
    distancia_km: 2.9, capacidade_max_kg: 50, peso_atual_kg: 17.0,
    lat: -15.5740, lng: -56.0970, pos_x: 72, pos_y: 26, online: true,
  },
  {
    codigo: 'TOT-06', nome: 'Totem UNIC Beira Rio', bairro: 'Beira Rio',
    endereco: 'Av. Fernando Corrêa da Costa, 1195 — Beira Rio, Cuiabá-MT',
    horario: 'Seg–Sex, 08h–20h',
    distancia_km: 3.1, capacidade_max_kg: 50, peso_atual_kg: 27.0,
    lat: -15.5890, lng: -56.1010, pos_x: 26, pos_y: 34, online: true,
  },
  {
    codigo: 'TOT-07', nome: 'Totem CPA / Morada do Ouro', bairro: 'CPA II',
    endereco: 'Av. Jornalista Manoel de Menezes, 1300 — CPA II, Cuiabá-MT',
    horario: 'Seg–Sáb, 08h–18h',
    distancia_km: 4.8, capacidade_max_kg: 50, peso_atual_kg: 42.0,
    lat: -15.6150, lng: -56.1050, pos_x: 80, pos_y: 70, online: true,
  },
  {
    codigo: 'TOT-08', nome: 'Totem Parque das Águas', bairro: 'Centro Político',
    endereco: 'Av. República do Líbano, s/n — Centro Político, Cuiabá-MT',
    horario: 'Todos os dias, 08h–18h',
    distancia_km: 4.2, capacidade_max_kg: 50, peso_atual_kg: 21.0,
    lat: -15.5980, lng: -56.1010, pos_x: 42, pos_y: 20, online: false,
  },
  {
    codigo: 'TOT-09', nome: 'Totem Orla do Porto', bairro: 'Porto',
    endereco: 'Av. Getúlio Vargas, 800 — Porto, Cuiabá-MT',
    horario: 'Todos os dias, 06h–20h',
    distancia_km: 3.6, capacidade_max_kg: 50, peso_atual_kg: 6.0,
    lat: -15.6040, lng: -56.1100, pos_x: 20, pos_y: 76, online: true,
  },
  {
    codigo: 'TOT-10', nome: 'Totem Coxipó', bairro: 'Coxipó',
    endereco: 'Av. Presidente Castelo Branco, 3200 — Coxipó, Cuiabá-MT',
    horario: 'Seg–Sex, 08h–17h',
    distancia_km: 5.4, capacidade_max_kg: 50, peso_atual_kg: 9.0,
    lat: -15.6320, lng: -56.0900, pos_x: 60, pos_y: 86, online: true,
  },
]

export const MARCOS_MAPA = [
  { nome: 'Rio Cuiabá', lat: -15.6010, lng: -56.0810, tipo: 'rio' },
  { nome: 'Av. Fernando Corrêa', lat: -15.5995, lng: -56.1060, tipo: 'avenida' },
  { nome: 'Av. do CPA', lat: -15.6145, lng: -56.1045, tipo: 'avenida' },
  { nome: 'UFMT', lat: -15.6060, lng: -56.0960, tipo: 'ensino' },
  { nome: 'UNIC Beira Rio', lat: -15.5890, lng: -56.1010, tipo: 'ensino' },
  { nome: 'Parque Mãe Bonifácia', lat: -15.5740, lng: -56.0970, tipo: 'parque' },
  { nome: 'Pantanal Shopping', lat: -15.5770, lng: -56.1000, tipo: 'comercio' },
  { nome: 'Ganha Tempo Centro', lat: -15.5989, lng: -56.0949, tipo: 'servico' },
  { nome: 'Rodoviária', lat: -15.6098, lng: -56.0844, tipo: 'servico' },
  { nome: 'Parque das Águas', lat: -15.6220, lng: -56.0930, tipo: 'parque' },
  { nome: 'Orla do Porto', lat: -15.6042, lng: -56.0874, tipo: 'parque' },
  { nome: 'Coxipó', lat: -15.6320, lng: -56.0900, tipo: 'bairro' },
]

const AGORA = Date.now()
const diasAtras = (dias) => new Date(AGORA - dias * 86400000).toISOString()

export const DESCARTES_BASE = [
  {
    id: 'descarte-base-1', protocolo: 'PROTO-2026-0001',
    categoria_item: 'Monitor/Eletroportátil', peso_kg: 2.5,
    ecocoins_gerados: 500, valor_iptu_reais: 25, criado_em: diasAtras(12),
    totem_id: 'TOT-01', totem_codigo: 'TOT-01', sincronizado_offline: false,
  },
  {
    id: 'descarte-base-2', protocolo: 'PROTO-2026-0002',
    categoria_item: 'Notebook/Placa-mãe', peso_kg: 1.8,
    ecocoins_gerados: 360, valor_iptu_reais: 18, criado_em: diasAtras(8),
    totem_id: 'TOT-03', totem_codigo: 'TOT-03', sincronizado_offline: false,
  },
  {
    id: 'descarte-base-3', protocolo: 'PROTO-2026-0003',
    categoria_item: 'Cabos/Roteador', peso_kg: 1.2,
    ecocoins_gerados: 240, valor_iptu_reais: 12, criado_em: diasAtras(4),
    totem_id: 'TOT-04', totem_codigo: 'TOT-04', sincronizado_offline: true,
  },
  {
    id: 'descarte-base-4', protocolo: 'PROTO-2026-0004',
    categoria_item: 'Smartphone/Tablet', peso_kg: 0.7,
    ecocoins_gerados: 140, valor_iptu_reais: 7, criado_em: diasAtras(2),
    totem_id: 'TOT-05', totem_codigo: 'TOT-05', sincronizado_offline: false,
  },
]

export const CATEGORIAS = [
  { nome: 'Smartphone/Tablet', peso: 0.4, descricao: 'Aparelhos e tablets', icon: 'phone' },
  { nome: 'Notebook/Placa-mãe', peso: 1.8, descricao: 'Computadores e placas', icon: 'laptop' },
  { nome: 'Cabos/Roteador', peso: 1.2, descricao: 'Cabos, roteadores e acessórios', icon: 'cable' },
  { nome: 'Monitor/Eletroportátil', peso: 2.5, descricao: 'Monitores e pequenos eletros', icon: 'monitor' },
]

export const RECOMPENSAS = [
  { nome: 'Muda de Árvore Nativa', descricao: 'Horto Florestal Cuiabá', custo: 100, icon: 'tree' },
  { nome: 'Ingresso Cultural', descricao: 'Teatro Zulmira Canavarros', custo: 250, icon: 'ticket' },
  { nome: 'Crédito Transporte Público Cuiabá', descricao: 'Cartão transporte', custo: 120, icon: 'bus' },
]

export function clonar(valor) {
  return JSON.parse(JSON.stringify(valor))
}

export function estadoInicial() {
  return {
    usuario: {
      id: 'maria-exemplo',
      nome: 'Maria Silva',
      email: 'maria@ecocuiaba.mt.gov.br',
      cpf: '123.456.789-00',
      cpf_mascarado: '***.***.***-00',
      perfil: 'cidadao',
      consentimento_lgpd: true,
      ecocoins: 1240,
      meta_iptu_reais: 100,
      criado_em: diasAtras(30),
    },
    totens: clonar(TOTENS_BASE),
    descartes: clonar(DESCARTES_BASE),
    alertas: [{ id: 'alerta-base-1', totem_id: 'TOT-07', status: 'PENDENTE', percentual_lotacao: 84, peso_coletar_kg: 42, criado_em: diasAtras(1) }],
    resgates: [],
  }
}

export function porcentagem(totem) {
  if (!totem) return 0
  const valor = Number(totem.percentual_lotacao)
  if (Number.isFinite(valor)) return Math.max(0, Math.min(100, valor))
  const atual = Number(totem.peso_atual_kg) || 0
  const max = Number(totem.capacidade_max_kg) || 50
  return Math.max(0, Math.min(100, Number(((atual / max) * 100).toFixed(0))))
}

export function statusDoTotem(totem) {
  if (!totem || totem.online === false || totem.status === 'MANUTENCAO' || totem.status === 'SEM_CONEXAO') {
    return { chave: 'offline', cor: CORES.laranja, texto: 'Manutenção', detalhe: 'Indisponível para descarte' }
  }
  const pct = porcentagem(totem)
  if (pct >= 80) return { chave: 'cheio', cor: CORES.vermelho, texto: 'Cheio', detalhe: 'Coleta acionada' }
  if (pct >= 50) return { chave: 'enchendo', cor: CORES.laranja, texto: 'Em enchimento', detalhe: 'Disponível' }
  return { chave: 'livre', cor: CORES.verde, texto: 'Livre', detalhe: 'Disponível' }
}

export function calcularResumo(estado) {
  const coins = Number(estado.usuario?.ecocoins) || 0
  const meta = Number(estado.usuario?.meta_iptu_reais) || 100
  const desconto = Number((coins * 0.05).toFixed(2))
  const kg = (estado.descartes || []).reduce((soma, d) => soma + (Number(d.peso_kg) || 0), 0)
  const totens = estado.totens || []
  const online = totens.filter((t) => t.online !== false).length
  return {
    ecocoins: coins,
    desconto_iptu_reais: desconto,
    meta_iptu_reais: meta,
    falta_meta_reais: Number(Math.max(0, meta - desconto).toFixed(2)),
    progresso_percentual: meta > 0 ? Math.min(100, Number(((desconto / meta) * 100).toFixed(0))) : 0,
    total_descartes: (estado.descartes || []).length,
    kg_reciclados: Number(kg.toFixed(2)),
    co2_evitado_kg: Number((kg * 2.5).toFixed(2)),
    totens_online: online,
    totens_total: totens.length,
    alertas_ativos: (estado.alertas || []).filter((a) => a.status !== 'CONCLUIDO').length,
    peso_total_totens_kg: Number(totens.reduce((soma, t) => soma + (Number(t.peso_atual_kg) || 0), 0).toFixed(2)),
  }
}

export const BRL = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })
export const inteiro = new Intl.NumberFormat('pt-BR')
export const reais = (valor) => BRL.format(Number(valor) || 0)
export const km = (valor) => `${Number(valor || 0).toFixed(1).replace('.', ',')} km`

export function dataCurta(valor) {
  if (!valor) return '—'
  const data = new Date(valor)
  if (Number.isNaN(data.getTime())) return '—'
  return data.toLocaleString('pt-BR', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })
}

export function somenteDigitos(valor) {
  return String(valor ?? '').replace(/\D/g, '')
}

export function mascaraCpf(valor) {
  const d = somenteDigitos(valor).slice(0, 11)
  return d
    .replace(/(\d{3})(\d)/, '$1.$2')
    .replace(/(\d{3})(\d)/, '$1.$2')
    .replace(/(\d{3})(\d{1,2})$/, '$1-$2')
}

export function formatarCpf(valor) {
  const d = somenteDigitos(valor)
  return d.length === 11 ? mascaraCpf(d) : (valor || '—')
}

export function escaparHtml(valor) {
  return String(valor ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')
}

export function gerarId(prefixo = 'local') {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) return `${prefixo}-${crypto.randomUUID()}`
  return `${prefixo}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`
}

export async function api(caminho, opcoes = {}) {
  const { method = 'GET', body, raw = false, token } = opcoes
  if (!API_URL) return { ok: false, motivo: 'sem-url' }
  const autorizacao = token ?? tokenAtual()
  try {
    const resposta = await fetch(`${API_URL}${caminho}`, {
      method,
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        ...(autorizacao ? { Authorization: `Bearer ${autorizacao}` } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    })
    if (!resposta.ok) {
      let detail = ''
      try {
        const dadosErro = await resposta.json()
        detail = dadosErro.detail || ''
        if (Array.isArray(detail)) {
          detail = detail.map((item) => item.msg || item.detail || '').filter(Boolean).join(' ')
        }
      } catch { /* corpo sem JSON */ }
      return { ok: false, status: resposta.status, motivo: `http-${resposta.status}`, detail }
    }
    if (raw) return { ok: true, resposta }
    return { ok: true, dados: await resposta.json() }
  } catch (erro) {
    return { ok: false, motivo: 'rede', detail: erro?.message || '' }
  }
}

export function carregarJson(chave, fallback) {
  try {
    const bruto = localStorage.getItem(chave)
    return bruto ? JSON.parse(bruto) : fallback
  } catch {
    return fallback
  }
}

export function salvarJson(chave, valor) {
  try {
    localStorage.setItem(chave, JSON.stringify(valor))
  } catch { /* armazenamento indisponível */ }
}

export function carregarSessao() {
  return carregarJson(STORAGE.sessao, null)
}

export function carregarFila() {
  const fila = carregarJson(STORAGE.fila, [])
  return Array.isArray(fila) ? fila : []
}

export function exportarCsv(nomeArquivo, linhas) {
  const conteudo = linhas
    .map((linha) => linha.map((valor) => `"${String(valor ?? '').replaceAll('"', '""')}"`).join(';'))
    .join('\r\n')
  const url = URL.createObjectURL(new Blob(['\ufeff', conteudo], { type: 'text/csv;charset=utf-8;' }))
  const link = document.createElement('a')
  link.href = url
  link.download = nomeArquivo
  document.body.appendChild(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export async function baixarRemessa(filtros = {}) {
  if (!API_URL) return false
  const params = new URLSearchParams({ formato: 'csv', ...filtros })
  const autorizacao = tokenAtual()
  try {
    const resposta = await fetch(`${API_URL}/api/sefaz/exportar?${params.toString()}`, {
      headers: {
        Accept: 'text/csv',
        ...(autorizacao ? { Authorization: `Bearer ${autorizacao}` } : {}),
      },
    })
    if (!resposta.ok) return false
    const blob = await resposta.blob()
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = 'remessa-sefaz-ecocuiaba.csv'
    document.body.appendChild(link)
    link.click()
    link.remove()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
    return true
  } catch {
    return false
  }
}

export function baixarJson(nomeArquivo, dados) {
  const url = URL.createObjectURL(
    new Blob([JSON.stringify(dados, null, 2)], { type: 'application/json;charset=utf-8;' }),
  )
  const link = document.createElement('a')
  link.href = url
  link.download = nomeArquivo
  document.body.appendChild(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
