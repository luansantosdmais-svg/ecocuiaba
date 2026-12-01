import { useEffect, useMemo, useRef, useState } from 'react'
import L from 'leaflet'
import { ArrowRight, Clock, MapPin, Navigation, Search, X } from 'lucide-react'
import { CORES, MARCOS_MAPA, escaparHtml, km, porcentagem, statusDoTotem } from '../lib.js'
import { CabecalhoSimples, StatusBadge, Tanque } from './base.jsx'

function criarIconeTotem(totem) {
  const status = statusDoTotem(totem)
  const pct = porcentagem(totem)
  return L.divIcon({
    className: 'eco-pin-wrap',
    html: `<div class="eco-pin" style="--pin:${CORES.navy};--dot:${status.cor}"><span>${pct}%</span><i></i></div>`,
    iconSize: [48, 58],
    iconAnchor: [24, 56],
    popupAnchor: [0, -52],
  })
}

function MapaLeaflet({ totens, className = 'h-full w-full', onSelecionar }) {
  const containerRef = useRef(null)
  const mapRef = useRef(null)
  const camadaRef = useRef(null)
  const ajustadoRef = useRef(false)
  const selecionarRef = useRef(onSelecionar)
  selecionarRef.current = onSelecionar

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return undefined
    const mapa = L.map(containerRef.current, {
      center: [-15.5989, -56.0949],
      zoom: 12,
      zoomControl: false,
      scrollWheelZoom: true,
    })
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    }).addTo(mapa)
    L.control.zoom({ position: 'bottomright' }).addTo(mapa)

    L.polyline([
      [-15.5810, -56.0740], [-15.5900, -56.0800], [-15.6000, -56.0825],
      [-15.6100, -56.0860], [-15.6200, -56.0780],
    ], { color: '#8CC7F5', weight: 7, opacity: 0.8, interactive: false }).addTo(mapa)

    MARCOS_MAPA.forEach((marco) => {
      const cor = marco.tipo === 'rio' ? '#4F9DE8' : marco.tipo === 'parque' ? '#10B981' : marco.tipo === 'avenida' ? '#2948D8' : '#6B7280'
      L.circleMarker([marco.lat, marco.lng], {
        radius: marco.tipo === 'avenida' ? 4 : 5,
        color: '#FFFFFF', weight: 2, fillColor: cor, fillOpacity: 0.95,
      }).bindTooltip(escaparHtml(marco.nome), { direction: 'top', offset: [0, -6] }).addTo(mapa)
    })

    mapRef.current = mapa
    ajustadoRef.current = false
    const id = requestAnimationFrame(() => mapa.invalidateSize())
    const observador = typeof ResizeObserver !== 'undefined'
      ? new ResizeObserver(() => mapa.invalidateSize())
      : null
    if (observador && containerRef.current) observador.observe(containerRef.current)
    return () => {
      cancelAnimationFrame(id)
      observador?.disconnect()
      mapa.remove()
      mapRef.current = null
      camadaRef.current = null
    }
  }, [])

  useEffect(() => {
    const mapa = mapRef.current
    if (!mapa) return
    if (camadaRef.current) mapa.removeLayer(camadaRef.current)
    camadaRef.current = L.layerGroup().addTo(mapa)
    totens.forEach((totem) => {
      const lat = Number(totem.lat) || -15.5989
      const lng = Number(totem.lng) || -56.0949
      const status = statusDoTotem(totem)
      const html = `
        <div class="eco-popup">
          <div class="flex items-center justify-between gap-3">
            <span class="text-[13px] font-extrabold text-[#0D152E]">${escaparHtml(totem.codigo)}</span>
            <span class="rounded-full px-2 py-0.5 text-[9px] font-extrabold" style="background:${status.cor}1A;color:${status.cor}">${escaparHtml(status.texto)}</span>
          </div>
          <p class="mt-1 text-[11px] font-bold text-[#0D152E]">${escaparHtml(totem.nome)}</p>
          <p class="mt-0.5 text-[10px] text-[#0D152E]/60">${escaparHtml(totem.endereco || totem.bairro)}</p>
          <p class="mt-2 text-[10px] font-bold text-[#2948D8]">${porcentagem(totem)}% • ${Number(totem.peso_atual_kg || 0).toFixed(1).replace('.', ',')} kg / ${Number(totem.capacidade_max_kg || 50).toFixed(0)} kg</p>
        </div>`
      const marcador = L.marker([lat, lng], { icon: criarIconeTotem(totem) })
        .bindPopup(html, { maxWidth: 240, className: 'eco-popup-wrap' })
        .addTo(camadaRef.current)
      marcador.on('click', () => selecionarRef.current?.(totem))
    })

    if (!ajustadoRef.current && totens.length) {
      const pontos = totens.map((totem) => [
        Number(totem.lat) || -15.5989,
        Number(totem.lng) || -56.0949,
      ])
      mapa.invalidateSize()
      mapa.fitBounds(L.latLngBounds(pontos), { padding: [48, 48], maxZoom: 13 })
      ajustadoRef.current = true
    }
  }, [totens])

  return (
    <div
      ref={containerRef}
      className={`relative z-0 h-full w-full overflow-hidden bg-[#EEF3F8] ${className}`}
    />
  )
}

function BarraLegenda({ className = '' }) {
  return (
    <div className={`flex flex-wrap items-center gap-x-4 gap-y-2 rounded-2xl bg-[#EAF1FF] px-3 py-2.5 ${className}`}>
      <span className="text-[9px] font-extrabold uppercase tracking-wide text-[#0D152E]/55">Legenda</span>
      {[
        { cor: CORES.verde, texto: 'Livre' },
        { cor: CORES.laranja, texto: 'Em enchimento / manutenção' },
        { cor: CORES.vermelho, texto: 'Coleta acionada' },
      ].map((item) => (
        <span key={item.texto} className="flex items-center gap-1.5 text-[9px] font-bold text-[#0D152E]/65">
          <span className="h-2 w-2 rounded-full" style={{ background: item.cor }} /> {item.texto}
        </span>
      ))}
      <span className="text-[9px] text-[#0D152E]/45">© OpenStreetMap</span>
    </div>
  )
}

export default function MapaView({ totens = [], onDescarte }) {
  const [filtro, setFiltro] = useState('todos')
  const [busca, setBusca] = useState('')
  const [selecionado, setSelecionado] = useState(null)

  const disponiveis = useMemo(() => {
    const status = (t) => statusDoTotem(t).chave
    return totens.filter((t) => status(t) === 'livre' || status(t) === 'enchendo')
  }, [totens])

  const visiveis = useMemo(() => {
    let lista = [...totens]
    if (filtro === 'proximos') lista.sort((a, b) => (Number(a.distancia_km) || 0) - (Number(b.distancia_km) || 0))
    if (filtro === 'disponiveis') {
      const permitidos = new Set(disponiveis.map((t) => t.codigo || t.id))
      lista = lista.filter((t) => permitidos.has(t.codigo || t.id))
    }
    const termo = busca.trim().toLocaleLowerCase('pt-BR')
    if (termo) {
      lista = lista.filter((t) => `${t.nome || ''} ${t.bairro || ''} ${t.endereco || ''}`.toLocaleLowerCase('pt-BR').includes(termo))
    }
    return lista
  }, [totens, filtro, busca, disponiveis])

  return (
    <div className="animate-eco-rise">
      <CabecalhoSimples
        titulo="Mapa de ecopontos"
        subtitulo="Totens IoT em tempo real nas ruas de Cuiabá — dados do OpenStreetMap."
      />

      <div className="grid grid-cols-1 items-stretch gap-0 lg:h-[calc(100vh-112px)] lg:min-h-[620px] lg:grid-cols-12 lg:gap-6">
        <div className="flex h-[330px] flex-col md:h-[420px] lg:col-span-7 lg:h-full">
          <div className="relative flex-1 min-h-0 overflow-hidden rounded-[26px] border border-[#DCE7FE] lg:rounded-3xl lg:border-slate-200">
            <MapaLeaflet
              totens={visiveis}
              onSelecionar={setSelecionado}
              className="h-full w-full"
            />
            <div className="pointer-events-none absolute left-3 top-3 z-[400] rounded-full border border-white/70 bg-white/95 px-3 py-1.5 text-[10px] font-extrabold text-[#0D152E] shadow-sm">
              <Navigation size={11} className="mr-1 inline text-[#2948D8]" /> Cuiabá-MT • {visiveis.length} pontos
            </div>

            {selecionado ? (
              <div className="absolute inset-x-2 bottom-2 z-[500] rounded-[22px] border border-[#DCE7FE] bg-white p-3 shadow-2xl">
                <button
                  type="button"
                  onClick={() => setSelecionado(null)}
                  aria-label="Fechar detalhes"
                  className="absolute right-3 top-3 flex h-7 w-7 items-center justify-center rounded-full bg-[#EAF1FF] text-[#0D152E]"
                >
                  <X size={14} />
                </button>
                <div className="flex items-center gap-3 pr-8">
                  <Tanque totem={selecionado} compacto />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[13px] font-extrabold text-[#0D152E]">{selecionado.nome}</p>
                    <p className="mt-0.5 flex items-start gap-1 text-[10px] leading-snug text-[#0D152E]/55">
                      <MapPin size={11} className="mt-0.5 shrink-0 text-[#2948D8]" />
                      {selecionado.endereco || selecionado.bairro}
                    </p>
                    <p className="mt-1 flex items-center gap-1 text-[10px] font-bold text-[#0D152E]/60">
                      <Clock size={11} /> {selecionado.horario || 'Consulte a unidade'}
                    </p>
                    <div className="mt-1.5"><StatusBadge totem={selecionado} compacto /></div>
                  </div>
                </div>
                <div className="mt-3 flex items-center justify-between gap-2 rounded-xl bg-[#EAF1FF] px-3 py-2">
                  <span className="text-[10px] font-bold text-[#0D152E]/60">
                    Capacidade: <strong className="text-[#0D152E]">{Number(selecionado.peso_atual_kg || 0).toFixed(1).replace('.', ',')} / {Number(selecionado.capacidade_max_kg || 50).toFixed(0)} kg</strong>
                  </span>
                  <button
                    type="button"
                    disabled={selecionado.online === false}
                    onClick={() => onDescarte?.(selecionado)}
                    className="inline-flex items-center gap-1 rounded-full bg-[#2948D8] px-3 py-1.5 text-[10px] font-extrabold text-white disabled:opacity-40"
                  >
                    Iniciar descarte <ArrowRight size={12} />
                  </button>
                </div>
              </div>
            ) : null}
          </div>
          <BarraLegenda className="mt-3 hidden shrink-0 lg:flex" />
        </div>

        <div className="flex h-full flex-col lg:col-span-5 lg:overflow-hidden">
          <div className="mt-4 flex shrink-0 flex-wrap gap-2 md:mt-0">
            {[
              { id: 'todos', label: `Todos (${totens.length})` },
              { id: 'proximos', label: 'Mais próximos' },
              { id: 'disponiveis', label: `Disponíveis (${disponiveis.length})` },
            ].map((opcao) => (
              <button
                key={opcao.id}
                type="button"
                onClick={() => setFiltro(opcao.id)}
                className={`rounded-full border px-3 py-1.5 text-[10px] font-extrabold transition ${filtro === opcao.id ? 'border-[#2948D8] bg-[#2948D8] text-white' : 'border-[#DCE7FE] bg-white text-[#0D152E]/60'}`}
              >
                {opcao.label}
              </button>
            ))}
          </div>

          <label className="mt-3 flex items-center gap-2 rounded-2xl border border-[#DCE7FE] bg-[#FAFCFF] px-3 py-2.5 md:mt-0">
            <Search size={15} className="shrink-0 text-[#2948D8]" />
            <input
              value={busca}
              onChange={(evento) => setBusca(evento.target.value)}
              placeholder="Buscar por bairro ou nome do totem"
              className="w-full bg-transparent text-[11px] font-semibold text-[#0D152E] outline-none placeholder:text-[#0D152E]/35"
            />
          </label>

          <div className="mt-4 space-y-2.5 lg:min-h-0 lg:flex-1 lg:space-y-3 lg:overflow-y-auto lg:pr-1">
            {visiveis.map((totem) => {
              const status = statusDoTotem(totem)
              return (
                <button
                  key={totem.codigo || totem.id}
                  type="button"
                  onClick={() => setSelecionado(totem)}
                  className="flex w-full items-center gap-3 rounded-2xl border border-[#DCE7FE] bg-white p-3 text-left transition hover:border-[#2948D8]/40"
                >
                  <Tanque totem={totem} compacto />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[12px] font-extrabold text-[#0D152E]">{totem.nome}</p>
                    <p className="mt-0.5 truncate text-[10px] text-[#0D152E]/55">{totem.bairro} • {km(totem.distancia_km)}</p>
                    <div className="mt-1.5"><StatusBadge totem={totem} compacto /></div>
                  </div>
                  <ArrowRight size={15} className="shrink-0 text-[#0D152E]/30" />
                </button>
              )
            })}
            {visiveis.length === 0 ? (
              <p className="rounded-2xl border border-dashed border-[#DCE7FE] p-5 text-center text-[11px] font-semibold text-[#0D152E]/50">
                Nenhum totem corresponde ao filtro.
              </p>
            ) : null}
          </div>

          <BarraLegenda className="mt-4 lg:hidden" />
        </div>
      </div>
    </div>
  )
}
