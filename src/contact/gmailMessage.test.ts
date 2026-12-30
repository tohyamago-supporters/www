import { describe, expect, it } from 'vitest'
import { buildRawMail } from './gmailMessage'

const decode = (base64: string) =>
  new TextDecoder().decode(
    Uint8Array.from(atob(base64), (c) => c.charCodeAt(0)),
  )
const decodeWords = (header: string) =>
  [...header.matchAll(/=\?UTF-8\?B\?(.+?)\?=/g)]
    .map(([, word]) => decode(word))
    .join('')

describe('buildRawMail', () => {
  const subject = `【お問い合わせ】${'𠮷野家'.repeat(20)}`
  const text = `一行目\n${'長い本文です。'.repeat(50)}`
  const raw = buildRawMail({
    fromName: '遠山郷応援会',
    from: 'form@example.org',
    to: 'to@example.org',
    replyTo: 'hanako@example.com',
    subject,
    text,
  })
  const mail = decode(raw.replace(/-/g, '+').replace(/_/g, '/'))
  const [head, body] = mail.split('\r\n\r\n')
  const headers = head.replace(/\r\n /g, ' ').split('\r\n')

  it('base64url で返し、宛先と返信先をヘッダーに入れる', () => {
    expect(raw).toMatch(/^[\w-]+$/)
    expect(headers).toContain('To: to@example.org')
    expect(headers).toContain('Reply-To: hanako@example.com')
    expect(headers[0]).toMatch(/^From: =\?.+\?= <form@example\.org>$/)
  })

  it('長い日本語の件名と本文を、行の長さの制限内で欠けずに表す', () => {
    const line = headers.find((h) => h.startsWith('Subject:'))!
    expect(decodeWords(line)).toBe(subject)
    expect(decode(body.replace(/\r\n/g, ''))).toBe(
      text.replaceAll('\n', '\r\n'),
    )
    for (const l of mail.split('\r\n')) expect(l.length).toBeLessThanOrEqual(98)
    for (const [word] of line.matchAll(/=\?\S+\?=/g))
      expect(word.length).toBeLessThanOrEqual(75)
  })
})
