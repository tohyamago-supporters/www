/** 本文 (Markdown) に置かれた写真のパスを、出てくる順に返す。 */
export function inlinePhotoPaths(body: string | undefined): string[] {
  if (!body) return []
  return [
    ...body.matchAll(/!\[(?:\\.|[^[\]\\]|\[[^\]]*\])*\]\(\s*([^\s)]+)[^)]*\)/g),
  ].map((match) => match[1])
}

/**
 * 本文に写真を置いた記事かどうか。
 * true の記事は写真を文章の間で見せるため、末尾の写真一覧を出さない。
 */
export function hasInlinePhotos(body: string | undefined): boolean {
  return inlinePhotoPaths(body).length > 0
}
