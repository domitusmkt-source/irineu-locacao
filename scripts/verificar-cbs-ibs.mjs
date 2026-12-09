#!/usr/bin/env node
// Verifica, direto na API Simob/FlexPro, quais imóveis têm a característica
// "CBS e IBS" e como ela chega (grupo, tipo, valor, publicar) — para validar o
// cadastro feito na Flex antes/depois de publicar o site.
//
//   npm run simob:verificar-cbs-ibs            (todos os imóveis de locação)
//   npm run simob:verificar-cbs-ibs -- 1623    (só os códigos informados)
//
// Somente leitura. Usa SIMOB_BASE_URL/SIMOB_TOKEN do .env.local (ou do ambiente)
// e nunca imprime credenciais.
import { createRequire } from 'node:module'

const require = createRequire(import.meta.url)
const root = process.cwd()
require('@next/env').loadEnvConfig(root, true, { info: () => {}, error: console.error })
const BASE = (process.env.SIMOB_BASE_URL || '').replace(/\/+$/, '')
const TOKEN = process.env.SIMOB_TOKEN || ''
if (!BASE || !TOKEN) {
  console.error('✖ SIMOB_BASE_URL/SIMOB_TOKEN ausentes (.env.local).')
  process.exit(1)
}
const headers = { Authorization: `Bearer ${TOKEN}` }

// Mesma regra de src/lib/api/simob/caracteristicas.ts
const norm = (s) => String(s ?? '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').trim()
const isCbsIbs = (d) => /\bcbs\b/.test(norm(d)) && /\bibs\b/.test(norm(d))
const exibe = (c) => c.publicar !== false && norm(c.valor).length > 0 && !/^(nao|n|0|false|-)$/.test(norm(c.valor))

async function codigosDeLocacao() {
  const form = new FormData()
  form.set('data', JSON.stringify({ finalidade: 1, trazerCaracteristicas: 0, quantidadeImagens: 0, considerarPrevisaoSaida: false, offset: { firstResult: 0, maxResults: 500 } }))
  const res = await fetch(`${BASE}/v2/integracaoApi/imovel/filtro/categoria/caracteristicas`, { method: 'POST', headers, body: form })
  const json = await res.json()
  if (!json.success) throw new Error(json.message || `HTTP ${res.status}`)
  return json.result.map((i) => String(i.codigo))
}

async function detalhe(codigo, tentativas = 3) {
  for (let t = 1; ; t++) {
    const res = await fetch(`${BASE}/v2/integracaoApi/detalhes/imovel/${encodeURIComponent(codigo)}?considerarPrevisaoSaida=true&calcularValorAbono=true`, { headers })
    const json = await res.json().catch(() => ({}))
    if (json.success) return json.result?.[0]
    // Imóvel inexistente/indisponível: a Simob responde success:false com esta mensagem.
    if (/encontrar o im/i.test(json.message || '')) return { naoEncontrado: true }
    // A API recusa rajadas de requisições simultâneas: tenta de novo com pausa.
    if (t >= tentativas) return null
    await new Promise((r) => setTimeout(r, 800 * t))
  }
}

const codigos = process.argv.slice(2).length ? process.argv.slice(2) : await codigosDeLocacao()
console.log(`Verificando ${codigos.length} imóvel(is)…\n`)
const achados = []
let falhas = 0
const naoEncontrados = []
for (let i = 0; i < codigos.length; i += 4) {
  const lote = await Promise.all(codigos.slice(i, i + 4).map(async (c) => [c, await detalhe(c)]))
  for (const [codigo, d] of lote) {
    if (!d) { falhas++; continue }
    if (d.naoEncontrado) { naoEncontrados.push(codigo); continue }
    for (const c of d.caracteristicas || []) if (isCbsIbs(c.descricao)) achados.push({ codigo, c })
  }
}

if (!achados.length) {
  console.log('Nenhum imóvel com a característica "CBS e IBS" na API.')
  console.log('→ Confira se ela foi criada na Flex, vinculada ao imóvel, marcada como "Sim" e com "Publicar" ativo.')
} else {
  for (const { codigo, c } of achados) {
    console.log(`Cód. ${codigo.padEnd(6)} "${c.descricao}"  grupo=${c.grupo?.descricao ?? c.descricaoGrupo ?? '?'}  tipo=${c.tipo ?? c.tipoCaracteristica}  valor=${JSON.stringify(c.valor)}  publicar=${c.publicar}  → site ${exibe(c) ? 'EXIBE' : 'não exibe'} o aviso`)
  }
}
if (naoEncontrados.length) console.log(`\nCódigo(s) não encontrado(s) para locação: ${naoEncontrados.join(', ')}`)
if (falhas) console.log(`\n⚠ ${falhas} imóvel(is) não responderam (instabilidade da API); rode de novo para conferir.`)
