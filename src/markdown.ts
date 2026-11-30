const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

/** Uploaded images live in a side store; notes reference them as img:<id>. */
export const images: Record<string, string> = (() => {
  try {
    return JSON.parse(localStorage.getItem('images') || '{}')
  } catch {
    return {}
  }
})()
export function addImage(dataUrl: string): string {
  const id = uid()
  images[id] = dataUrl
  try {
    localStorage.setItem('images', JSON.stringify(images))
  } catch {
    /* storage full: image still works this session */
  }
  return id
}
/** Replace img:<id> refs with embedded data URLs so exported .md is self-contained. */
export const embedImages = (md: string) =>
  md.replace(/\]\(img:(\w+)\)/g, (m, id) => (images[id] ? `](${images[id]})` : m))
const adoptImages = (md: string) =>
  md.replace(/\]\((data:image\/[^)\s]+)\)/g, (_, url) => `](img:${addImage(url)})`)

const imgHtml = (alt: string, src: string) => {
  const [a, w] = alt.split('|')
  const url = src.startsWith('img:') ? images[src.slice(4)] ?? '' : /^(https?:|data:image)/.test(src) ? src : ''
  const width = w && /^\d{1,4}(%|px)$/.test(w) ? w : ''
  return url
    ? `<img src="${url}" alt="${a}" data-src="${src}" data-w="${width}"${width ? ` style="width:${width}"` : ''}>`
    : ''
}

const inline = (s: string) =>
  esc(s)
    .replace(/!\[([^\]]*)\]\(([^)\s]+)\)/g, (_, alt, src) => imgHtml(alt, src))
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/\*([^*]+)\*/g, '<em>$1</em>')
    .replace(/~~([^~]+)~~/g, '<s>$1</s>')
    .replace(/&lt;(\/?)(sub|sup|u|mark)&gt;/g, '<$1$2>')
    .replace(/&lt;span style="font-size: ?(\d{1,3})px"&gt;/g, '<span style="font-size:$1px">')
    .replace(/&lt;\/span&gt;/g, '</span>')
    .replace(
      /\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g,
      '<a href="$2" target="_blank" rel="noreferrer">$1</a>',
    )

export function renderMarkdown(src: string): string {
  const lines = src.split('\n')
  const out: string[] = []
  let list: 'ul' | 'ol' | null = null
  let fence: string[] | null = null
  const closeList = () => {
    if (list) out.push(`</${list}>`)
    list = null
  }
  for (const line of lines) {
    if (line.trim().startsWith('```')) {
      if (fence) {
        out.push(`<pre><code>${esc(fence.join('\n'))}</code></pre>`)
        fence = null
      } else {
        closeList()
        fence = []
      }
      continue
    }
    if (fence) {
      fence.push(line)
      continue
    }
    let m
    if ((m = line.match(/^(#{1,3})\s+(.*)/))) {
      closeList()
      out.push(`<h${m[1].length}>${inline(m[2])}</h${m[1].length}>`)
    } else if ((m = line.match(/^\s*[-*]\s+(.*)/))) {
      if (list !== 'ul') {
        closeList()
        out.push('<ul>')
        list = 'ul'
      }
      out.push(`<li>${inline(m[1])}</li>`)
    } else if ((m = line.match(/^\s*\d+\.\s+(.*)/))) {
      if (list !== 'ol') {
        closeList()
        out.push('<ol>')
        list = 'ol'
      }
      out.push(`<li>${inline(m[1])}</li>`)
    } else if ((m = line.match(/^>\s?(.*)/))) {
      closeList()
      out.push(`<blockquote>${inline(m[1])}</blockquote>`)
    } else if (line.trim() === '') {
      closeList()
    } else {
      closeList()
      out.push(`<p>${inline(line)}</p>`)
    }
  }
  if (fence) out.push(`<pre><code>${esc(fence.join('\n'))}</code></pre>`)
  closeList()
  return out.join('')
}

export interface Note {
  id: string
  title: string
  body: string
  updated: number
  pinned?: boolean
  tags?: string[]
}
export interface Snippet {
  id: string
  title: string
  lang: string
  code: string
  note?: string
  noteId?: string
  lines?: boolean
  pinned?: boolean
  tags?: string[]
}

export const uid = () => Math.random().toString(36).slice(2, 10)

/** Notes: each note is "# Title" followed by body. Split on top-level H1s. */
export function notesToMd(notes: Note[]): string {
  return notes.map((n) => `# ${n.title}\n\n${n.tags?.length ? `Tags: ${n.tags.join(', ')}\n\n` : ''}${n.body}`.trimEnd()).join('\n\n---\n\n') + '\n'
}

export function mdToNotes(md: string): Note[] {
  const parts: string[][] = []
  let inFence = false
  for (const line of md.replace(/\r/g, '').split('\n')) {
    if (line.trim().startsWith('```')) inFence = !inFence
    if (!inFence && /^#\s+/.test(line)) parts.push([line])
    else if (parts.length) parts[parts.length - 1].push(line)
    else if (line.trim()) parts.push(['# Imported note', '', line])
  }
  return parts.map((p) => {
    let body = p
      .slice(1)
      .join('\n')
      .replace(/\n+---\s*$/, '')
      .trim()
    body = adoptImages(body)
    const tm = body.match(/^Tags:[ \t]*(.+)\n*/)
    const tags = tm ? tm[1].split(',').map((t) => t.trim()).filter(Boolean) : undefined
    if (tm) body = body.slice(tm[0].length)
    return {
      tags,
      id: uid(),
      title: p[0].replace(/^#\s+/, '').trim() || 'Untitled',
      body,
      updated: Date.now(),
    }
  })
}

export function snippetsToMd(snips: Snippet[]): string {
  return (
    snips
      .map((s) => `## ${s.title}\n\n\`\`\`${s.lang}\n${s.code}\n\`\`\`${s.note ? `\n\n> ${s.note}` : ''}${s.tags?.length ? `\n\nTags: ${s.tags.join(', ')}` : ''}`)
      .join('\n\n') + '\n'
  )
}

export function mdToSnippets(md: string): Snippet[] {
  const re = /^##\s+(.*)\n+```(\w*)\n([\s\S]*?)\n```(?:\n\n> (.*))?(?:\n\nTags: (.*))?/gm
  const res: Snippet[] = []
  let m
  while ((m = re.exec(md.replace(/\r/g, '')))) {
    res.push({ id: uid(), title: m[1].trim(), lang: m[2] || 'text', code: m[3], note: m[4], tags: m[5] ? m[5].split(',').map((t) => t.trim()).filter(Boolean) : undefined })
  }
  return res
}

/** Convert the contentEditable DOM back to markdown (with a few inline HTML tags). */
function inlineMd(node: Node): string {
  if (node.nodeType === 3) return (node.textContent || '').replace(/\u00a0/g, ' ')
  if (node.nodeType !== 1) return ''
  const el = node as HTMLElement
  const tag = el.tagName.toLowerCase()
  if (tag === 'br') return '\n'
  if (tag === 'img') {
    const w = el.getAttribute('data-w')
    return `![${el.getAttribute('alt') || ''}${w ? `|${w}` : ''}](${el.getAttribute('data-src') || el.getAttribute('src') || ''})`
  }
  const c = Array.from(el.childNodes).map(inlineMd).join('')
  if (!c.trim()) return c
  switch (tag) {
    case 'strong':
    case 'b':
      return `**${c}**`
    case 'em':
    case 'i':
      return `*${c}*`
    case 'code':
      return `\`${c}\``
    case 's':
    case 'del':
    case 'strike':
      return `~~${c}~~`
    case 'u':
    case 'sub':
    case 'sup':
    case 'mark':
      return `<${tag}>${c}</${tag}>`
    case 'a':
      return `[${c}](${el.getAttribute('href') || ''})`
    case 'span': {
      const fs = el.style.fontSize.match(/^(\d+)px$/)
      return fs ? `<span style="font-size: ${fs[1]}px">${c}</span>` : c
    }
    default:
      return c
  }
}

export function htmlToMd(root: HTMLElement): string {
  const blocks: string[] = []
  const block = (el: Node) => {
    if (el.nodeType === 3) {
      const t = inlineMd(el).trim()
      if (t) blocks.push(t)
      return
    }
    const e = el as HTMLElement
    const tag = e.tagName?.toLowerCase()
    if (/^h[1-3]$/.test(tag)) blocks.push(`${'#'.repeat(+tag[1])} ${inlineMd(e).trim()}`)
    else if (tag === 'ul' || tag === 'ol') {
      const items = Array.from(e.children).map(
        (li, i) => `${tag === 'ul' ? '-' : `${i + 1}.`} ${inlineMd(li).trim()}`,
      )
      blocks.push(items.join('\n'))
    } else if (tag === 'blockquote') blocks.push(`> ${inlineMd(e).trim()}`)
    else if (tag === 'pre') blocks.push('```\n' + (e.textContent || '').replace(/\n$/, '') + '\n```')
    else if (tag === 'div' && Array.from(e.children).some((k) => /^(h[1-3]|ul|ol|p|div|pre|blockquote)$/i.test(k.tagName)))
      e.childNodes.forEach(block)
    else {
      const t = inlineMd(e)
      t.split('\n').forEach((l) => l.trim() && blocks.push(l.trim()))
    }
  }
  root.childNodes.forEach(block)
  return blocks.join('\n\n')
}

const KEYWORDS =
  'const|let|var|function|return|if|else|for|while|import|from|export|default|class|new|async|await|try|catch|throw|def|in|is|not|and|or|None|True|False|true|false|null|undefined|type|interface|extends|this|self|print|lambda|with|as|pass|raise|yield|switch|case|break|continue|SELECT|FROM|WHERE'

/** Tiny syntax highlighter returning escaped HTML with token spans. */
export function highlight(code: string, lang: string): string {
  const l = lang.toLowerCase()
  const hash = /^(py|python|sh|bash|yaml|yml|rb|ruby)$/.test(l)
  const known = /^(js|jsx|ts|tsx|javascript|typescript|json|css|html|xml|py|python|sh|bash|yaml|yml|sql|rb|ruby|go|rs|java|c|cpp)$/.test(l)
  if (!known) return esc(code)
  const comment = hash ? '#.*' : '\\/\\/.*|\\/\\*[\\s\\S]*?\\*\\/|<!--[\\s\\S]*?-->'
  const re = new RegExp(
    `(${comment})|("(?:\\\\.|[^"\\\\])*"|'(?:\\\\.|[^'\\\\])*'|`+'`(?:\\\\.|[^`\\\\])*`'+`)|\\b(\\d+\\.?\\d*)\\b|\\b(${KEYWORDS})\\b`,
    'g',
  )
  let out = ''
  let last = 0
  let m: RegExpExecArray | null
  while ((m = re.exec(code))) {
    out += esc(code.slice(last, m.index))
    const cls = m[1] ? 'c' : m[2] ? 's' : m[3] ? 'n' : 'k'
    out += `<span class="tk-${cls}">${esc(m[0])}</span>`
    last = m.index + m[0].length
    if (m[0].length === 0) re.lastIndex++
  }
  return out + esc(code.slice(last))
}
