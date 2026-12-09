import { parseBrNumber, toTitleCasePtBr } from './parse'
import type { SimobCaracteristica } from './types'

/**
 * A API Simob não tem campos fixos para quartos/banheiros/vagas/área — cada
 * imobiliária cadastra suas próprias "características" (id livre) e só a
 * descrição é padronizada. Por isso extraímos esses valores por palavra-chave
 * na descrição, em vez de por id (que varia por imobiliária).
 */

function norm(descricao: string): string {
  return descricao
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .trim()
}

function acharValor(caracteristicas: SimobCaracteristica[], predicate: (descNorm: string) => boolean): string | undefined {
  const item = caracteristicas.find((c) => predicate(norm(c.descricao || '')))
  return item?.valor
}

/**
 * Característica "CBS e IBS" (reforma tributária), cadastrada pela imobiliária
 * na Simob/Flex. Reconhecida pela descrição — como as demais, o id varia — desde
 * que contenha as siglas CBS e IBS (ex.: "CBS e IBS", "CBS/IBS", "IBS e CBS").
 */
export function isCaracteristicaCbsIbs(descricao: string | undefined | null): boolean {
  const d = norm(descricao || '')
  return /\bcbs\b/.test(d) && /\bibs\b/.test(d)
}

/** Valores que indicam "não marcado" numa característica Sim/Não ou de texto. */
const VALOR_NEGATIVO = /^(nao|n|0|false|-)$/

/**
 * `true` quando o imóvel tem a característica "CBS e IBS" publicada e marcada.
 * Aceita Sim/Não ("Sim"/"1") ou texto preenchido; vazio, "Não" ou "0" = sem aviso,
 * e `publicar: false` (despublicada na Flex) também = sem aviso. O valor em si
 * nunca é exibido nem usado em cálculo.
 */
export function extrairAvisoCbsIbs(caracteristicas: SimobCaracteristica[] | undefined): boolean {
  return (caracteristicas || []).some((c) => {
    if (!isCaracteristicaCbsIbs(c.descricao)) return false
    if (c.publicar === false) return false
    const valor = norm(String(c.valor ?? ''))
    return valor.length > 0 && !VALOR_NEGATIVO.test(valor)
  })
}

const GRUPO_VALORES_ID = 2

/**
 * Itens Sim/Não que são custos, não atributos do imóvel: tudo do grupo "Valores"
 * (ex.: "Seguro Incêndio - Sob Consulta") e marcações de taxa/seguro cadastradas
 * em outros grupos (ex.: "Taxas", no grupo "Físicas"). Não entram em "Diferenciais".
 */
function isCustoOuTaxa(c: SimobCaracteristica): boolean {
  if ((c.grupo?.id ?? c.idGrupo) === GRUPO_VALORES_ID) return true
  return /\b(taxas?|seguros?)\b/.test(norm(c.descricao || ''))
}

export interface CaracteristicasExtraidas {
  quartos?: number
  banheiros?: number
  vagas?: number
  area?: number
  diferenciais: string[]
}

export function extrairCaracteristicas(caracteristicas: SimobCaracteristica[] | undefined): CaracteristicasExtraidas {
  const lista = caracteristicas || []

  const quartosRaw = acharValor(lista, (d) => (d.includes('dormitorio') || d.includes('quarto')) && !d.includes('suite'))
  const banheirosRaw = acharValor(lista, (d) => d.includes('banheiro'))
  const areaRaw =
    acharValor(lista, (d) => d.includes('area') && d.includes('unidade')) ??
    acharValor(lista, (d) => d.includes('area') && d.includes('privativa')) ??
    acharValor(lista, (d) => d.includes('area') && d.includes('total'))

  let vagas: number | undefined
  const vagasNumRaw = acharValor(lista, (d) => d.includes('vaga'))
  if (vagasNumRaw !== undefined) {
    vagas = parseBrNumber(vagasNumRaw)
  } else {
    const garagemRaw = acharValor(lista, (d) => d.includes('garagem'))
    if (garagemRaw !== undefined) {
      vagas = /sim/i.test(garagemRaw) ? 1 : 0
    }
  }

  // "Diferenciais": características do tipo Sim/Não marcadas como "Sim".
  const diferenciais = lista
    .filter((c) => {
      const tipo = c.tipoCaracteristica ?? c.tipo
      // CBS e IBS é um aviso tributário exibido junto aos valores, não um diferencial.
      return tipo === 1 && /sim/i.test(c.valor || '') && !isCaracteristicaCbsIbs(c.descricao) && !isCustoOuTaxa(c)
    })
    .map((c) => toTitleCasePtBr(c.descricao))
    .filter(Boolean)

  return {
    quartos: parseBrNumber(quartosRaw),
    banheiros: parseBrNumber(banheirosRaw),
    vagas,
    area: parseBrNumber(areaRaw),
    diferenciais: Array.from(new Set(diferenciais)),
  }
}
