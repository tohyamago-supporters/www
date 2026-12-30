import { describe, expect, it } from 'vitest'
import { CONTACT_LIMITS, validateContactMessage } from './contactMessage'

const valid = {
  name: ' 遠山 花子 ',
  email: 'hanako@example.com',
  topic: '活動への参加',
  message: '持ち物を教えてください。\nよろしくお願いします。',
}

describe('validateContactMessage', () => {
  it('正しい入力を前後の空白を除いて返す', () => {
    expect(validateContactMessage(valid)).toEqual({
      ok: true,
      value: { ...valid, name: '遠山 花子' },
    })
  })

  it('件名に入る名前から改行を取り除く', () => {
    const result = validateContactMessage({ ...valid, name: 'a\r\nBcc: b' })
    expect(result.ok && result.value.name).toBe('a Bcc: b')
  })

  it.each([
    ['名前が空', { name: '  ' }],
    ['名前が文字列でない', { name: ['a'] }],
    ['名前が長すぎる', { name: 'あ'.repeat(CONTACT_LIMITS.name + 1) }],
    ['メールにドメインがない', { email: 'hanako' }],
    ['メールが複数', { email: 'a@example.com,b@example.com' }],
    ['メールに制御文字や全角がある', { email: 'a\u0000あ@example.com' }],
    ['種類が選択肢にない', { topic: '宣伝' }],
    ['本文が空', { message: '' }],
    ['本文が長すぎる', { message: 'あ'.repeat(CONTACT_LIMITS.message + 1) }],
  ])('%s場合はエラーにする', (_label, override) => {
    expect(validateContactMessage({ ...valid, ...override }).ok).toBe(false)
  })
})
