interface Env {
  UPSTASH_REDIS_REST_URL: string
  UPSTASH_REDIS_REST_TOKEN: string
  API_URL: string
  WORKER_SECRET: string
}

interface KvResult {
  result: string | null
}

interface QrApiResult {
  targetUrl: string
  status: string
}

interface CfRequest extends Request {
  cf?: {
    country?: string
    city?: string
  }
}

export default {
  async fetch(request: CfRequest, env: Env): Promise<Response> {
    const url = new URL(request.url)
    const shortId = url.pathname.slice(1)

    if (!shortId || shortId === 'favicon.ico') {
      return Response.redirect('https://escanear.com.ar', 301)
    }

    // 1. Buscar en Redis KV
    const kvRes = await fetch(
      `${env.UPSTASH_REDIS_REST_URL}/get/qr:${shortId}`,
      { headers: { Authorization: `Bearer ${env.UPSTASH_REDIS_REST_TOKEN}` } }
    )
    const kvData = (await kvRes.json()) as KvResult
    let targetUrl = kvData.result

    // 2. Fallback a API si no está en cache
    if (!targetUrl) {
      const apiRes = await fetch(`${env.API_URL}/qr/redirect/${shortId}`)
      if (!apiRes.ok) return new Response('QR no encontrado', { status: 404 })
      const data = (await apiRes.json()) as QrApiResult
      if (data.status !== 'ACTIVE') return new Response('QR inactivo', { status: 410 })
      targetUrl = data.targetUrl
      // Guardar en cache (TTL 300s)
      await fetch(
        `${env.UPSTASH_REDIS_REST_URL}/setex/qr:${shortId}/300/${encodeURIComponent(targetUrl)}`,
        {
          method: 'POST',
          headers: { Authorization: `Bearer ${env.UPSTASH_REDIS_REST_TOKEN}` },
        }
      )
    }

    // 3. Registrar scan (async, no bloquea)
    void fetch(`${env.API_URL}/analytics/ingest`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Worker-Secret': env.WORKER_SECRET,
      },
      body: JSON.stringify({
        shortId,
        timestamp: new Date().toISOString(),
        userAgent: request.headers.get('User-Agent'),
        referer: request.headers.get('Referer'),
        country: request.cf?.country,
        city: request.cf?.city,
      }),
    })

    // 4. Redirigir
    return Response.redirect(targetUrl, 302)
  },
}
