import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { handleContact } from './contactHandler'
import { buildRawMail } from './gmailMessage'
import worker from './worker'

const body = {
  name: '遠山 花子',
  email: 'hanako@example.com',
  topic: '活動への参加',
  message: '持ち物を教えてください。',
  'cf-turnstile-response': 'token',
}

const post = (data: unknown, type = 'application/json') =>
  new Request('https://www.tohyamago.org/api/contact', {
    method: 'POST',
    headers: { 'Content-Type': type, 'CF-Connecting-IP': '192.0.2.1' },
    body: typeof data === 'string' ? data : JSON.stringify(data),
  })

const send = vi.fn()
const siteverify = vi.fn()
const env = {
  GMAIL: { fetch: send },
  CONTACT_FROM: 'form@example.org',
  CONTACT_TO: 'to@example.org',
  TURNSTILE_SECRET_KEY: 'secret',
}

beforeEach(() => {
  send.mockReset().mockImplementation(async () => Response.json({ id: '1' }))
  siteverify
    .mockReset()
    .mockImplementation(async () => Response.json({ success: true }))
  vi.stubGlobal('fetch', siteverify)
  vi.spyOn(console, 'error').mockImplementation(() => {})
})
afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('handleContact', () => {
  it('検証を通った内容を、返信先を問い合わせた方にして送信する', async () => {
    const response = await handleContact(post(body), env)

    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({ ok: true })
    expect(JSON.parse(siteverify.mock.calls[0][1].body)).toEqual({
      secret: 'secret',
      response: 'token',
      remoteip: '192.0.2.1',
    })
    expect(send).toHaveBeenCalledOnce()
    const [url, init] = send.mock.calls[0]
    expect(url).toBe(
      'https://gmail.googleapis.com/gmail/v1/users/me/messages/send',
    )
    expect(JSON.parse(init.body).raw).toBe(
      buildRawMail({
        fromName: '遠山郷応援会 お問い合わせフォーム',
        from: 'form@example.org',
        to: 'to@example.org',
        replyTo: 'hanako@example.com',
        subject: '【お問い合わせ】活動への参加（遠山 花子 様）',
        text: [
          'ウェブサイトのフォームからお問い合わせがありました。',
          'このメールに返信すると、お問い合わせの方へ届きます。',
          '',
          'お名前: 遠山 花子',
          'メールアドレス: hanako@example.com',
          '種類: 活動への参加',
          '',
          '持ち物を教えてください。',
        ].join('\n'),
      }),
    )
  })

  it('Turnstile が不合格なら送信しない', async () => {
    siteverify.mockResolvedValue(Response.json({ success: false }))
    expect((await handleContact(post(body), env)).status).toBe(403)
    expect(send).not.toHaveBeenCalled()
  })

  it('確認トークンが無ければ検証サーバーへ問い合わせずに断る', async () => {
    const response = await handleContact(
      post({ ...body, 'cf-turnstile-response': '' }),
      env,
    )
    expect(response.status).toBe(403)
    expect(siteverify).not.toHaveBeenCalled()
  })

  it.each([
    ['入力の不備', { ...body, email: 'x' }, 400],
    ['壊れた JSON', '{', 400],
    ['null', 'null', 400],
    ['大きすぎる本文', 'x'.repeat(40_000), 413],
  ])('%sは送信しない', async (_label, data, status) => {
    expect((await handleContact(post(data), env)).status).toBe(status)
    expect(send).not.toHaveBeenCalled()
  })

  it('長さの申告が大きすぎる本文は読み込まずに断る', async () => {
    const request = post(body)
    request.headers.set('Content-Length', '1000000')
    expect((await handleContact(request, env)).status).toBe(413)
    expect(request.bodyUsed).toBe(false)
  })

  it('フォーム形式の直接送信と POST 以外を断る', async () => {
    const form = post('name=a', 'application/x-www-form-urlencoded')
    expect((await handleContact(form, env)).status).toBe(415)
    const get = new Request('https://www.tohyamago.org/api/contact')
    expect((await handleContact(get, env)).status).toBe(405)
  })

  it('設定が足りなければ 503 を返す', async () => {
    const response = await handleContact(post(body), {
      ...env,
      CONTACT_TO: undefined,
    })
    expect(response.status).toBe(503)
  })

  it('送信や検証の障害を成功と扱わず、個人情報をログに残さない', async () => {
    send.mockResolvedValue(
      Response.json({ error: 'hanako@example.com' }, { status: 403 }),
    )
    expect((await handleContact(post(body), env)).status).toBe(502)
    send.mockRejectedValue(new Error('hanako@example.com'))
    expect((await handleContact(post(body), env)).status).toBe(502)
    siteverify.mockRejectedValue(new Error('down'))
    expect((await handleContact(post(body), env)).status).toBe(502)
    expect(JSON.stringify(vi.mocked(console.error).mock.calls)).not.toContain(
      'hanako',
    )
  })
})

describe('worker', () => {
  it('リクエストを問い合わせの処理に渡す', async () => {
    expect((await worker.fetch(post(body), env)).status).toBe(200)
  })
})
