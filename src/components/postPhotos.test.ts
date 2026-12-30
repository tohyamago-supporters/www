import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { parseFrontmatter } from '@astrojs/markdown-remark'
import { describe, it, expect } from 'vitest'
import { hasInlinePhotos, inlinePhotoPaths } from './postPhotos'

describe('inlinePhotoPaths', () => {
  it('本文の写真を出てくる順に返す', () => {
    expect(
      inlinePhotoPaths("前\n\n![a](./p/1.jpg '説明')\n![b](./p/2.jpg)\n\n後"),
    ).toEqual(['./p/1.jpg', './p/2.jpg'])
  })

  it('代替テキストに角括弧があっても拾う', () => {
    expect(
      inlinePhotoPaths(
        "![畑 [5月18日]](./p/1.jpg '前')\n![畑 \\] 後](./p/2.jpg)",
      ),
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
      const { frontmatter, content } = parseFrontmatter(
        readFileSync(join(dir, file), 'utf8'),
      )
      const images = (frontmatter.images ?? []) as string[]
      return { file, body: content, images }
    })
    .filter(({ body }) => hasInlinePhotos(body))

  it.each(posts)('$file: images の写真がすべて本文にある', (post) => {
    expect(inlinePhotoPaths(post.body).sort()).toEqual([...post.images].sort())
  })

  it.each(posts)('$file: すべての写真に代替テキストがある', (post) => {
    expect(post.body).not.toMatch(/!\[\s*\]\(/)
  })
})
