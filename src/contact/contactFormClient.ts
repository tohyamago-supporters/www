// お問い合わせフォームの送信処理 (クライアント側)。contact.astro から呼ぶ。

declare global {
  interface Window {
    turnstile?: { reset: () => void }
  }
}

const NETWORK_ERROR =
  '通信に失敗しました。電波の良い場所で、もう一度お試しください。'

/** form の送信を /api/contact への JSON 送信に置き換え、結果を画面に表示する。 */
export function initContactForm(root: ParentNode = document): void {
  const form = root.querySelector<HTMLFormElement>('[data-contact-form]')
  const status = root.querySelector<HTMLElement>('[data-contact-status]')
  const done = root.querySelector<HTMLElement>('[data-contact-done]')
  const button = form?.querySelector<HTMLButtonElement>('[type="submit"]')
  if (!form || !status || !done || !button) return

  form.addEventListener('submit', async (event) => {
    event.preventDefault()
    if (button.disabled) return

    const data = Object.fromEntries(new FormData(form))
    if (!data['cf-turnstile-response']) {
      status.textContent =
        '自動送信でないことの確認が終わっていません。確認欄をご覧のうえ、もう一度お試しください。'
      return
    }

    button.disabled = true
    status.textContent = '送信しています…'
    let error = NETWORK_ERROR
    try {
      const response = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      })
      const result = (await response.json()) as { ok: boolean; error?: string }
      if (result.ok) {
        form.hidden = true
        done.hidden = false
        done.focus()
        return
      }
      error = result.error ?? NETWORK_ERROR
    } catch {
      // 通信断・想定外の応答は NETWORK_ERROR を表示する
    }
    // 確認トークンは一度しか使えないため、再送信に備えて取り直す
    window.turnstile?.reset()
    status.textContent = error
    button.disabled = false
  })
  button.disabled = false
}
