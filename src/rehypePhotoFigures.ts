/**
 * 記事本文 (Markdown) の写真を、文章の間に置く「写真＋キャプション」へ変換する rehype プラグイン。
 *
 * 写真だけの段落を <div class="post-photos"> にまとめ、1 枚ずつ <figure> にする。
 *
 *   ![代替テキスト](./slug/image-01.jpg 'キャプション')
 *
 * - キャプション (Markdown の title) があれば <figcaption> に出す。無ければ省く。
 * - 空行を挟まずに 2 枚以上続けると同じ段落になり、横に並ぶ (作業の前後など)。
 * - 文章と写真が混ざった段落には手を加えない。
 *
 * Astro の画像最適化 (srcset / webp) はこの後段で <img> に適用されるため、
 * sizes / quality をここで渡しておく。
 */
export interface HastNode {
  type: string
  tagName?: string
  value?: string
  properties?: Record<string, unknown>
  children?: HastNode[]
}

// BlurImage.astro の既定品質と揃える。
const PHOTO_QUALITY = 62
const SINGLE_SIZES = '(min-width: 768px) 720px, 100vw'
const MULTI_SIZES = '(min-width: 768px) 360px, (min-width: 640px) 50vw, 100vw'

const isPhoto = (node: HastNode) => node.tagName === 'img'

// remark-breaks が写真の間に入れる <br> と空白は、写真だけの段落とみなすうえで無視する。
const isIgnorable = (node: HastNode) =>
  node.tagName === 'br' || (node.type === 'text' && !node.value?.trim())

function toFigure(photo: HastNode, sizes: string): HastNode {
  const { title, ...properties } = photo.properties ?? {}
  const children: HastNode[] = [
    {
      ...photo,
      properties: { ...properties, sizes, quality: PHOTO_QUALITY },
    },
  ]
  if (typeof title === 'string' && title.trim()) {
    children.push({
      type: 'element',
      tagName: 'figcaption',
      properties: {},
      children: [{ type: 'text', value: title.trim() }],
    })
  }
  return { type: 'element', tagName: 'figure', properties: {}, children }
}

export function rehypePhotoFigures() {
  return (tree: HastNode) => {
    tree.children = tree.children?.map((node) => {
      if (node.tagName !== 'p') return node
      const content = (node.children ?? []).filter((c) => !isIgnorable(c))
      if (content.length === 0 || !content.every(isPhoto)) return node

      const multiple = content.length > 1
      return {
        type: 'element',
        tagName: 'div',
        properties: {
          className: multiple
            ? ['post-photos', 'post-photos-multi']
            : ['post-photos'],
        },
        children: content.map((photo) =>
          toFigure(photo, multiple ? MULTI_SIZES : SINGLE_SIZES),
        ),
      }
    })
  }
}
