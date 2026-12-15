// Arquivo de imóveis para os portais (formato VRSync, aceito por ZAP/Viva Real/OLX, Imovelweb e Chaves na Mão).
// Endereços: /feeds/grupo-olx.xml, /feeds/chaves-na-mao.xml, /feeds/imovelweb.xml
// Entram só os imóveis publicados, disponíveis e marcados para aquele portal na tela "Divulgar" do painel.
// Gerado no build; o painel reconstrói o site quando um imóvel ou a divulgação muda.
import type { APIRoute, GetStaticPaths } from 'astro';
import { PAINEL, SITE } from '../../config';

const PORTAIS = { 'grupo-olx': 'grupo_olx', 'chaves-na-mao': 'chaves_na_mao', imovelweb: 'imovelweb' } as const;

export const getStaticPaths = (() => Object.keys(PORTAIS).map((portal) => ({ params: { portal } }))) satisfies GetStaticPaths;

type Linha = {
  slug: string; titulo: string; finalidade: 'Venda' | 'Aluguel'; tipo: string; preco: number; bairro: string; cidade: string;
  quartos: number; suites: number; banheiros: number; vagas: number; area: number; capa: string | null; fotos: string[];
  descricao: string; condominio: number | null; iptu_anual: number | null; cep: string | null; logradouro: string | null;
  numero: string | null; mostrar_rua_portais: boolean; atualizado_em: string; corretor_nome: string | null; portais: string[];
};

let cache: Promise<Linha[]> | null = null;
function buscar() {
  cache ??= (async () => {
    const url = process.env.PORTAIS_API_URL || `${PAINEL.url}/rest/v1/imoveis_portais?select=*`;
    const r = await fetch(url, { headers: { apikey: PAINEL.chave } });
    if (!r.ok) throw new Error(`Painel respondeu ${r.status} ao buscar imóveis dos portais: ${await r.text()}`);
    return (await r.json()) as Linha[];
  })();
  return cache;
}

const TIPO: Record<string, [string, string]> = {
  Casa: ['Residential', 'Residential / Home'],
  Apartamento: ['Residential', 'Residential / Apartment'],
  Terreno: ['Residential', 'Residential / Land Lot'],
  Comercial: ['Commercial', 'Commercial / Business'],
  Chácara: ['Residential', 'Residential / Farm Ranch'],
};
const UF: Record<string, string> = { SP: 'São Paulo' };

const esc = (s: unknown) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const cdata = (s: string) => `<![CDATA[${s.replace(/]]>/g, ']]]]><![CDATA[>')}]]>`;
// markdown simples do painel → texto corrido
const textoPuro = (md: string) => md.replace(/\r\n/g, '\n').replace(/\*\*(.+?)\*\*/g, '$1').replace(/^\s*[-*] /gm, '• ').replace(/\n{3,}/g, '\n\n').trim();
const absoluta = (u: string) => (u.startsWith('http') ? u : new URL(u, 'https://oliveirasnegociosimob.com.br').href);

function cidadeUf(cidade: string) {
  const m = cidade.match(/^(.*?)\s*[–-]\s*([A-Z]{2})$/);
  return m ? { cidade: m[1].trim(), uf: m[2] } : { cidade: cidade.trim(), uf: 'SP' };
}

function listing(i: Linha) {
  const [uso, tipo] = TIPO[i.tipo] ?? TIPO.Casa;
  const { cidade, uf } = cidadeUf(i.cidade);
  const fotos = [i.capa, ...(i.fotos || [])].filter(Boolean) as string[];
  const terreno = i.tipo === 'Terreno';
  const preco = i.finalidade === 'Aluguel'
    ? `<RentalPrice currency="BRL" period="Monthly">${Math.round(i.preco)}</RentalPrice>`
    : `<ListPrice currency="BRL">${Math.round(i.preco)}</ListPrice>`;
  return `
    <Listing>
      <ListingID>${esc(i.slug)}</ListingID>
      <Title>${cdata(i.titulo)}</Title>
      <TransactionType>${i.finalidade === 'Aluguel' ? 'For Rent' : 'For Sale'}</TransactionType>
      <PublicationType>STANDARD</PublicationType>
      <DetailViewUrl>${esc(`https://oliveirasnegociosimob.com.br/imoveis/${i.slug}/`)}</DetailViewUrl>
      <Media>
${fotos.map((f, n) => `        <Item medium="image"${n === 0 ? ' primary="true"' : ''}>${esc(absoluta(f))}</Item>`).join('\n')}
      </Media>
      <Details>
        <UsageType>${uso}</UsageType>
        <PropertyType>${tipo}</PropertyType>
        <Description>${cdata(textoPuro(i.descricao || i.titulo))}</Description>
        ${preco}
        ${i.condominio ? `<PropertyAdministrationFee currency="BRL">${Math.round(i.condominio)}</PropertyAdministrationFee>` : ''}
        ${i.iptu_anual ? `<Iptu currency="BRL" period="Yearly">${Math.round(i.iptu_anual)}</Iptu>` : ''}
        ${terreno ? `<LotArea unit="square metres">${i.area}</LotArea>` : `<LivingArea unit="square metres">${i.area}</LivingArea>`}
        ${terreno ? '' : `<Bedrooms>${i.quartos || 0}</Bedrooms>
        <Bathrooms>${i.banheiros || 0}</Bathrooms>
        <Suites>${i.suites || 0}</Suites>
        <Garage type="Parking Space">${i.vagas || 0}</Garage>`}
      </Details>
      <Location displayAddress="${i.mostrar_rua_portais && i.logradouro ? 'All' : 'Neighborhood'}">
        <Country abbreviation="BR">Brasil</Country>
        <State abbreviation="${uf}">${esc(UF[uf] ?? uf)}</State>
        <City>${esc(cidade)}</City>
        <Neighborhood>${esc(i.bairro)}</Neighborhood>
        ${i.logradouro ? `<Address>${esc(i.logradouro)}</Address>` : ''}
        ${i.numero ? `<StreetNumber>${esc(i.numero)}</StreetNumber>` : ''}
        ${i.cep ? `<PostalCode>${esc(i.cep.replace(/\D/g, ''))}</PostalCode>` : ''}
      </Location>
      <ContactInfo>
        <Name>${esc(SITE.marca)}</Name>
        ${SITE.email ? `<Email>${esc(SITE.email)}</Email>` : ''}
        <Telephone>${esc(SITE.whatsapp.replace(/^55/, ''))}</Telephone>
      </ContactInfo>
    </Listing>`.replace(/\n\s*\n/g, '\n');
}

export const GET: APIRoute = async ({ params }) => {
  const canal = PORTAIS[params.portal as keyof typeof PORTAIS];
  const imoveis = (await buscar()).filter((i) => i.portais.includes(canal));
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<ListingDataFeed xmlns="http://www.vivareal.com/schemas/1.0/VRSync" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xsi:schemaLocation="http://www.vivareal.com/schemas/1.0/VRSync http://xml.vivareal.com/vrsync.xsd">
  <Header>
    <Provider>${esc(SITE.marca)}</Provider>
    ${SITE.email ? `<Email>${esc(SITE.email)}</Email>` : ''}
    <ContactName>${esc(SITE.marca)}</ContactName>
    <PublishDate>${new Date().toISOString().slice(0, 19)}</PublishDate>
    <Telephone>${esc(SITE.whatsapp.replace(/^55/, ''))}</Telephone>
  </Header>
  <Listings>${imoveis.map(listing).join('')}
  </Listings>
</ListingDataFeed>
`;
  return new Response(xml, { headers: { 'Content-Type': 'application/xml; charset=utf-8' } });
};
