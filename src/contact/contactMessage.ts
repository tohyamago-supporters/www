// 問い合わせフォームの入力定義と検証。ブラウザ (contact.astro) と
// Worker (contactHandler.ts) の両方から参照し、項目や上限のずれを防ぐ。

export const CONTACT_TOPICS = [
  '活動への参加',
  '寄付・入会',
  '成果品・オンラインショップ',
  '取材・連携',
  'その他',
] as const

export const CONTACT_LIMITS = { name: 100, email: 254, message: 4000 } as const

export interface ContactMessage {
  name: string
  email: string
  topic: string
  message: string
}

export type ContactValidation =
  { ok: true; value: ContactMessage } | { ok: false; error: string }

// 宛先を複数に増やす・表示名を差し込むといった悪用を防ぐため、区切り文字を許さない
const EMAIL_PATTERN =
  /^[^\s@,;:<>()"[\]\\]+@[^\s@,;:<>()"[\]\\]+\.[^\s@,;:<>()"[\]\\]+$/

const asText = (value: unknown) =>
  typeof value === 'string' ? value.trim() : ''

export function validateContactMessage(
  input: Record<string, unknown>,
): ContactValidation {
  // 名前と種別は件名に入るため、改行などの制御文字を空白にする
  const name = asText(input.name).replace(/\p{Cc}+/gu, ' ')
  const email = asText(input.email)
  const topic = asText(input.topic)
  const message = asText(input.message)

  if (!name) return { ok: false, error: 'お名前を入力してください。' }
  if (name.length > CONTACT_LIMITS.name)
    return { ok: false, error: 'お名前が長すぎます。' }
  if (
    email.length > CONTACT_LIMITS.email ||
    !/^[\x21-\x7e]+$/.test(email) ||
    !EMAIL_PATTERN.test(email)
  )
    return { ok: false, error: 'メールアドレスの形式をご確認ください。' }
  if (!(CONTACT_TOPICS as readonly string[]).includes(topic))
    return { ok: false, error: 'お問い合わせの種類を選択してください。' }
  if (!message)
    return { ok: false, error: 'お問い合わせ内容を入力してください。' }
  if (message.length > CONTACT_LIMITS.message)
    return {
      ok: false,
      error: `お問い合わせ内容は${CONTACT_LIMITS.message}文字以内で入力してください。`,
    }
  return { ok: true, value: { name, email, topic, message } }
}
