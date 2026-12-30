// Cloudflare Worker のエントリ。静的ファイルは [assets] がそのまま配信し、
// この Worker が動くのは /api/* (wrangler.toml の run_worker_first) と、
// 該当ファイルが無いリクエストだけ。
import { handleContact, type ContactEnv } from './contact/contactHandler'

interface Env extends ContactEnv {
  ASSETS: { fetch(request: Request): Promise<Response> }
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const { pathname } = new URL(request.url)
    if (pathname === '/api/contact') return handleContact(request, env)
    return env.ASSETS.fetch(request)
  },
}
