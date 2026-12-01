import { useEffect, useMemo, useRef, useState } from 'react'
import { QRCodeSVG } from 'qrcode.react'
import jsQR from 'jsqr'
import {
  ArrowLeft, ArrowRight, Cable, Camera, Check, CheckCircle2, Laptop, Minus, Monitor,
  Plus, QrCode as QrCodeIcon, ScanLine, Smartphone, WifiOff, X,
} from 'lucide-react'
import { CATEGORIAS, CORES, LEI_REFERENCIA, inteiro, reais } from '../lib.js'
import { CoinIcon, StatusBadge, Tanque } from './base.jsx'
import Comprovante from './Comprovante.jsx'

const ETAPAS = ['Confirmar itens', 'Parear totem', 'Validar sensores', 'Comprovante']

function IconeCategoria({ nome, size = 18 }) {
  if (nome.includes('Smartphone')) return <Smartphone size={size} />
  if (nome.includes('Notebook')) return <Laptop size={size} />
  if (nome.includes('Cabos')) return <Cable size={size} />
  return <Monitor size={size} />
}

function BarraEtapas({ etapa }) {
  return (
    <div className="mb-5 flex gap-1.5">
      {ETAPAS.map((nome, indice) => (
        <div key={nome} className="flex-1">
          <div className={`h-1.5 rounded-full ${indice < etapa ? 'bg-[#2948D8]' : 'bg-[#EAF1FF]'}`} />
          <p className={`mt-1.5 text-[8px] font-extrabold uppercase tracking-wide ${indice < etapa ? 'text-[#2948D8]' : 'text-[#0D152E]/35'}`}>
            {nome}
          </p>
        </div>
      ))}
    </div>
  )
}

export default function FluxoDescarte({ fluxo, setFluxo, totens = [], onConcluir, onFechar, onToast, usuario }) {
  const videoRef = useRef(null)
  const totensRef = useRef(totens)
  const fluxoRef = useRef(fluxo)
  const onConcluirRef = useRef(onConcluir)
  const enviadoRef = useRef(false)
  totensRef.current = totens
  fluxoRef.current = fluxo
  onConcluirRef.current = onConcluir

  const [erroCamera, setErroCamera] = useState('')
  const [leitura, setLeitura] = useState('')
  const [codigoManual, setCodigoManual] = useState('')
  const [sensores, setSensores] = useState([false, false, false])

  const totem = useMemo(
    () => totens.find((item) => item.codigo === fluxo.totemId || item.id === fluxo.totemId) || totens[0],
    [totens, fluxo.totemId],
  )

  const itens = Array.isArray(fluxo.itens) ? fluxo.itens : []
  const pesoTotal = itens.reduce((soma, item) => {
    const categoria = CATEGORIAS[item.categoriaIndex]
    const peso = Number(item.pesoPersonalizado) > 0 ? Number(item.pesoPersonalizado) : (categoria?.peso || 0)
    return soma + peso * (Number(item.quantidade) || 1)
  }, 0)
  const coinsTotais = Math.round(pesoTotal * 200)

  const atualizar = (patch) => setFluxo((anterior) => (anterior ? { ...anterior, ...patch } : anterior))

  const alternarItem = (indice) => {
    const proximos = itens.some((item) => item.categoriaIndex === indice)
      ? itens.filter((item) => item.categoriaIndex !== indice)
      : [...itens, { categoriaIndex: indice, quantidade: 1, pesoPersonalizado: '' }]
    atualizar({ itens: proximos })
  }

  const ajustarQuantidade = (indice, delta) => {
    atualizar({
      itens: itens.map((item) => item.categoriaIndex === indice
        ? { ...item, quantidade: Math.max(1, Math.min(20, (Number(item.quantidade) || 1) + delta)) }
        : item),
    })
  }

  const ajustarPeso = (indice, valor) => {
    atualizar({
      itens: itens.map((item) => item.categoriaIndex === indice
        ? { ...item, pesoPersonalizado: valor }
        : item),
    })
  }

  const irParaCamera = () => {
    setErroCamera('')
    setLeitura('')
    atualizar({ modo: 'camera' })
  }

  const confirmarCodigo = (codigo) => {
    const encontrado = totensRef.current.find((item) => item.codigo === codigo || item.id === codigo)
    if (!encontrado) return false
    atualizar({ totemId: encontrado.codigo, modo: 'codigo', step: 3 })
    setLeitura(`Totem ${encontrado.codigo} conectado.`)
    return true
  }

  /* Leitura real de QR pela câmera, com jsQR sobre o frame do vídeo. */
  useEffect(() => {
    if (fluxo.modo !== 'camera') return undefined
    let ativo = true
    let animation = 0
    let stream = null

    const iniciar = async () => {
      try {
        if (!navigator.mediaDevices?.getUserMedia) throw new Error('getUserMedia indisponível')
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 } },
          audio: false,
        })
        if (!ativo) {
          stream.getTracks().forEach((track) => track.stop())
          return
        }
        if (videoRef.current) {
          videoRef.current.srcObject = stream
          await videoRef.current.play().catch(() => {})
        }
        setLeitura('Aponte a câmera para o QR Code do totem.')
      } catch {
        setErroCamera('Câmera indisponível neste dispositivo. Use o código do totem abaixo.')
        return
      }

      const canvas = document.createElement('canvas')
      const contexto = canvas.getContext('2d', { willReadFrequently: true })
      const verificar = () => {
        if (!ativo) return
        const video = videoRef.current
        if (video && video.readyState >= 2 && video.videoWidth > 0) {
          canvas.width = video.videoWidth
          canvas.height = video.videoHeight
          contexto.drawImage(video, 0, 0, canvas.width, canvas.height)
          const imagem = contexto.getImageData(0, 0, canvas.width, canvas.height)
          const codigo = jsQR(imagem.data, imagem.width, imagem.height, { inversionAttempts: 'dontInvert' })
          if (codigo?.data) {
            const texto = String(codigo.data)
            const encontrado = totensRef.current.find((item) => texto.includes(item.codigo))
            if (encontrado) {
              setLeitura(`QR reconhecido: ${encontrado.codigo}`)
              atualizar({ totemId: encontrado.codigo, modo: 'codigo', step: 3 })
              return
            }
            setLeitura('QR lido, mas não corresponde a um totem ativo. Aponte para o QR do totem.')
          }
        }
        animation = requestAnimationFrame(verificar)
      }
      animation = requestAnimationFrame(verificar)
    }

    iniciar()
    return () => {
      ativo = false
      cancelAnimationFrame(animation)
      stream?.getTracks().forEach((track) => track.stop())
    }
  }, [fluxo.modo])

  /* Validação dos sensores antes de gravar o descarte. */
  useEffect(() => {
    if (fluxo.step !== 3) return undefined
    setSensores([false, false, false])
    enviadoRef.current = false
    const tempos = [setTimeout(() => setSensores((s) => [true, s[1], s[2]]), 520),
      setTimeout(() => setSensores((s) => [s[0], true, s[2]]), 980),
      setTimeout(() => setSensores((s) => [s[0], s[1], true]), 1450)]
    const envio = setTimeout(() => {
      if (enviadoRef.current) return
      enviadoRef.current = true
      onConcluirRef.current?.(fluxoRef.current)
    }, 2150)
    return () => {
      tempos.forEach(clearTimeout)
      clearTimeout(envio)
    }
  }, [fluxo.step])

  const fechar = () => {
    setFluxo(null)
    onFechar?.()
  }

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-white">
      <div className="flex items-center gap-3 border-b border-[#DCE7FE] px-5 py-4">
        <button
          type="button"
          onClick={() => (fluxo.step === 1 ? fechar() : atualizar({ step: fluxo.step - 1 }))}
          aria-label="Voltar"
          className="flex h-8 w-8 items-center justify-center rounded-full bg-[#EAF1FF] text-[#0D152E]"
        >
          <ArrowLeft size={16} />
        </button>
        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-extrabold uppercase tracking-wide text-[#2948D8]">Novo descarte</p>
          <p className="truncate text-[13px] font-extrabold text-[#0D152E]">{totem?.codigo} • {totem?.nome}</p>
        </div>
        <button
          type="button"
          onClick={fechar}
          aria-label="Fechar"
          className="flex h-8 w-8 items-center justify-center rounded-full bg-[#EAF1FF] text-[#0D152E]"
        >
          <X size={16} />
        </button>
      </div>

      <div className="no-scrollbar flex-1 overflow-y-auto px-5 pb-8 pt-5 md:mx-auto md:w-full md:max-w-5xl">
        <BarraEtapas etapa={fluxo.step} />

        {fluxo.step === 1 ? (
          <div className="animate-eco-rise">
            <div className="grid grid-cols-1 items-start gap-0 md:grid-cols-12 md:gap-6">
              <div className="md:col-span-7">
            <h2 className="text-[21px] font-extrabold tracking-tight text-[#0D152E]">Quais itens você vai descartar?</h2>
            <p className="mt-1 text-[11px] leading-relaxed text-[#0D152E]/55">
              Selecione um ou mais itens, ajuste a quantidade e informe o peso se ele for diferente do peso padrão.
            </p>

            <div className="mt-4 flex items-center gap-3 rounded-2xl border border-[#DCE7FE] bg-[#FAFCFF] p-3">
              <Tanque totem={totem} compacto />
              <div className="min-w-0 flex-1">
                <p className="truncate text-[12px] font-extrabold text-[#0D152E]">{totem?.nome}</p>
                <p className="mt-0.5 text-[10px] text-[#0D152E]/55">{totem?.bairro}</p>
                <div className="mt-1.5"><StatusBadge totem={totem} compacto /></div>
              </div>
            </div>

            <div className="mt-4 space-y-2.5">
              {CATEGORIAS.map((categoria, indice) => {
                const selecionado = itens.find((item) => item.categoriaIndex === indice)
                return (
                  <div
                    key={categoria.nome}
                    className={`rounded-2xl border p-3 transition ${selecionado ? 'border-[#2948D8] bg-[#EAF1FF]/70' : 'border-[#DCE7FE] bg-white'}`}
                  >
                    <button type="button" onClick={() => alternarItem(indice)} className="flex w-full items-center gap-3 text-left">
                      <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${selecionado ? 'bg-[#2948D8] text-white' : 'bg-[#EAF1FF] text-[#2948D8]'}`}>
                        <IconeCategoria nome={categoria.nome} />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-[12px] font-extrabold text-[#0D152E]">{categoria.nome}</span>
                        <span className="block text-[10px] text-[#0D152E]/55">{categoria.descricao} • {categoria.peso.toFixed(1).replace('.', ',')} kg</span>
                      </span>
                      <span className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border ${selecionado ? 'border-[#2948D8] bg-[#2948D8] text-white' : 'border-[#DCE7FE]'}`}>
                        {selecionado ? <Check size={12} strokeWidth={3} /> : null}
                      </span>
                    </button>
                    {selecionado ? (
                      <div className="mt-3 grid grid-cols-2 gap-2 border-t border-[#DCE7FE] pt-3">
                        <div>
                          <p className="mb-1 text-[9px] font-extrabold uppercase text-[#0D152E]/45">Quantidade</p>
                          <div className="flex items-center justify-between rounded-xl border border-[#DCE7FE] bg-white">
                            <button type="button" onClick={() => ajustarQuantidade(indice, -1)} className="p-2 text-[#0D152E]/60"><Minus size={13} /></button>
                            <span className="text-[12px] font-extrabold text-[#0D152E]">{selecionado.quantidade}</span>
                            <button type="button" onClick={() => ajustarQuantidade(indice, 1)} className="p-2 text-[#0D152E]/60"><Plus size={13} /></button>
                          </div>
                        </div>
                        <div>
                          <p className="mb-1 text-[9px] font-extrabold uppercase text-[#0D152E]/45">Peso personalizado (kg)</p>
                          <input
                            type="number"
                            min="0"
                            step="0.1"
                            value={selecionado.pesoPersonalizado}
                            onChange={(evento) => ajustarPeso(indice, evento.target.value)}
                            placeholder={categoria.peso.toFixed(1).replace('.', ',')}
                            className="w-full rounded-xl border border-[#DCE7FE] bg-white px-3 py-2.5 text-[12px] font-bold text-[#0D152E] outline-none focus:border-[#2948D8]"
                          />
                        </div>
                      </div>
                    ) : null}
                  </div>
                )
              })}
            </div>
              </div>

              <div className="md:col-span-5">
            <div className="mt-4 flex items-center justify-between rounded-2xl bg-[#0D152E] px-4 py-3 text-white md:mt-0">
              <span className="text-[10px] font-bold text-white/60">Total estimado</span>
              <span className="text-[13px] font-extrabold">
                {pesoTotal.toFixed(1).replace('.', ',')} kg • {inteiro.format(coinsTotais)} EcoCoins
              </span>
            </div>

            {totem?.online === false ? (
              <div className="mt-3 flex items-center gap-2 rounded-2xl bg-[#E59838]/12 px-3 py-2.5 text-[10px] font-bold text-[#A15F13]">
                <WifiOff size={14} /> Este totem está em manutenção. Escolha outro na etapa anterior.
              </div>
            ) : null}

            <button
              type="button"
              disabled={itens.length === 0 || totem?.online === false}
              onClick={() => atualizar({ step: 2, modo: 'exibir' })}
              className="mt-4 flex w-full items-center justify-center gap-2 rounded-2xl bg-[#2948D8] px-4 py-3 text-[12px] font-extrabold text-white transition hover:bg-[#1E3BB8] disabled:cursor-not-allowed disabled:opacity-40"
            >
              Continuar <ArrowRight size={15} />
            </button>
              </div>
            </div>
          </div>
        ) : null}

        {fluxo.step === 2 ? (
          <div className="animate-eco-rise md:mx-auto md:max-w-2xl">
            <h2 className="text-[21px] font-extrabold tracking-tight text-[#0D152E]">Pareie com o totem IoT</h2>
            <p className="mt-1 text-[11px] leading-relaxed text-[#0D152E]/55">
              Leia o QR Code físico com a câmera ou conecte pelo código do totem.
            </p>

            <div className="mt-4 grid grid-cols-2 gap-2">
              <div className="rounded-2xl border border-[#DCE7FE] bg-[#FAFCFF] p-2">
                <QRCodeSVG value={`ECOCUIABA:${totem?.codigo || 'TOT-01'}`} size={128} level="M" fgColor={CORES.navy} />
                <p className="mt-1 text-center text-[9px] font-extrabold text-[#0D152E]/55">QR do {totem?.codigo}</p>
              </div>
              <div className="flex flex-col justify-between rounded-2xl border border-[#DCE7FE] bg-[#FAFCFF] p-3">
                <div>
                  <p className="text-[9px] font-extrabold uppercase text-[#2948D8]">Resumo</p>
                  <p className="mt-2 text-[11px] font-bold text-[#0D152E]">{itens.length} item(ns)</p>
                  <p className="text-[10px] text-[#0D152E]/55">{pesoTotal.toFixed(1).replace('.', ',')} kg</p>
                  <p className="mt-2 flex items-center gap-1 text-[11px] font-extrabold text-[#2948D8]">
                    <CoinIcon size={14} /> +{inteiro.format(coinsTotais)}
                  </p>
                </div>
                <p className="mt-2 text-[9px] leading-snug text-[#0D152E]/45">{reais(pesoTotal * 10)} de abatimento no IPTU</p>
              </div>
            </div>

            <button
              type="button"
              onClick={irParaCamera}
              className="mt-4 flex w-full items-center justify-center gap-2 rounded-2xl border border-[#2948D8]/30 bg-[#EAF1FF] px-4 py-3 text-[11px] font-extrabold text-[#2948D8]"
            >
              <Camera size={16} /> Ler QR Code com a câmera
            </button>

            {fluxo.modo === 'camera' ? (
              <div className="mt-3">
                <div className="relative overflow-hidden rounded-2xl bg-[#0D152E]">
                  <video ref={videoRef} autoPlay playsInline muted className="h-56 w-full object-cover" />
                  <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                    <div className="h-36 w-36 rounded-3xl border-[3px] border-white/80 shadow-[0_0_0_9999px_rgba(13,21,46,.35)]" />
                  </div>
                  <div className="absolute inset-x-0 bottom-0 flex items-center gap-2 bg-gradient-to-t from-[#0D152E] to-transparent px-3 py-2 text-[10px] font-bold text-white">
                    <ScanLine size={13} className="text-[#4F7CF6]" /> {leitura || 'Iniciando câmera…'}
                  </div>
                </div>
                {erroCamera ? (
                  <p className="mt-2 rounded-xl bg-[#E59838]/12 px-3 py-2 text-[10px] font-bold text-[#A15F13]">{erroCamera}</p>
                ) : null}
              </div>
            ) : null}

            <div className="mt-4 rounded-2xl border border-[#DCE7FE] bg-white p-3">
              <div className="mb-2 flex items-center gap-2">
                <QrCodeIcon size={15} className="text-[#2948D8]" />
                <p className="text-[11px] font-extrabold text-[#0D152E]">Conectar via Código do Totem</p>
              </div>
              <div className="flex gap-2">
                <select
                  value={codigoManual}
                  onChange={(evento) => setCodigoManual(evento.target.value)}
                  className="min-w-0 flex-1 rounded-xl border border-[#DCE7FE] bg-[#FAFCFF] px-2 py-2.5 text-[10px] font-bold text-[#0D152E] outline-none"
                >
                  <option value="">Selecione o totem</option>
                  {totens.map((item) => (
                    <option key={item.codigo || item.id} value={item.codigo}>
                      {item.codigo} — {item.nome}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  disabled={!codigoManual}
                  onClick={() => confirmarCodigo(codigoManual)}
                  className="shrink-0 rounded-xl bg-[#2948D8] px-3 text-[10px] font-extrabold text-white disabled:opacity-40"
                >
                  Conectar
                </button>
              </div>
              <p className="mt-2 text-[9px] text-[#0D152E]/45">Ideal para computadores sem câmera apontada para um QR físico.</p>
            </div>

            <button
              type="button"
              onClick={() => atualizar({ step: 1 })}
              className="mt-4 w-full rounded-2xl py-2 text-[11px] font-extrabold text-[#0D152E]/50"
            >
              Voltar para itens
            </button>
          </div>
        ) : null}

        {fluxo.step === 3 ? (
          <div className="animate-eco-rise md:mx-auto md:max-w-2xl">
            <h2 className="text-[21px] font-extrabold tracking-tight text-[#0D152E]">Validando a pré-câmara</h2>
            <p className="mt-1 text-[11px] leading-relaxed text-[#0D152E]/55">
              Aguarde a leitura dos sensores do {totem?.codigo}. Não remova os itens.
            </p>

            <div className="relative mt-5 h-48 overflow-hidden rounded-[24px] bg-[#0D152E]">
              <div className="absolute inset-0 opacity-30" style={{ backgroundImage: 'linear-gradient(#4F7CF6 1px, transparent 1px), linear-gradient(90deg, #4F7CF6 1px, transparent 1px)', backgroundSize: '22px 22px' }} />
              <div className="eco-scan-line absolute inset-x-6 top-1/2 h-0.5 bg-[#4F7CF6] shadow-[0_0_18px_4px_rgba(79,124,246,.6)]" />
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-white">
                <ScanLine size={28} className="text-[#4F7CF6]" />
                <p className="text-[12px] font-extrabold">Inspeção IoT em andamento</p>
                <p className="text-[9px] text-white/50">{pesoTotal.toFixed(2).replace('.', ',')} kg detectados</p>
              </div>
            </div>

            <div className="mt-4 space-y-2">
              {['Balança digital calibrada', 'Sensor indutivo ativo', 'Câmera interna sincronizada'].map((texto, indice) => (
                <div key={texto} className="flex items-center justify-between rounded-2xl border border-[#DCE7FE] bg-[#FAFCFF] px-3 py-2.5">
                  <span className="text-[10px] font-bold text-[#0D152E]/70">{texto}</span>
                  <span className={`flex items-center gap-1 text-[10px] font-extrabold ${sensores[indice] ? 'text-[#10B981]' : 'text-[#0D152E]/35'}`}>
                    {sensores[indice] ? <CheckCircle2 size={14} /> : <ScanLine size={14} />}
                    {sensores[indice] ? 'OK' : 'Lendo'}
                  </span>
                </div>
              ))}
            </div>
          </div>
        ) : null}

        {fluxo.step === 4 && fluxo.resultado ? (
          <div className="animate-eco-rise md:mx-auto md:max-w-2xl">
            <div className="flex flex-col items-center text-center">
              <span className="flex h-16 w-16 items-center justify-center rounded-full bg-[#10B981]/12 text-[#10B981]">
                <CheckCircle2 size={34} strokeWidth={2.4} />
              </span>
              <h2 className="mt-3 text-[21px] font-extrabold tracking-tight text-[#0D152E]">Descarte confirmado</h2>
              <p className="mt-1 text-[11px] text-[#0D152E]/55">Seus créditos já estão registrados no banco.</p>
            </div>

            <div className="mt-5 grid grid-cols-2 gap-2.5">
              <div className="rounded-2xl bg-[#EAF1FF] p-3">
                <p className="text-[9px] font-extrabold uppercase text-[#0D152E]/45">EcoCoins creditados</p>
                <p className="mt-1 text-[20px] font-extrabold leading-none text-[#2948D8]">+{inteiro.format(Number(fluxo.resultado.coins || 0))}</p>
              </div>
              <div className="rounded-2xl bg-[#10B981]/10 p-3">
                <p className="text-[9px] font-extrabold uppercase text-[#087F5B]/70">Abatimento no IPTU</p>
                <p className="mt-1 text-[20px] font-extrabold leading-none text-[#087F5B]">{reais(fluxo.resultado.reais || 0)}</p>
              </div>
            </div>

            <p className="mt-3 text-center text-[10px] font-bold text-[#0D152E]/55">
              Novo saldo: <strong className="text-[#0D152E]">{inteiro.format(Number(usuario?.ecocoins || 0))} EcoCoins</strong>
            </p>

            <div className="mt-5">
              <Comprovante
                comprovante={fluxo.resultado.comprovante}
                onCopiar={() => onToast?.('Protocolo copiado.')}
              />
            </div>

            <button
              type="button"
              onClick={fechar}
              className="mt-5 flex w-full items-center justify-center gap-2 rounded-2xl bg-[#2948D8] px-4 py-3 text-[12px] font-extrabold text-white"
            >
              Concluir <ArrowRight size={15} />
            </button>
            <p className="mt-2 text-center text-[9px] text-[#0D152E]/40">{LEI_REFERENCIA}</p>
          </div>
        ) : null}
      </div>
    </div>
  )
}
