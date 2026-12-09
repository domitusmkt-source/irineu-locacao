'use client'
import { useEffect, useId, useRef, useState, type FormEvent } from 'react'
import { useRouter } from 'next/navigation'
import { AnimatePresence, motion } from 'framer-motion'
import { Search } from 'lucide-react'
import { normalizarCodigo } from '@/lib/api/simob/filtro'

/**
 * Destino da pesquisa do cabeçalho. Número puro ou com prefixo ("Cód. 1623",
 * "#1623", "Ref 1623") vai para a busca por código (correspondência exata);
 * o resto (bairro, cidade, palavra-chave) vai para a busca textual — que também
 * encontra códigos alfanuméricos exatos.
 */
export function destinoBusca(consulta: string): string | null {
  const texto = consulta.trim()
  if (!texto) return null
  const codigo = normalizarCodigo(texto)
  const temPrefixoDeCodigo = /^(c[oó]d(igo)?|ref(er[eê]ncia)?)\b|^#/i.test(texto)
  if (codigo && (temPrefixoDeCodigo || /^\d+$/.test(codigo))) {
    return `/imoveis?codigo=${encodeURIComponent(codigo)}`
  }
  return `/imoveis?busca=${encodeURIComponent(texto)}`
}

interface PainelBuscaProps {
  aberto: boolean
  onFechar: () => void
}

/**
 * Painel de pesquisa que desce do cabeçalho. Componente de módulo (não declarado
 * dentro do Header), com estado próprio: digitar não re-renderiza o cabeçalho e
 * o input nunca é recriado — o foco é dado uma única vez, ao abrir.
 */
export function PainelBusca({ aberto, onFechar }: PainelBuscaProps) {
  const router = useRouter()
  const [consulta, setConsulta] = useState('')
  const inputRef = useRef<HTMLInputElement>(null)
  const id = useId()

  useEffect(() => {
    if (!aberto) return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onFechar() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [aberto, onFechar])

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const destino = destinoBusca(consulta)
    if (!destino) { inputRef.current?.focus(); return }
    onFechar()
    setConsulta('')
    router.push(destino)
  }

  return (
    <AnimatePresence>
      {aberto && (
        <>
          {/* Fundo: clicar fora fecha */}
          <motion.div
            className="fixed inset-0 top-24 md:top-28 bg-[#0D2853]/30 backdrop-blur-[2px] z-30"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={onFechar}
            aria-hidden="true"
          />
          <motion.div
            className="absolute left-0 right-0 top-full z-40 bg-white border-t border-gray-100 shadow-[0_12px_30px_rgba(13,40,83,0.12)]"
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.2, ease: 'easeOut' }}
          >
            <form
              role="search"
              aria-label="Pesquisar imóveis"
              onSubmit={onSubmit}
              className="max-w-3xl mx-auto px-4 sm:px-6 py-5 md:py-6"
            >
              <label htmlFor={id} className="block text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">
                Pesquisar imóveis
              </label>
              <div className="flex items-center gap-2 sm:gap-3">
                <div className="relative flex-1 min-w-0">
                  <Search size={20} className="absolute left-4 top-1/2 -translate-y-1/2 text-[#1C3E77]" aria-hidden="true" />
                  <input
                    ref={inputRef}
                    id={id}
                    type="search"
                    value={consulta}
                    onChange={(e) => setConsulta(e.target.value)}
                    placeholder="Código, bairro ou cidade"
                    autoComplete="off"
                    enterKeyHint="search"
                    autoFocus
                    className="w-full h-12 md:h-14 rounded-xl border border-gray-200 bg-[#F4F6F9] pl-12 pr-4 text-base text-[#1E293B] placeholder:text-gray-400 placeholder:text-sm md:placeholder:text-base focus:outline-none focus:border-[#1C3E77] focus:ring-2 focus:ring-[#1C3E77]/20 focus:bg-white transition-colors"
                  />
                </div>
                <button
                  type="submit"
                  className="h-12 md:h-14 shrink-0 rounded-xl bg-[#1C3E77] hover:bg-[#0D2853] text-white font-bold text-sm px-4 sm:px-6 flex items-center gap-2 transition-colors"
                >
                  <Search size={18} aria-hidden="true" />
                  <span className="hidden sm:inline">Buscar</span>
                  <span className="sr-only sm:hidden">Buscar</span>
                </button>
              </div>
              <p className="text-xs text-gray-400 mt-2">Também por palavra-chave. Ex.: 1623 · Itinga · Joinville · apartamento</p>
            </form>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  )
}
