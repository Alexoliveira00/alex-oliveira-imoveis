import { defineCollection, z } from 'astro:content';
import type { Loader } from 'astro/loaders';
import { CORRETOR_IDS, PAINEL } from './config';

// Os imóveis são cadastrados no painel (painel.oliveirasnegociosimob.com.br) e lidos daqui
// na hora de montar o site. O painel pede um novo build sozinho quando um imóvel muda.
// Se o painel não responder, o build FALHA de propósito: a Netlify mantém o site anterior no ar.
const doPainel: Loader = {
  name: 'imoveis-do-painel',
  async load({ store, parseData, renderMarkdown, logger }) {
    const url = process.env.IMOVEIS_API_URL || `${PAINEL.url}/rest/v1/imoveis_site?select=*`;
    const r = await fetch(url, { headers: { apikey: PAINEL.chave } });
    if (!r.ok) throw new Error(`Painel respondeu ${r.status} ao buscar os imóveis: ${await r.text()}`);
    const linhas: Record<string, any>[] = await r.json();
    store.clear();
    for (const l of linhas) {
      const data = await parseData({
        id: l.slug,
        data: {
          titulo: l.titulo, finalidade: l.finalidade, tipo: l.tipo, preco: Number(l.preco),
          bairro: l.bairro, cidade: l.cidade, quartos: l.quartos, banheiros: l.banheiros, vagas: l.vagas,
          area: Number(l.area), capa: l.capa, fotos: l.fotos ?? [], destaque: l.destaque, disponivel: l.disponivel,
          data: l.data,
          corretor: (CORRETOR_IDS as readonly string[]).includes(l.corretor) ? l.corretor : CORRETOR_IDS[0],
        },
      });
      store.set({ id: l.slug, data, body: l.descricao ?? '', rendered: await renderMarkdown(l.descricao ?? '') });
    }
    logger.info(`${linhas.length} imóvel(is) carregado(s) do painel`);
  },
};

const imoveis = defineCollection({
  loader: doPainel,
  schema: z.object({
    titulo: z.string(),
    finalidade: z.enum(['Venda', 'Aluguel']),
    tipo: z.enum(['Casa', 'Apartamento', 'Terreno', 'Comercial', 'Chácara']),
    preco: z.number(),
    bairro: z.string(),
    cidade: z.string(),
    quartos: z.number().default(0),
    banheiros: z.number().default(0),
    vagas: z.number().default(0),
    area: z.number(),
    capa: z.string(),
    fotos: z.array(z.string()).default([]),
    destaque: z.boolean().default(false),
    disponivel: z.boolean().default(true),
    data: z.coerce.date(),
    corretor: z.enum(CORRETOR_IDS).default(CORRETOR_IDS[0]), // id de src/config.ts (CORRETORES)
  }),
});

export const collections = { imoveis };
