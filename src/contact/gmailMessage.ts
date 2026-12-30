// Gmail API (users.messages.send) に渡す生メール (RFC 5322) を組み立てる。

export interface MailContent {
  fromName: string
  from: string
  to: string
  replyTo: string
  subject: string
  text: string
}

function toBase64(text: string): string {
  let binary = ''
  for (const byte of new TextEncoder().encode(text)) {
    binary += String.fromCharCode(byte)
  }
  return btoa(binary)
}

/**
 * 日本語を含むヘッダー値を RFC 2047 の encoded-word にする。1 語 75 文字以内の
 * 制限があるため、文字の途中で切れないように 10 文字 (最大 40 バイト) ずつ区切る。
 */
function encodeHeader(value: string): string {
  const characters = Array.from(value)
  const words: string[] = []
  for (let i = 0; i < characters.length; i += 10) {
    const chunk = characters.slice(i, i + 10).join('')
    words.push(`=?UTF-8?B?${toBase64(chunk)}?=`)
  }
  return words.join('\r\n ')
}

/** 生メールを base64url で返す (Gmail API の `raw` の形式)。 */
export function buildRawMail(mail: MailContent): string {
  const body = toBase64(mail.text.replace(/\r?\n/g, '\r\n'))
  const lines = [
    `From: ${encodeHeader(mail.fromName)} <${mail.from}>`,
    `To: ${mail.to}`,
    `Reply-To: ${mail.replyTo}`,
    `Subject: ${encodeHeader(mail.subject)}`,
    'MIME-Version: 1.0',
    'Content-Type: text/plain; charset=UTF-8',
    'Content-Transfer-Encoding: base64',
    '',
    ...(body.match(/.{1,76}/g) ?? []),
  ]
  return toBase64(lines.join('\r\n'))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '')
}
