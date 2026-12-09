import type { CategoriaImovel, FiltrosImovel, Imovel } from '@/types/imovel'

// Módulo puro (sem I/O nem variáveis de ambiente) para poder ser importado
// com segurança tanto no servidor quanto em client components.

/** Código comercial do imóvel (campo `codigo` da Simob), como texto — nunca convertido em número. */
export function codigoDoImovel(imovel: Imovel): string {
  return (imovel.codigoSimob ?? imovel.id).trim().toUpperCase()
}

/**
 * Normaliza o que o usuário digitou no campo "Código do imóvel": tira espaços e
 * prefixos comuns copiados de placas/anúncios ("Cód. 1623", "Ref: 1623", "#1623").
 * Letras e zeros à esquerda são preservados.
 */
export function normalizarCodigo(raw: string): string {
  return raw
    .trim()
    .replace(/^(c[oó]d(igo)?|ref(er[eê]ncia)?)\s*[.:]?\s*/i, '')
    .replace(/^#\s*/, '')
    .replace(/\s+/g, '')
    .toUpperCase()
}

const semZerosAEsquerda = (codigo: string) => codigo.replace(/^0+(?=.)/, '')

/**
 * Imóveis cujo código corresponde à consulta. Correspondência exata tem
 * prioridade; só se nenhum código for exatamente igual é que se aceita a
 * equivalência ignorando zeros à esquerda (ex.: "01623" ↔ "1623").
 */
export function imoveisComCodigo(imoveis: Imovel[], consulta: string): Imovel[] {
  const codigo = normalizarCodigo(consulta)
  if (!codigo) return imoveis
  const exatos = imoveis.filter((i) => codigoDoImovel(i) === codigo)
  if (exatos.length > 0) return exatos
  const alvo = semZerosAEsquerda(codigo)
  return imoveis.filter((i) => semZerosAEsquerda(codigoDoImovel(i)) === alvo)
}

export function filtrarImoveis(imoveis: Imovel[], filtros: FiltrosImovel): Imovel[] {
  const base = filtros.codigo ? imoveisComCodigo(imoveis, filtros.codigo) : imoveis
  return base.filter((i) => {
    if (filtros.cidade && i.cidade !== filtros.cidade) return false
    if (filtros.bairro && !i.bairro.toLowerCase().includes(filtros.bairro.toLowerCase())) return false
    // startsWith: um link "tipo=casa" deve casar com "casa-residencial" e "casa-comercial".
    if (filtros.tipo && !i.tipo.startsWith(filtros.tipo)) return false
    if (filtros.categoria && i.categoria !== (filtros.categoria as CategoriaImovel)) return false
    if (filtros.precoMin && i.preco < filtros.precoMin) return false
    if (filtros.precoMax && i.preco > filtros.precoMax) return false
    if (filtros.quartos && (i.quartos || 0) < filtros.quartos) return false
    if (filtros.vagas && (i.vagas || 0) < filtros.vagas) return false
    if (filtros.busca) {
      const q = filtros.busca.trim().toLowerCase()
      if (
        q &&
        !i.titulo.toLowerCase().includes(q) &&
        !i.cidade.toLowerCase().includes(q) &&
        !i.bairro.toLowerCase().includes(q) &&
        !i.descricao.toLowerCase().includes(q) &&
        // Quem digita o código no campo de busca geral também encontra o imóvel.
        codigoDoImovel(i) !== normalizarCodigo(q)
      )
        return false
    }
    return true
  })
}
