interface ApiRequest {
  method?: string
  query?: Record<string, string | string[] | undefined>
}

interface ApiResponse {
  status: (code: number) => ApiResponse
  setHeader: (name: string, value: string) => void
  json: (body: unknown) => void
  end: () => void
}

const CORS_HEADERS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
  'Content-Type': 'application/json; charset=utf-8',
}

function setCorsHeaders(res: ApiResponse) {
  for (const [key, value] of Object.entries(CORS_HEADERS)) {
    res.setHeader(key, value)
  }
}

export default async function handler(req: ApiRequest, res: ApiResponse) {
  setCorsHeaders(res)

  if (req.method === 'OPTIONS') {
    res.status(204).end()
    return
  }

  if (req.method !== 'GET') {
    res.status(405).json({ enabled: false, error: 'Método no permitido. Usa GET.' })
    return
  }

  const rawSlug = req.query?.slug
  const slug = (Array.isArray(rawSlug) ? rawSlug[0] : rawSlug)?.trim() || 'joyeria-miryan'

  const supabaseUrl = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').replace(/\/+$/, '')
  const supabaseAnonKey = process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY || ''

  if (!supabaseUrl || !supabaseAnonKey || supabaseUrl.includes('placeholder-project')) {
    res.status(503).json({
      enabled: false,
      error: 'Supabase no está configurado en las variables de entorno del servidor.',
    })
    return
  }

  try {
    const rpcResponse = await fetch(`${supabaseUrl}/rest/v1/rpc/get_public_catalog`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apikey: supabaseAnonKey,
        Authorization: `Bearer ${supabaseAnonKey}`,
      },
      body: JSON.stringify({ p_slug: slug }),
    })

    if (!rpcResponse.ok) {
      const detail = await rpcResponse.text()
      res.status(502).json({
        enabled: false,
        error: 'No se pudo consultar el catálogo en Supabase.',
        detail,
      })
      return
    }

    const payload = (await rpcResponse.json()) as { enabled?: boolean; error?: string } | null

    if (!payload || !payload.enabled) {
      res.setHeader('Cache-Control', 'no-store')
      res.status(404).json({
        enabled: false,
        error: payload?.error || 'Catálogo no disponible o desactivado.',
      })
      return
    }

    res.setHeader('Cache-Control', 'public, s-maxage=60, stale-while-revalidate=300')
    res.status(200).json(payload)
  } catch {
    res.status(500).json({
      enabled: false,
      error: 'Error interno al obtener el catálogo público.',
    })
  }
}
