/**
 * nextSessions — 「次回の活動実施日」表示のロジック。
 *
 * サイトは静的生成のため、ビルド後に日付が変わると過ぎた日が残ってしまう。
 * ビルド時に絞り込んだうえで、閲覧時にもブラウザ側で過ぎた日を隠す。
 */

export type SessionStatus = 'open' | 'full' | 'cancelled'

export const SESSION_STATUS_LABEL: Record<SessionStatus, string> = {
  open: '募集中',
  full: '満員',
  cancelled: '中止',
}

/** 日本時間の日付を YYYY-MM-DD で返す (文字列のまま前後を比較できる)。 */
export function japanDateKey(now: Date): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Tokyo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now)
}

/** 今日以降の活動実施日を、近い順に返す。当日はまだ含める。 */
export function upcomingSessions<T extends { date: Date }>(
  sessions: T[],
  now: Date,
): T[] {
  const today = japanDateKey(now)
  return sessions
    .filter((s) => s.date.toISOString().slice(0, 10) >= today)
    .sort((a, b) => a.date.getTime() - b.date.getTime())
}

/**
 * 過ぎた日を隠し、近い順に limit 件だけ見せる。1 件も残らなければ、
 * 一覧の代わりに「決まり次第お知らせします」の文を出す。
 *
 * 期待する DOM 構造:
 *   [data-next-sessions][data-limit]
 *     [data-session-list] > [data-session-date="2027-04-10"] …
 *     [data-session-empty]
 */
export function refreshSessions(root: HTMLElement, now: Date): void {
  const today = japanDateKey(now)
  const limit = Number(root.dataset.limit) || Infinity
  let shown = 0
  root.querySelectorAll<HTMLElement>('[data-session-date]').forEach((item) => {
    const visible = (item.dataset.sessionDate ?? '') >= today && shown < limit
    item.hidden = !visible
    if (visible) shown += 1
  })

  const list = root.querySelector<HTMLElement>('[data-session-list]')
  const empty = root.querySelector<HTMLElement>('[data-session-empty]')
  if (list) list.hidden = shown === 0
  if (empty) empty.hidden = shown > 0
}
