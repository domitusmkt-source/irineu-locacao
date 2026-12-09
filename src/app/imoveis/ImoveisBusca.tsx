'use client'
import { useState, useMemo, useEffect, useDeferredValue, useId, type Dispatch, type FormEvent, type SetStateAction } from 'react'
import { useSearchParams } from 'next/navigation'
import { Suspense } from 'react'
import { SlidersHorizontal, Search, X, ChevronDown, ArrowRight } from 'lucide-react'
import { CardImovel } from '@/components/imoveis/CardImovel'
import { filtrarImoveis, imoveisComCodigo, normalizarCodigo } from '@/lib/api/simob/filtro'
import { FiltrosImovel, Imovel, TipoImovel, CategoriaImovel } from '@/types/imovel'
import { Sheet, SheetContent, SheetTrigger } from '@/components/ui/sheet'
import { Input } from '@/components/ui/input'

const ITEMS_PER_PAGE = 12

interface ImoveisBuscaProps {
  /** Imóveis carregados no servidor; `null` quando a Simob falhou no SSR. */
  imoveisIniciais: Imovel[] | null
}

function labelFromSlug(slug: string): string {
  return slug.split('-').map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(' ')
}

/** Filtros a partir da URL (?tipo, ?cidade, ?categoria, ?preco=min-max, ?codigo). */
function filtrosDaUrl(params: Pick<URLSearchParams, 'get'>): FiltrosImovel {
  const [min, max] = (params.get('preco') || '').split('-').map(Number)
  const codigo = normalizarCodigo(params.get('codigo') || '')
  return {
    tipo: (params.get('tipo') as TipoImovel) || undefined,
    cidade: params.get('cidade') || undefined,
    categoria: (params.get('categoria') as CategoriaImovel) || undefined,
    precoMin: min || undefined,
    precoMax: max || undefined,
    codigo: codigo || undefined,
  }
}

const selectClass ='w-full border border-gray-200 rounded-lg px-3 py-2.5 text-sm text-[#1E293B] focus:outline-none focus:ring-2 focus:ring-[#1C3E77] bg-white appearance-none'

interface FiltrosSidebarProps {
  filtros: FiltrosImovel
  setFiltros: Dispatch<SetStateAction<FiltrosImovel>>
  busca: string
  setBusca: (valor: string) => void
  codigoDigitado: string
  setCodigoDigitado: (valor: string) => void
  /** Aplica o código digitado (Enter ou botão "Buscar"). */
  aplicarCodigo: () => void
  setPagina: (pagina: number) => void
  limparFiltros: () => void
  tiposDisponiveis: [string, string][]
  cidadesDisponiveis: string[]
  /** Renderizado dentro do painel lateral (mobile/tablet), que tem o X de fechar no canto. */
  emPainel?: boolean
}

// Declarado FORA de ImoveisContent de propósito. Antes ele era uma função criada
// dentro do componente pai e usada como <FiltrosSidebar />: a cada caractere
// digitado o pai re-renderizava, criava uma função nova e o React a tratava como
// outro tipo de componente — desmontando e recriando todo o painel, inclusive o
// <input>, que perdia o foco após cada letra. Com identidade estável o input é
// apenas atualizado, preservando foco, cursor e seleção.
function FiltrosSidebar({
  filtros,
  setFiltros,
  busca,
  setBusca,
  codigoDigitado,
  setCodigoDigitado,
  aplicarCodigo,
  setPagina,
  limparFiltros,
  tiposDisponiveis,
  cidadesDisponiveis,
  emPainel = false,
}: FiltrosSidebarProps) {
  // Ids únicos por instância (o painel existe no desktop e no menu mobile).
  const uid = useId()
  const idCodigo = `${uid}-codigo`
  const idBusca = `${uid}-busca`

  function onSubmitCodigo(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    aplicarCodigo()
  }

  return (
    <div className="flex flex-col gap-5">
      {/* No painel mobile, pr-8 afasta o "Limpar" do X de fechar do Sheet (top-3 right-3). */}
      <div className={`flex items-center justify-between ${emPainel ? 'pr-8' : ''}`}>
        <h3 className="font-bold text-[#1E293B]">Filtros</h3>
        <button onClick={limparFiltros} className="text-sm text-[#E32618] hover:underline flex items-center gap-1">
          <X size={14} /> Limpar
        </button>
      </div>

      {/* Busca original (lupa), mesma posição e visual da versão publicada. */}
      <div>
        <label htmlFor={idBusca} className="block text-xs font-semibold text-gray-500 uppercase mb-2">Busca</label>
        <div className="relative">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" aria-hidden="true" />
          <Input
            id={idBusca}
            value={busca}
            onChange={(e) => { setBusca(e.target.value); setPagina(1) }}
            placeholder="Cidade, bairro, tipo..."
            className="pl-9"
          />
        </div>
      </div>

      <form role="search" aria-label="Buscar pelo código do imóvel" onSubmit={onSubmitCodigo}>
        <label htmlFor={idCodigo} className="block text-xs font-semibold text-gray-500 uppercase mb-2">Código do imóvel</label>
        <div className="relative">
          <Input
            id={idCodigo}
            type="text"
            value={codigoDigitado}
            onChange={(e) => setCodigoDigitado(e.target.value)}
            placeholder="Digite o código do imóvel"
            autoComplete="off"
            autoCorrect="off"
            autoCapitalize="characters"
            spellCheck={false}
            enterKeyHint="search"
            className="pl-3 pr-10 placeholder:text-sm"
          />
          <button
            type="submit"
            aria-label="Buscar pelo código"
            title="Buscar pelo código"
            className="absolute right-1 top-1/2 -translate-y-1/2 h-6 w-7 flex items-center justify-center rounded-md bg-[#1C3E77] hover:bg-[#0D2853] text-white transition-colors"
          >
            <ArrowRight size={14} aria-hidden="true" />
          </button>
        </div>
      </form>

      <div>
        <label className="block text-xs font-semibold text-gray-500 uppercase mb-2">Categoria</label>
        <select
          value={filtros.categoria || ''}
          onChange={(e) => { setFiltros((f) => ({ ...f, categoria: (e.target.value as CategoriaImovel) || undefined })); setPagina(1) }}
          className={selectClass}
        >
          <option value="">Todas</option>
          <option value="residencial">Residencial</option>
          <option value="comercial">Comercial</option>
        </select>
      </div>

      <div>
        <label className="block text-xs font-semibold text-gray-500 uppercase mb-2">Tipo de imóvel</label>
        <select
          value={filtros.tipo || ''}
          onChange={(e) => { setFiltros((f) => ({ ...f, tipo: (e.target.value as TipoImovel) || undefined })); setPagina(1) }}
          className={selectClass}
        >
          <option value="">Todos</option>
          {tiposDisponiveis.map(([slug, label]) => (
            <option key={slug} value={slug}>{label}</option>
          ))}
        </select>
      </div>

      <div>
        <label className="block text-xs font-semibold text-gray-500 uppercase mb-2">Cidade</label>
        <select
          value={filtros.cidade || ''}
          onChange={(e) => { setFiltros((f) => ({ ...f, cidade: e.target.value || undefined })); setPagina(1) }}
          className={selectClass}
        >
          <option value="">Todas</option>
          {cidadesDisponiveis.map((c) => (
            <option key={c} value={c}>{c}</option>
          ))}
        </select>
      </div>

      <div>
        <label className="block text-xs font-semibold text-gray-500 uppercase mb-2">Preço máximo (R$/mês)</label>
        <select
          value={filtros.precoMax ? `${filtros.precoMax}` : ''}
          onChange={(e) => { setFiltros((f) => ({ ...f, precoMax: e.target.value ? Number(e.target.value) : undefined })); setPagina(1) }}
          className={selectClass}
        >
          <option value="">Qualquer</option>
          <option value="1000">Até R$ 1.000</option>
          <option value="2000">Até R$ 2.000</option>
          <option value="5000">Até R$ 5.000</option>
          <option value="10000">Até R$ 10.000</option>
        </select>
      </div>

      <div>
        <label className="block text-xs font-semibold text-gray-500 uppercase mb-2">Quartos (mínimo)</label>
        <select
          value={filtros.quartos || ''}
          onChange={(e) => { setFiltros((f) => ({ ...f, quartos: e.target.value ? Number(e.target.value) : undefined })); setPagina(1) }}
          className={selectClass}
        >
          <option value="">Qualquer</option>
          <option value="1">1+</option>
          <option value="2">2+</option>
          <option value="3">3+</option>
          <option value="4">4+</option>
        </select>
      </div>
    </div>
  )
}

function ImoveisContent({ imoveisIniciais }: ImoveisBuscaProps) {
  const searchParams = useSearchParams()

  const [imoveis, setImoveis] = useState<Imovel[]>(imoveisIniciais ?? [])
  const [carregando, setCarregando] = useState(imoveisIniciais === null)
  const [erro, setErro] = useState<string | null>(null)

  const codigoInicial = normalizarCodigo(searchParams.get('codigo') || '')
  const [filtros, setFiltros] = useState<FiltrosImovel>(() => filtrosDaUrl(searchParams))
  const [busca, setBusca] = useState(searchParams.get('busca') || '')
  // O input mostra `busca` imediatamente; a filtragem usa o valor adiado, para
  // a digitação nunca esperar o recálculo da lista.
  const buscaAdiada = useDeferredValue(busca)
  // Texto do campo "Código do imóvel"; só vira filtro ao pressionar Enter/Buscar.
  const [codigoDigitado, setCodigoDigitado] = useState(codigoInicial)
  const [ordenacao, setOrdenacao] = useState('recente')
  const [pagina, setPagina] = useState(1)
  const [sheetOpen, setSheetOpen] = useState(false)

  // A URL mudou sem desmontar a página (ex.: nova pesquisa pela lupa do cabeçalho
  // estando já em /imoveis, ou filtros vindos da Home): reaplica busca e filtros.
  // Digitar nos campos não altera a URL, então isto não interfere na digitação.
  const chaveUrl = searchParams.toString()
  useEffect(() => {
    const params = new URLSearchParams(chaveUrl)
    setFiltros(filtrosDaUrl(params))
    setBusca(params.get('busca') || '')
    setCodigoDigitado(normalizarCodigo(params.get('codigo') || ''))
    setPagina(1)
  }, [chaveUrl])

  useEffect(() => {
    // Lista já veio renderizada do servidor (HTML indexável); só busca no
    // cliente se a consulta server-side à Simob falhou.
    if (imoveisIniciais !== null) return
    let cancelado = false
    setCarregando(true)
    fetch('/api/imoveis')
      .then((res) => res.json())
      .then((data: { imoveis: Imovel[]; error?: string }) => {
        if (cancelado) return
        setImoveis(data.imoveis || [])
        setErro(data.error || null)
      })
      .catch(() => {
        if (cancelado) return
        setImoveis([])
        setErro('Não foi possível carregar os imóveis no momento.')
      })
      .finally(() => {
        if (!cancelado) setCarregando(false)
      })
    return () => {
      cancelado = true
    }
  }, [])

  const tiposDisponiveis = useMemo(() => {
    const mapa = new Map<string, string>()
    imoveis.forEach((i) => mapa.set(i.tipo, labelFromSlug(i.tipo)))
    return Array.from(mapa.entries()).sort((a, b) => a[1].localeCompare(b[1]))
  }, [imoveis])

  const cidadesDisponiveis = useMemo(() => {
    return Array.from(new Set(imoveis.map((i) => i.cidade))).sort((a, b) => a.localeCompare(b))
  }, [imoveis])

  const resultado = useMemo(() => {
    let lista = filtrarImoveis(imoveis, { ...filtros, busca: buscaAdiada || undefined })
    if (ordenacao === 'menor-preco') lista = [...lista].sort((a, b) => a.preco - b.preco)
    else if (ordenacao === 'maior-preco') lista = [...lista].sort((a, b) => b.preco - a.preco)
    else lista = [...lista].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    return lista
  }, [imoveis, filtros, buscaAdiada, ordenacao])

  // Quando a busca por código não traz nada: o código existe no portfólio, mas
  // está fora dos demais filtros? Assim a mensagem orienta em vez de só dizer "não encontrado".
  const codigoForaDosFiltros = useMemo(
    () => (filtros.codigo && resultado.length === 0 ? imoveisComCodigo(imoveis, filtros.codigo).length > 0 : false),
    [imoveis, filtros.codigo, resultado.length]
  )

  const totalPages = Math.ceil(resultado.length / ITEMS_PER_PAGE)
  const paginado = resultado.slice((pagina - 1) * ITEMS_PER_PAGE, pagina * ITEMS_PER_PAGE)

  function limparFiltros() {
    setFiltros({})
    setBusca('')
    setCodigoDigitado('')
    setPagina(1)
  }

  function aplicarCodigo() {
    const codigo = normalizarCodigo(codigoDigitado)
    setFiltros((f) => ({ ...f, codigo: codigo || undefined }))
    setPagina(1)
    // No mobile o painel de filtros cobre a lista: fecha para mostrar o resultado.
    setSheetOpen(false)
  }

  function alterarCodigoDigitado(valor: string) {
    setCodigoDigitado(valor)
    // Apagar o código remove o filtro na hora (não exige outro Enter).
    if (!valor.trim() && filtros.codigo) {
      setFiltros((f) => ({ ...f, codigo: undefined }))
      setPagina(1)
    }
  }

  function manterSoOCodigo() {
    setFiltros((f) => ({ codigo: f.codigo }))
    setBusca('')
    setPagina(1)
  }

  // Função comum (não componente): só monta o elemento <FiltrosSidebar>, cujo tipo é estável.
  const filtrosSidebar = (emPainel = false) => (
    <FiltrosSidebar
      emPainel={emPainel}
      filtros={filtros}
      setFiltros={setFiltros}
      busca={busca}
      setBusca={setBusca}
      codigoDigitado={codigoDigitado}
      setCodigoDigitado={alterarCodigoDigitado}
      aplicarCodigo={aplicarCodigo}
      setPagina={setPagina}
      limparFiltros={limparFiltros}
      tiposDisponiveis={tiposDisponiveis}
      cidadesDisponiveis={cidadesDisponiveis}
    />
  )

  return (
    <div className="min-h-screen bg-[#F4F6F9]">
      {/* Page header */}
      <div className="bg-[#1C3E77] pt-24 md:pt-28 pb-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <h1 className="text-3xl font-extrabold text-white mb-2">Imóveis para Alugar</h1>
          <p className="text-blue-200">Encontre o imóvel ideal em Santa Catarina</p>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8">
        <div className="flex flex-col lg:flex-row gap-8">
          {/* Sidebar desktop */}
          <aside className="hidden lg:block w-72 shrink-0">
            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 sticky top-24">
              {filtrosSidebar()}
            </div>
          </aside>

          {/* Main */}
          <div className="flex-1 min-w-0">
            {/* Toolbar */}
            <div className="flex items-center justify-between gap-4 mb-6 flex-wrap">
              <p className="text-[#1E293B] font-semibold" aria-live="polite">
                <span className="text-[#1C3E77] font-bold">{resultado.length}</span> imóveis encontrados
                {filtros.codigo && (
                  <span className="ml-2 inline-flex items-center gap-1 align-middle text-xs font-mono font-medium text-[#1C3E77] bg-white border border-gray-200 rounded-full pl-3 pr-1 py-0.5">
                    Cód. {filtros.codigo}
                    <button
                      type="button"
                      onClick={() => alterarCodigoDigitado('')}
                      className="p-0.5 rounded-full text-gray-400 hover:text-[#E32618]"
                      aria-label={`Remover filtro do código ${filtros.codigo}`}
                    >
                      <X size={12} />
                    </button>
                  </span>
                )}
              </p>
              <div className="flex items-center gap-3">
                {/* Mobile filter button */}
                <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
                  <SheetTrigger className="lg:hidden flex items-center gap-2 bg-white border border-gray-200 rounded-xl px-4 py-2.5 text-sm font-semibold text-[#1E293B] shadow-sm hover:border-[#1C3E77] transition-colors">
                    <SlidersHorizontal size={16} />
                    Filtros
                  </SheetTrigger>
                  <SheetContent side="left" className="w-80 p-6 overflow-y-auto">
                    {filtrosSidebar(true)}
                  </SheetContent>
                </Sheet>

                {/* Ordenação */}
                <div className="relative">
                  <select
                    value={ordenacao}
                    onChange={(e) => { setOrdenacao(e.target.value); setPagina(1) }}
                    className="bg-white border border-gray-200 rounded-xl px-4 py-2.5 text-sm font-medium text-[#1E293B] shadow-sm appearance-none pr-8 focus:outline-none focus:ring-2 focus:ring-[#1C3E77]"
                  >
                    <option value="recente">Mais recente</option>
                    <option value="menor-preco">Menor preço</option>
                    <option value="maior-preco">Maior preço</option>
                  </select>
                  <ChevronDown size={14} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
                </div>
              </div>
            </div>

            {/* Grid */}
            {carregando ? (
              <div className="bg-white rounded-2xl p-12 text-center">
                <div className="w-8 h-8 border-4 border-[#1C3E77] border-t-transparent rounded-full animate-spin mx-auto mb-4" />
                <p className="text-gray-400 text-sm">Carregando imóveis...</p>
              </div>
            ) : erro ? (
              <div className="bg-white rounded-2xl p-12 text-center">
                <p className="text-gray-500 text-lg mb-2">Não foi possível carregar os imóveis agora</p>
                <p className="text-gray-400 text-sm">Tente novamente em instantes ou fale com a gente pelo WhatsApp.</p>
              </div>
            ) : paginado.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-5">
                {paginado.map((imovel) => (
                  <CardImovel key={imovel.id} imovel={imovel} />
                ))}
              </div>
            ) : filtros.codigo && codigoForaDosFiltros ? (
              <div className="bg-white rounded-2xl p-12 text-center">
                <p className="text-gray-400 text-lg mb-2">O imóvel de código {filtros.codigo} não aparece com os filtros selecionados</p>
                <p className="text-gray-400 text-sm mb-6">
                  <button onClick={manterSoOCodigo} className="text-[#1C3E77] underline">Ver o imóvel {filtros.codigo}</button>
                  {' '}sem os demais filtros
                </p>
              </div>
            ) : filtros.codigo ? (
              <div className="bg-white rounded-2xl p-12 text-center">
                <p className="text-gray-400 text-lg mb-2">Nenhum imóvel encontrado com o código {filtros.codigo}</p>
                <p className="text-gray-400 text-sm mb-6">
                  Confira o código informado — o imóvel pode já ter sido alugado. Você também pode{' '}
                  <button onClick={limparFiltros} className="text-[#1C3E77] underline">ver todos os imóveis</button>
                  {' '}ou falar com a gente pelo WhatsApp.
                </p>
              </div>
            ) : (
              <div className="bg-white rounded-2xl p-12 text-center">
                <p className="text-gray-400 text-lg mb-2">Nenhum imóvel encontrado</p>
                <p className="text-gray-400 text-sm mb-6">Tente ajustar os filtros ou{' '}
                  <button onClick={limparFiltros} className="text-[#1C3E77] underline">limpe os filtros</button>
                </p>
              </div>
            )}

            {/* Pagination */}
            {totalPages > 1 && (
              <div className="flex justify-center gap-2 mt-8">
                {Array.from({ length: totalPages }, (_, i) => i + 1).map((p) => (
                  <button
                    key={p}
                    onClick={() => { setPagina(p); window.scrollTo({ top: 0, behavior: 'smooth' }) }}
                    className={`w-10 h-10 rounded-xl font-semibold text-sm transition-colors ${
                      p === pagina ? 'bg-[#1C3E77] text-white' : 'bg-white text-[#1E293B] border border-gray-200 hover:border-[#1C3E77]'
                    }`}
                  >
                    {p}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

export function ImoveisBusca({ imoveisIniciais }: ImoveisBuscaProps) {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#F4F6F9] pt-24 md:pt-28 flex items-center justify-center"><div className="w-8 h-8 border-4 border-[#1C3E77] border-t-transparent rounded-full animate-spin" /></div>}>
      <ImoveisContent imoveisIniciais={imoveisIniciais} />
    </Suspense>
  )
}
