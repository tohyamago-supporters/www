// POST /api/contact の処理。入力検証 → Turnstile 検証 → 当会宛てにメール送信。
// 問い合わせ内容はサイト側に保存せず、ログにも個人情報を残さない。
import { validateContactMessage } from './contactMessage'
import { buildRawMail } from './gmailMessage'

const SITEVERIFY_URL =
  'https://challenges.cloudflare.com/turnstile/v0/siteverify'
const GMAIL_SEND_URL =
  'https://gmail.googleapis.com/gmail/v1/users/me/messages/send'
const MAX_BODY_LENGTH = 32_000

export interface ContactEnv {
  /** Gmail API への鍵なし接続 (wrangler.toml の [[federated_credentials]]) */
  GMAIL?: { fetch(url: string, init: RequestInit): Promise<Response> }
  /** 送信に使う Workspace アカウント (wrangler.toml の [vars]) */
  CONTACT_FROM?: string
  /** 通知先アドレス (wrangler.toml の [vars]) */
  CONTACT_TO?: string
  /** Turnstile のシークレットキー (ランタイムシークレット) */
  TURNSTILE_SECRET_KEY?: string
}

const reply = (status: number, error?: string) =>
  Response.json(error ? { ok: false, error } : { ok: true }, {
    status,
    headers: { 'Cache-Control': 'no-store' },
  })

const SEND_FAILED =
  '送信できませんでした。お手数ですが、メールまたは電話でご連絡ください。'

async function verifyTurnstile(
  secret: string,
  token: string,
  ip: string | null,
): Promise<boolean> {
  const response = await fetch(SITEVERIFY_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      secret,
      response: token,
      ...(ip ? { remoteip: ip } : {}),
    }),
  })
  const result = (await response.json()) as { success?: boolean }
  return result.success === true
}

export async function handleContact(
  request: Request,
  env: ContactEnv,
): Promise<Response> {
  if (request.method !== 'POST') {
    return new Response(null, { status: 405, headers: { Allow: 'POST' } })
  }
  // JSON に限ることで、他サイトの <form> からの直接送信を受け付けない
  if (!request.headers.get('Content-Type')?.startsWith('application/json')) {
    return reply(415, '送信形式が正しくありません。')
  }

  const { GMAIL, CONTACT_FROM, CONTACT_TO, TURNSTILE_SECRET_KEY } = env
  if (!GMAIL || !CONTACT_FROM || !CONTACT_TO || !TURNSTILE_SECRET_KEY) {
    console.error('contact: 送信に必要な設定が不足しています')
    return reply(503, SEND_FAILED)
  }

  // 大きすぎる本文は読み込む前に断る。長さの申告が無い場合は読み込んだ後に確かめる
  if (Number(request.headers.get('Content-Length')) > MAX_BODY_LENGTH * 4) {
    return reply(413, 'お問い合わせ内容が長すぎます。')
  }

  let input: Record<string, unknown>
  try {
    const body = await request.text()
    if (body.length > MAX_BODY_LENGTH) {
      return reply(413, 'お問い合わせ内容が長すぎます。')
    }
    const parsed: unknown = JSON.parse(body)
    if (typeof parsed !== 'object' || parsed === null) throw new Error()
    input = parsed as Record<string, unknown>
  } catch {
    return reply(400, '送信形式が正しくありません。')
  }

  const result = validateContactMessage(input)
  if (!result.ok) return reply(400, result.error)

  const token = input['cf-turnstile-response']
  try {
    if (
      typeof token !== 'string' ||
      !token ||
      !(await verifyTurnstile(
        TURNSTILE_SECRET_KEY,
        token,
        request.headers.get('CF-Connecting-IP'),
      ))
    ) {
      return reply(
        403,
        '自動送信でないことを確認できませんでした。もう一度お試しください。',
      )
    }
  } catch {
    console.error('contact: Turnstile の検証に失敗しました')
    return reply(502, SEND_FAILED)
  }

  const { name, email, topic, message } = result.value
  try {
    const response = await GMAIL.fetch(GMAIL_SEND_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        raw: buildRawMail({
          fromName: '遠山郷応援会 お問い合わせフォーム',
          from: CONTACT_FROM,
          to: CONTACT_TO,
          // 受信したメールにそのまま返信すれば、問い合わせた方へ届く
          replyTo: email,
          subject: `【お問い合わせ】${topic}（${name} 様）`,
          text: [
            'ウェブサイトのフォームからお問い合わせがありました。',
            'このメールに返信すると、お問い合わせの方へ届きます。',
            '',
            `お名前: ${name}`,
            `メールアドレス: ${email}`,
            `種類: ${topic}`,
            '',
            message,
          ].join('\n'),
        }),
      }),
    })
    if (!response.ok) {
      // 応答の本文は宛先などを含みうるため、状態コードだけ記録する
      console.error('contact: Gmail が送信を拒否しました', response.status)
      return reply(502, SEND_FAILED)
    }
  } catch {
    console.error('contact: Gmail に接続できませんでした')
    return reply(502, SEND_FAILED)
  }
  return reply(200)
}
