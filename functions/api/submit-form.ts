interface Env {
  APPS_SCRIPT_URL?: string;
}

const FALLBACK_URL = 'https://script.google.com/macros/s/AKfycbyxQUW8uO_zLxphyCAwK7m4ew4aExanEKYU1ytqk5Ekah5i845b5KMRb6gEgKW9byXK/exec';

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const targetUrl = env.APPS_SCRIPT_URL || FALLBACK_URL;

  let payload: Record<string, unknown>;
  try {
    payload = await request.json();
  } catch {
    return Response.json({ success: false, error: 'Body inválido (JSON esperado)' }, { status: 400 });
  }

  // Apps Script V2 lê body como JSON (JSON.parse no postData.contents).
  // Mapeia "whatsapp" → "telefone" (campo esperado pelo script V2).
  const { whatsapp, ...rest } = payload as Record<string, unknown>;
  const upstreamPayload = whatsapp !== undefined
    ? { ...rest, telefone: whatsapp }
    : payload;

  let upstream: Response;
  try {
    upstream = await fetch(targetUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=UTF-8' },
      body: JSON.stringify(upstreamPayload),
      redirect: 'manual',
    });
  } catch (err) {
    return Response.json(
      { success: false, error: `Falha ao chamar Apps Script: ${(err as Error).message}` },
      { status: 502 },
    );
  }

  // Apps Script V2 retorna 302 redirect após processar — lead já foi gravado.
  // Tratamos 2xx OU 302/303 como sucesso.
  const isRedirect = upstream.status >= 300 && upstream.status < 400;
  if (!upstream.ok && !isRedirect) {
    const text = await upstream.text();
    return Response.json(
      { success: false, error: `Apps Script retornou ${upstream.status}`, upstreamBody: text.slice(0, 200) },
      { status: 502 },
    );
  }

  return Response.json({ success: true }, { status: 200 });
};

export const onRequest: PagesFunction = () =>
  new Response('Method Not Allowed', { status: 405, headers: { Allow: 'POST' } });
