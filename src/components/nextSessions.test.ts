import { describe, it, expect } from 'vitest'
import { japanDateKey, refreshSessions, upcomingSessions } from './nextSessions'

const day = (s: string) => ({ date: new Date(s) })

describe('japanDateKey', () => {
  it('日本時間で日付を区切る', () => {
    expect(japanDateKey(new Date('2027-04-09T14:59:00Z'))).toBe('2027-04-09')
    expect(japanDateKey(new Date('2027-04-09T15:00:00Z'))).toBe('2027-04-10')
  })
})

describe('upcomingSessions', () => {
  it('過ぎた日を除き、当日を含めて近い順に返す', () => {
    const result = upcomingSessions(
      [day('2027-05-08'), day('2027-04-09'), day('2027-04-10')],
      new Date('2027-04-10T08:00:00Z'),
    )
    expect(result.map((s) => s.date.toISOString().slice(0, 10))).toEqual([
      '2027-04-10',
      '2027-05-08',
    ])
  })
})

describe('refreshSessions', () => {
  const setup = (dates: string[], limit = 2) => {
    document.body.innerHTML = `<div data-next-sessions data-limit="${limit}">
      <ul data-session-list>${dates
        .map((d) => `<li data-session-date="${d}"></li>`)
        .join('')}</ul>
      <p data-session-empty hidden></p></div>`
    return document.querySelector<HTMLElement>('[data-next-sessions]')!
  }
  const visible = (root: HTMLElement) =>
    [
      ...root.querySelectorAll<HTMLElement>(
        '[data-session-date]:not([hidden])',
      ),
    ].map((el) => el.dataset.sessionDate)

  it('過ぎた日を隠し、次の予定を繰り上げて件数を保つ', () => {
    const root = setup(['2027-04-10', '2027-04-24', '2027-05-08'])
    refreshSessions(root, new Date('2027-04-11T00:00:00Z'))
    expect(visible(root)).toEqual(['2027-04-24', '2027-05-08'])
    expect(
      root.querySelector<HTMLElement>('[data-session-empty]')!.hidden,
    ).toBe(true)
  })

  it('予定がすべて過ぎたら、お知らせの文に切り替える', () => {
    const root = setup(['2027-04-10'])
    refreshSessions(root, new Date('2027-04-11T00:00:00Z'))
    expect(visible(root)).toEqual([])
    expect(root.querySelector<HTMLElement>('[data-session-list]')!.hidden).toBe(
      true,
    )
    expect(
      root.querySelector<HTMLElement>('[data-session-empty]')!.hidden,
    ).toBe(false)
  })
})
