import { vi } from 'vitest'

/** Resposta JSON da API falsa. */
export const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })

/**
 * Troca o `fetch` por uma API falsa que responde por "MÉTODO /caminho"
 * (`'POST /api/users'`). Chamada a uma rota não prevista falha o teste. Para
 * simular uma API lenta, a rota devolve uma promessa e o teste a resolve.
 */
export function stubApi(routes: Record<string, () => Response | Promise<Response>>) {
  const fetchMock = vi.fn<typeof fetch>(async (input, init) => {
    const key = `${init?.method ?? 'GET'} ${String(input)}`
    const route = routes[key]
    if (!route) throw new Error(`Chamada inesperada à API: ${key}`)
    return route()
  })
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}
