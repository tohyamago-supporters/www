import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, it, expect } from 'vitest'
import { hasInlinePhotos, inlinePhotoPaths } from './postPhotos'

describe('inlinePhotoPaths', () => {
  it('本文の写真を出てくる順に返す', () => {
    expect(
      inlinePhotoPaths("前\n\n![a](./p/1.jpg '説明')\n![b](./p/2.jpg)\n\n後"),
    ).toEqual(['./p/1.jpg', './p/2.jpg'])
  })

  it('写真が無い・本文が無いなら空', () => {
    expect(inlinePhotoPaths('[リンク](https://example.com)')).toEqual([])
    expect(inlinePhotoPaths(undefined)).toEqual([])
    expect(hasInlinePhotos('文章だけ')).toBe(false)
  })
})

// 本文に写真を置いた記事では末尾の写真一覧を出さないため、本文に置き忘れた写真は
// どこにも表示されなくなる。frontmatter の images と過不足なく一致することを確かめる。
describe('本文に写真を置いた記事', () => {
  const dir = join(process.cwd(), 'src/content/posts')
  const posts = readdirSync(dir)
    .filter((file) => file.endsWith('.md'))
    .map((file) => {
      const [, frontmatter, ...rest] = readFileSync(
        join(dir, file),
        'utf8',
      ).split(/^---$/m)
      const images = [
        ...frontmatter.matchAll(
          /^\s+- ['"]?(\.\/\S+?\.(?:jpe?g|png|webp))['"]?$/gim,
        ),
      ].map((match) => match[1])
      return { file, body: rest.join('---'), images }
    })
    .filter(({ body }) => hasInlinePhotos(body))

  it.each(posts)('$file: images の写真がすべて本文にある', (post) => {
    expect(inlinePhotoPaths(post.body).sort()).toEqual([...post.images].sort())
  })

  it.each(posts)('$file: すべての写真に代替テキストがある', (post) => {
    expect(post.body).not.toMatch(/!\[\s*\]\(/)
  })
})
