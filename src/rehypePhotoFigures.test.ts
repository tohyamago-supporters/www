import { describe, it, expect } from 'vitest'
import { rehypePhotoFigures, type HastNode } from './rehypePhotoFigures'

const text = (value: string): HastNode => ({ type: 'text', value })
const el = (
  tagName: string,
  children: HastNode[] = [],
  properties: Record<string, unknown> = {},
): HastNode => ({ type: 'element', tagName, properties, children })
const img = (src: string, title?: string) =>
  el('img', [], { src, alt: '畑', ...(title ? { title } : {}) })

function run(...children: HastNode[]): HastNode[] {
  const tree: HastNode = { type: 'root', children }
  rehypePhotoFigures()(tree)
  return tree.children ?? []
}

describe('rehypePhotoFigures', () => {
  it('写真だけの段落を figure にし、title をキャプションへ移す', () => {
    const [photos] = run(el('p', [img('a.jpg', '芋の畑')]))
    expect(photos.tagName).toBe('div')
    expect(photos.properties?.className).toEqual(['post-photos'])

    const [image, caption] = photos.children![0].children!
    expect(image.properties).toMatchObject({ src: 'a.jpg', alt: '畑' })
    expect(image.properties).not.toHaveProperty('title')
    expect(caption.tagName).toBe('figcaption')
    expect(caption.children).toEqual([text('芋の畑')])
  })

  it('title が無ければ figcaption を出さない', () => {
    const [photos] = run(el('p', [img('a.jpg')]))
    expect(photos.children![0].children).toHaveLength(1)
  })

  it('続けて置いた写真は、間の改行を除いて横並びにまとめる', () => {
    const [photos] = run(
      el('p', [img('a.jpg'), el('br'), text('\n'), img('b.jpg')]),
    )
    expect(photos.properties?.className).toContain('post-photos-multi')
    expect(photos.children!.map((c) => c.tagName)).toEqual(['figure', 'figure'])
  })

  it('文章の段落と、文章に混ざった写真はそのまま残す', () => {
    const plain = el('p', [text('草をとりました。')])
    const mixed = el('p', [text('写真: '), img('a.jpg')])
    expect(run(plain, mixed)).toEqual([plain, mixed])
  })
})
