// 問い合わせフォーム専用 Worker のエントリ (設定は workers/contact/wrangler.toml)。
// サイト本体とは別の Worker にし、/api/contact へのリクエストだけを受ける。
import { handleContact, type ContactEnv } from './contactHandler'

export default {
  fetch(request: Request, env: ContactEnv): Promise<Response> {
    return handleContact(request, env)
  },
}
