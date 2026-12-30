import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { waitFor } from '@testing-library/dom'
import { initContactForm } from './contactFormClient'

const fetchMock = vi.fn()
const reset = vi.fn()
const $ = <T extends HTMLElement>(selector: string) =>
  document.querySelector<T>(selector)!
const submit = () =>
  $('form').dispatchEvent(new Event('submit', { cancelable: true }))

beforeEach(() => {
  document.body.innerHTML = `
    <form data-contact-form>
      <input name="name" value="花子" />
      <input name="cf-turnstile-response" value="token" />
      <p data-contact-status></p>
      <button type="submit" disabled>送信</button>
    </form>
    <div data-contact-done tabindex="-1" hidden>完了</div>`
  fetchMock.mockReset()
  reset.mockReset()
  vi.stubGlobal('fetch', fetchMock)
  window.turnstile = { reset }
  initContactForm()
})
afterEach(() => {
  vi.unstubAllGlobals()
  delete window.turnstile
})

describe('initContactForm', () => {
  it('準備ができたら送信ボタンを押せるようにする', () => {
    expect($<HTMLButtonElement>('button').disabled).toBe(false)
  })

  it('成功するとフォームを隠して完了メッセージへフォーカスを移す', async () => {
    fetchMock.mockResolvedValue(Response.json({ ok: true }))
    submit()
    submit() // 二度押しは無視する
    await waitFor(() => expect($('[data-contact-done]').hidden).toBe(false))
    expect($('form').hidden).toBe(true)
    expect(document.activeElement).toBe($('[data-contact-done]'))
    expect(fetchMock).toHaveBeenCalledOnce()
    expect(JSON.parse(fetchMock.mock.calls[0][1].body).name).toBe('花子')
  })

  it('失敗すると理由を表示し、入力を残して再送信できるようにする', async () => {
    fetchMock.mockResolvedValue(
      Response.json({ ok: false, error: '理由' }, { status: 400 }),
    )
    submit()
    await waitFor(() =>
      expect($('[data-contact-status]').textContent).toBe('理由'),
    )
    expect($<HTMLButtonElement>('button').disabled).toBe(false)
    expect($<HTMLInputElement>('[name="name"]').value).toBe('花子')
    expect(reset).toHaveBeenCalledOnce()
  })

  it('通信できないときは再試行を案内する', async () => {
    fetchMock.mockRejectedValue(new Error('offline'))
    submit()
    await waitFor(() =>
      expect($('[data-contact-status]').textContent).toContain('通信に失敗'),
    )
  })

  it('確認が終わるまでは送信しない', () => {
    $<HTMLInputElement>('[name="cf-turnstile-response"]').value = ''
    submit()
    expect(fetchMock).not.toHaveBeenCalled()
    expect($('[data-contact-status]').textContent).toContain('確認')
  })
})
