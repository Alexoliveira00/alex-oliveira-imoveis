// Cloudflare Pages: domínio antigo e "www" → domínio oficial (301 = mudança permanente; o Google transfere a relevância).
// (Na Cloudflare o _redirects não aceita regra por domínio; por isso fica aqui.)
const PRINCIPAL = 'oliveirasnegociosimob.com.br';
const REDIRECIONAR = new Set(['www.oliveirasnegociosimob.com.br', 'aoliveiracorretor.com.br', 'www.aoliveiracorretor.com.br']);

export async function onRequest({ request, next }) {
  const url = new URL(request.url);
  if (REDIRECIONAR.has(url.hostname)) {
    url.protocol = 'https:';
    url.hostname = PRINCIPAL;
    url.port = '';
    return Response.redirect(url.toString(), 301);
  }
  return next();
}
