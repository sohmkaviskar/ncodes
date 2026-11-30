import { useEffect, useRef, useState } from 'react'
import {
  addImage,
  embedImages,
  Note,
  Snippet,
  mdToNotes,
  highlight,
  htmlToMd,
  mdToSnippets,
  notesToMd,
  renderMarkdown,
  snippetsToMd,
  uid,
} from './markdown'

const load = <T,>(key: string, fallback: T): T => {
  try {
    const v = localStorage.getItem(key)
    return v ? (JSON.parse(v) as T) : fallback
  } catch {
    return fallback
  }
}

const welcome: Note[] = [
  {
    id: 'welcome',
    title: 'Welcome',
    body: 'Write in **markdown**. Select text for formatting, or toggle *code view* to see the raw source.\n\n- Notes live in this panel\n- Snippets sit on the right\n- Tools export and import `.md`\n\n```js\nconsole.log("hello")\n```',
    updated: Date.now(),
  },
]

const download = (name: string, text: string) => {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([text], { type: 'text/markdown' }))
  a.download = name
  a.click()
  URL.revokeObjectURL(a.href)
}

interface TrashItem {
  kind: 'note' | 'snippet'
  item: Note | Snippet
  at: number
}

const panel = 'bg-panel rounded-[19px] flex flex-col min-h-0 overflow-hidden'
const ghost =
  'rounded-full border border-white/15 px-3 py-0.5 text-[17px] text-white/80 hover:bg-white/10 hover:text-white transition-colors cursor-pointer'

export default function App() {
  const [notes, setNotes] = useState<Note[]>(() => load('notes', welcome))
  const [snips, setSnips] = useState<Snippet[]>(() => load('snips', []))
  const [activeId, setActiveId] = useState(notes[0]?.id)
  const [codeView, setCodeView] = useState(false)
  const [rev, setRev] = useState(0)
  const [sel, setSel] = useState<{ x: number; y: number; text: string } | null>(null)
  const rich = useRef<HTMLDivElement>(null)
  const [toast, setToastState] = useState<{ msg: string; undo?: () => void } | null>(null)
  const setToast = (msg: string, undo?: () => void) => setToastState(msg ? { msg, undo } : null)
  const [query, setQuery] = useState('')
  const [tagFilter, setTagFilter] = useState('')
  const [toolsOpen, setToolsOpen] = useState<boolean>(() => load('toolsOpen', true))
  const [trash, setTrash] = useState<TrashItem[]>(() => load('trash', []))
  const [editing, setEditing] = useState<string[]>([])
  const [modal, setModal] = useState<{ type: 'code'; id: string } | { type: 'help' } | { type: 'trash' } | null>(null)
  const searchRef = useRef<HTMLInputElement>(null)
  const noteImport = useRef<HTMLInputElement>(null)
  const snipImport = useRef<HTMLInputElement>(null)
  const area = useRef<HTMLTextAreaElement>(null)

  useEffect(() => localStorage.setItem('notes', JSON.stringify(notes)), [notes])
  useEffect(() => localStorage.setItem('snips', JSON.stringify(snips)), [snips])
  useEffect(() => localStorage.setItem('toolsOpen', JSON.stringify(toolsOpen)), [toolsOpen])
  useEffect(() => localStorage.setItem('trash', JSON.stringify(trash)), [trash])
  useEffect(() => {
    if (!toast) return
    const t = setTimeout(() => setToastState(null), toast.undo ? 5000 : 2000)
    return () => clearTimeout(t)
  }, [toast])

  const q = query.trim().toLowerCase()
  const byPin = <T extends { pinned?: boolean }>(a: T[]) =>
    [...a].sort((x, y) => Number(!!y.pinned) - Number(!!x.pinned))
  const visibleNotes = byPin(
    notes.filter(
      (n) =>
        (!tagFilter || n.tags?.includes(tagFilter)) &&
        (!q || `${n.title} ${n.body} ${n.tags?.join(' ') ?? ''}`.toLowerCase().includes(q)),
    ),
  )
  const noteSnips = snips.filter((x) => x.noteId === activeId)
  const visibleSnips = byPin(
    noteSnips.filter(
      (x) =>
        (!tagFilter || x.tags?.includes(tagFilter)) &&
        (!q || `${x.title} ${x.code} ${x.note ?? ''} ${x.tags?.join(' ') ?? ''}`.toLowerCase().includes(q)),
    ),
  )
  // Snippets saved before per-note scoping move to the first note.
  useEffect(() => {
    if (notes[0] && snips.some((x) => !x.noteId)) {
      setSnips((a) => a.map((x) => (x.noteId ? x : { ...x, noteId: notes[0].id })))
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  const trashItem = (t: TrashItem) => setTrash((tr) => [t, ...tr].slice(0, 50))
  const restore = (t: TrashItem) => {
    if (t.kind === 'note') {
      setNotes((n) => [t.item as Note, ...n])
      setActiveId(t.item.id)
    } else setSnips((x) => [t.item as Snippet, ...x])
    setTrash((tr) => tr.filter((i) => i !== t))
  }
  const delSnippet = (sn: Snippet) => {
    const entry: TrashItem = { kind: 'snippet', item: sn, at: Date.now() }
    setSnips((a) => a.filter((x) => x.id !== sn.id))
    trashItem(entry)
    setModal(null)
    setToast('Snippet moved to trash', () => restore(entry))
  }
  const addSnippet = (sn: Snippet, edit: boolean) => {
    if (!activeId) return setToast('Create a note first')
    sn = { ...sn, noteId: activeId }
    setSnips((s) => [sn, ...s])
    if (edit) setEditing((e) => [...e, sn.id])
  }

  const active = notes.find((n) => n.id === activeId)
  const words = (active?.body.trim().match(/\S+/g) || []).length

  const patch = (p: Partial<Note>) =>
    setNotes((ns) =>
      ns.map((n) => (n.id === activeId ? { ...n, ...p, updated: Date.now() } : n)),
    )
  const addNote = () => {
    const n: Note = { id: uid(), title: 'Untitled', body: '', updated: Date.now() }
    setNotes((ns) => [n, ...ns])
    setActiveId(n.id)
  }
  const delNote = () => {
    if (!active) return
    const entry: TrashItem = { kind: 'note', item: active, at: Date.now() }
    const rest = notes.filter((n) => n.id !== activeId)
    setNotes(rest)
    setActiveId(rest[0]?.id)
    trashItem(entry)
    setToast('Note moved to trash', () => restore(entry))
  }
  const savedRange = useRef<Range | null>(null)
  const [imgSel, setImgSel] = useState<{ x: number; y: number } | null>(null)
  const imgEl = useRef<HTMLImageElement | null>(null)
  const [imgW, setImgW] = useState(100)
  const imageInput = useRef<HTMLInputElement>(null)

  const rememberRange = () => {
    const sl = window.getSelection()
    if (sl?.rangeCount && rich.current?.contains(sl.anchorNode)) savedRange.current = sl.getRangeAt(0).cloneRange()
  }

  // Insert markdown after the block the caret is in (Write mode) or at the caret (Code view),
  // and leave an empty paragraph below so writing can continue.
  const insertRich = (md: string) => {
    const root = rich.current
    if (!root) return
    const tmp = document.createElement('div')
    tmp.innerHTML = renderMarkdown(md)
    const frag = document.createDocumentFragment()
    while (tmp.firstChild) frag.appendChild(tmp.firstChild)
    const tail = document.createElement('p')
    tail.innerHTML = '<br>'
    frag.appendChild(tail)
    const r = document.createRange()
    const saved = savedRange.current
    if (saved && root.contains(saved.startContainer)) {
      let blk: Node = saved.startContainer
      while (blk.parentNode && blk.parentNode !== root) blk = blk.parentNode
      if (blk === root) r.setStart(root, Math.min(saved.startOffset, root.childNodes.length))
      else r.setStartAfter(blk)
    } else {
      r.selectNodeContents(root)
      r.collapse(false)
    }
    r.collapse(true)
    r.insertNode(frag)
    root.focus()
    const caret = document.createRange()
    caret.setStart(tail, 0)
    caret.collapse(true)
    const sl = window.getSelection()
    sl?.removeAllRanges()
    sl?.addRange(caret)
    savedRange.current = caret.cloneRange()
    syncRich()
  }

  const insert = (text: string) => {
    if (!active) return
    if (!codeView && rich.current) return insertRich(text)
    const el = area.current
    const pos = el ? el.selectionStart : active.body.length
    patch({ body: active.body.slice(0, pos) + text + active.body.slice(pos) })
    setRev((r) => r + 1)
  }

  // Compress an uploaded image and store it in the image store.
  const uploadImage = (file: File | undefined) => {
    if (!file || !file.type.startsWith('image/')) return
    const reader = new FileReader()
    reader.onload = () => {
      const src = String(reader.result)
      const finish = (data: string) => {
        const id = addImage(data)
        const alt = file.name.replace(/\.[^.]+$/, '').replace(/[\[\]|]/g, '')
        insert(`\n![${alt}](img:${id})\n`)
        setToast('Image added')
      }
      if (/gif|svg/.test(file.type)) return finish(src)
      const img = new Image()
      img.onload = () => {
        const k = Math.min(1, 1200 / img.width)
        const c = document.createElement('canvas')
        c.width = Math.round(img.width * k)
        c.height = Math.round(img.height * k)
        c.getContext('2d')?.drawImage(img, 0, 0, c.width, c.height)
        finish(c.toDataURL(file.type === 'image/png' ? 'image/png' : 'image/jpeg', 0.85))
      }
      img.onerror = () => setToast('Could not read image')
      img.src = src
    }
    reader.readAsDataURL(file)
  }

  const setImgWidth = (w: string) => {
    const el = imgEl.current
    if (!el) return
    el.setAttribute('data-w', w)
    setImgW(parseInt(w) || 100)
    el.style.width = w
    syncRich()
  }
  const removeImg = () => {
    imgEl.current?.remove()
    setImgSel(null)
    syncRich()
  }

  // Exit a code block (or other block) so writing can continue below it.
  const exitBlock = (pre: Element) => {
    let next = pre.nextElementSibling
    if (!next) {
      next = document.createElement('p')
      next.innerHTML = '<br>'
      pre.after(next)
    }
    const r = document.createRange()
    r.setStart(next, 0)
    r.collapse(true)
    const sl = window.getSelection()
    sl?.removeAllRanges()
    sl?.addRange(r)
  }
  const richKeyDown = (e: React.KeyboardEvent) => {
    const sl = window.getSelection()
    const node = sl?.anchorNode
    const el = node && (node.nodeType === 1 ? (node as Element) : node.parentElement)
    const pre = el?.closest('pre')
    if (!pre || !rich.current?.contains(pre)) return
    const text = pre.textContent ?? ''
    const range = sl!.getRangeAt(0)
    const tail = document.createRange()
    tail.selectNodeContents(pre)
    tail.setStart(range.endContainer, range.endOffset)
    const atEnd = tail.toString().replace(/\n$/, '') === ''
    if (e.key === 'Escape' || ((e.key === 'ArrowDown' || e.key === 'ArrowRight') && atEnd)) {
      e.preventDefault()
      exitBlock(pre)
    } else if (e.key === 'Enter' && !e.shiftKey && atEnd && /\n$/.test(text)) {
      e.preventDefault() // second Enter at the end leaves the block
      const code = pre.querySelector('code') ?? pre
      code.textContent = text.replace(/\n+$/, '')
      exitBlock(pre)
      syncRich()
    }
  }
  const richMouseDown = (e: React.MouseEvent) => {
    // Clicking the empty area below the content jumps out of a trailing block.
    if (e.target !== rich.current) return
    const last = rich.current.lastElementChild
    if (!last || last.tagName !== 'P') {
      e.preventDefault()
      const p = document.createElement('p')
      p.innerHTML = '<br>'
      rich.current.appendChild(p)
      exitBlock(p.previousElementSibling ?? p)
    }
  }
  const richMouseUp = (e: React.MouseEvent) => {
    rememberRange()
    const t = e.target as HTMLElement
    imgEl.current?.classList.remove('img-selected')
    if (t.tagName === 'IMG') {
      imgEl.current = t as HTMLImageElement
      t.classList.add('img-selected')
      const cur = t.getAttribute('data-w')
      setImgW(cur ? parseInt(cur) || 100 : Math.min(100, Math.round((t.getBoundingClientRect().width / (rich.current?.clientWidth || 1)) * 100)))
      const b = t.getBoundingClientRect()
      setSel(null)
      setImgSel({ x: Math.min(Math.max(b.left + b.width / 2, 170), window.innerWidth - 170), y: Math.max(b.top - 52, 8) })
      return
    }
    setImgSel(null)
    showToolbar(e)
  }

  // Load markdown into the rich editor when the note / mode / external edits change.
  useEffect(() => {
    if (!codeView && rich.current) {
      const html = renderMarkdown(notes.find((n) => n.id === activeId)?.body ?? '')
      rich.current.innerHTML = html + (/<\/(pre|ul|ol|blockquote)>$|>$/.test(html) && !html.endsWith('</p>') ? '<p><br></p>' : '')
      setImgSel(null)
    }
    setSel(null)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeId, codeView, rev])

  useEffect(() => {
    document.execCommand('defaultParagraphSeparator', false, 'p')
  }, [])

  // Hide the selection toolbar when the rich-text selection collapses.
  useEffect(() => {
    const h = () => {
      if (!codeView && window.getSelection()?.isCollapsed) setSel(null)
    }
    document.addEventListener('selectionchange', h)
    return () => document.removeEventListener('selectionchange', h)
  }, [codeView])

  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      const mod = e.ctrlKey || e.metaKey
      if (e.key === 'Escape') {
        setModal(null)
        setSel(null)
      } else if (mod && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        searchRef.current?.focus()
      } else if (mod && e.key === '\\') {
        e.preventDefault()
        setToolsOpen((v) => !v)
      } else if (mod && e.shiftKey && e.key.toLowerCase() === 'c') {
        e.preventDefault()
        setCodeView((v) => !v)
      } else if (mod && !e.shiftKey && e.key.toLowerCase() === 'n') {
        e.preventDefault()
        addNote()
      } else if (mod && codeView && document.activeElement === area.current && (e.key.toLowerCase() === 'b' || e.key.toLowerCase() === 'i')) {
        e.preventDefault()
        fmt(e.key.toLowerCase() === 'b' ? 'bold' : 'italic')
      }
    }
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  })

  const showToolbar = (e: React.MouseEvent) => {
    const text = codeView
      ? (() => {
          const t = area.current
          return t ? t.value.slice(t.selectionStart, t.selectionEnd) : ''
        })()
      : window.getSelection()?.toString() ?? ''
    if (!text.trim()) return setSel(null)
    setSel({
      text,
      x: Math.min(Math.max(e.clientX, 200), window.innerWidth - 200),
      y: Math.max(e.clientY - 56, 8),
    })
  }

  const syncRich = () => rich.current && patch({ body: htmlToMd(rich.current) })

  const wrapSel = (before: string, after = before) => {
    const t = area.current
    if (!t || !active) return
    const { selectionStart: a, selectionEnd: b, value } = t
    patch({ body: value.slice(0, a) + before + value.slice(a, b) + after + value.slice(b) })
    requestAnimationFrame(() => {
      t.focus()
      t.setSelectionRange(a + before.length, b + before.length)
    })
  }
  const prefixLine = (prefix: string) => {
    const t = area.current
    if (!t || !active) return
    const start = t.value.lastIndexOf('\n', t.selectionStart - 1) + 1
    const line = t.value.slice(start).replace(/^(#{1,3} |> )/, '')
    patch({ body: t.value.slice(0, start) + prefix + line })
  }

  const fmt = (cmd: string, arg?: string) => {
    if (codeView) {
      const map: Record<string, () => void> = {
        bold: () => wrapSel('**'),
        italic: () => wrapSel('*'),
        underline: () => wrapSel('<u>', '</u>'),
        strike: () => wrapSel('~~'),
        sub: () => wrapSel('<sub>', '</sub>'),
        sup: () => wrapSel('<sup>', '</sup>'),
        mark: () => wrapSel('<mark>', '</mark>'),
        code: () => wrapSel('`'),
        h1: () => prefixLine('# '),
        h2: () => prefixLine('## '),
        h3: () => prefixLine('### '),
        p: () => prefixLine(''),
        quote: () => prefixLine('> '),
        size: () => wrapSel(`<span style="font-size: ${arg}px">`, '</span>'),
      }
      map[cmd]?.()
      return
    }
    rich.current?.focus()
    const block = (tag: string) => {
      const cur = document.queryCommandValue('formatBlock').toLowerCase()
      document.execCommand('formatBlock', false, cur === tag ? 'p' : tag)
    }
    const wrapTag = (tag: string, style?: string) => {
      const r = window.getSelection()?.getRangeAt(0)
      if (!r) return
      const el = document.createElement(tag)
      if (style) el.setAttribute('style', style)
      el.appendChild(r.extractContents())
      if (cmd === 'size') {
        el.querySelectorAll('span[style*="font-size"]').forEach((n) => n.replaceWith(...Array.from(n.childNodes)))
      }
      r.insertNode(el)
      const nr = document.createRange()
      nr.selectNodeContents(el)
      const sl = window.getSelection()
      sl?.removeAllRanges()
      sl?.addRange(nr)
    }
    switch (cmd) {
      case 'bold': document.execCommand('bold'); break
      case 'italic': document.execCommand('italic'); break
      case 'underline': document.execCommand('underline'); break
      case 'strike': document.execCommand('strikeThrough'); break
      case 'sub': document.execCommand('subscript'); break
      case 'sup': document.execCommand('superscript'); break
      case 'mark': wrapTag('mark'); break
      case 'code': wrapTag('code'); break
      case 'h1': block('h1'); break
      case 'h2': block('h2'); break
      case 'h3': block('h3'); break
      case 'quote': block('blockquote'); break
      case 'size': wrapTag('span', `font-size:${arg}px`); break
    }
    syncRich()
  }

  const saveSnippet = () => {
    if (!sel) return
    const first = sel.text.trim().split('\n')[0].slice(0, 28)
    addSnippet({ id: uid(), title: first || 'Snippet', lang: 'text', code: sel.text.trim() }, false)
    setSel(null)
    setToast('Saved to Code Snippets')
  }

  const readFile = (f: File | undefined, cb: (t: string) => void) => {
    if (!f) return
    f.text().then(cb)
  }

  return (
    <div className={`h-full p-[9px] bg-canvas grid gap-[9px] grid-cols-1 ${toolsOpen ? 'lg:grid-cols-[1fr_306px_200px]' : 'lg:grid-cols-[1fr_306px]'} grid-rows-[minmax(0,1fr)] max-lg:h-auto max-lg:min-h-full max-lg:auto-rows-[560px]`}>
      {/* Notes */}
      <section className={panel}>
        <header className="flex items-center gap-3 px-[17px] pt-[9px] pb-2 flex-wrap">
          <h1 className="font-serif text-[24px] leading-none mr-auto">Notes</h1>
          <input
            ref={searchRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search  Ctrl K"
            aria-label="Search notes and snippets"
            className="bg-white/5 rounded-full outline-none px-3 py-0.5 text-[17px] w-[150px] focus:bg-white/10 placeholder:text-white/30"
          />
          {tagFilter && (
            <button className={`${ghost} bg-white/10`} onClick={() => setTagFilter('')}>
              #{tagFilter} ×
            </button>
          )}
          <button className={ghost} onClick={addNote}>
            New note
          </button>
          <div className="flex rounded-full border border-white/15 p-0.5 text-[17px]" role="group" aria-label="Editor mode">
            {[
              [false, 'Write'],
              [true, 'Code view'],
            ].map(([v, l]) => (
              <button
                key={String(l)}
                aria-pressed={codeView === v}
                onClick={() => setCodeView(v as boolean)}
                className={`rounded-full px-3 py-0.5 cursor-pointer transition-colors ${codeView === v ? 'bg-white text-black' : 'text-white/70 hover:text-white'}`}
              >
                {l as string}
              </button>
            ))}
          </div>
          <button
            className={ghost}
            onClick={() => setToolsOpen((v) => !v)}
            aria-pressed={toolsOpen}
            aria-label={toolsOpen ? 'Hide tools sidebar' : 'Show tools sidebar'}
            title="Toggle tools (Ctrl \\)"
          >
            {toolsOpen ? 'Hide tools' : 'Show tools'}
          </button>
        </header>
        <div className="flex flex-1 min-h-0 border-t border-white/10">
          <ul className="w-[170px] shrink-0 overflow-auto border-r border-white/10 p-2 flex flex-col gap-1">
            {visibleNotes.map((n) => (
              <li key={n.id} className="group relative">
                <button
                  onClick={() => setActiveId(n.id)}
                  className={`w-full text-left rounded-xl px-3 py-2 cursor-pointer text-[19px] ${
                    n.id === activeId ? 'bg-white/10' : 'text-white/60 hover:bg-white/5'
                  }`}
                >
                  <span className="block truncate pr-10">{n.pinned ? '\u2605 ' : ''}{n.title || 'Untitled'}</span>
                  {!!n.tags?.length && (
                    <span className="flex gap-1 flex-wrap mt-0.5">
                      {n.tags.map((t) => (
                        <span key={t} role="button" onClick={(e) => { e.stopPropagation(); setTagFilter(t) }}
                          className="text-[13px] text-white/50 hover:text-white">#{t}</span>
                      ))}
                    </span>
                  )}
                </button>
                <button
                  onClick={() => setNotes((a) => a.map((x) => (x.id === n.id ? { ...x, pinned: !x.pinned } : x)))}
                  className="absolute right-2 top-2 text-[14px] text-white/50 hover:text-white opacity-0 group-hover:opacity-100 focus:opacity-100 cursor-pointer"
                >
                  {n.pinned ? 'Unpin' : 'Pin'}
                </button>
              </li>
            ))}
            {!visibleNotes.length && <li className="text-white/40 px-3 py-2">{notes.length ? 'No matches' : 'No notes yet'}</li>}
          </ul>
          {active ? (
            <div className="flex-1 min-w-0 flex flex-col">
              <input
                value={active.title}
                onChange={(e) => patch({ title: e.target.value })}
                placeholder="Title"
                className="bg-transparent outline-none px-6 pt-4 text-[34px] w-full"
              />
              <input
                key={active.id + rev}
                defaultValue={active.tags?.join(', ') ?? ''}
                onBlur={(e) => patch({ tags: e.target.value.split(',').map((t) => t.trim().replace(/^#/, '')).filter(Boolean) })}
                onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
                placeholder="Tags, comma separated"
                aria-label="Tags"
                className="bg-transparent outline-none px-6 pb-1 text-[16px] text-white/60 w-full placeholder:text-white/25"
              />
              {codeView ? (
                <textarea
                  ref={area}
                  value={active.body}
                  onChange={(e) => patch({ body: e.target.value })}
                  onMouseUp={showToolbar}
                  onKeyUp={(e) => {
                    const t = e.currentTarget
                    if (t.selectionStart === t.selectionEnd) setSel(null)
                  }}
                  spellCheck={false}
                  placeholder="Write markdown…"
                  className="flex-1 resize-none bg-transparent outline-none px-6 py-3 font-mono text-[13px] leading-6 text-white/85"
                />
              ) : (
                <div
                  ref={rich}
                  contentEditable
                  suppressContentEditableWarning
                  onInput={syncRich}
                  onKeyDown={richKeyDown}
                  onKeyUp={rememberRange}
                  onMouseDown={richMouseDown}
                  onMouseUp={richMouseUp}
                  onPaste={(e) => {
                    const f = Array.from(e.clipboardData.files).find((x) => x.type.startsWith('image/'))
                    if (f) {
                      e.preventDefault()
                      uploadImage(f)
                    }
                  }}
                  onDrop={(e) => {
                    const f = Array.from(e.dataTransfer.files).find((x) => x.type.startsWith('image/'))
                    if (f) {
                      e.preventDefault()
                      uploadImage(f)
                    }
                  }}
                  className="md flex-1 overflow-auto px-6 py-3 text-[20px] leading-7 outline-none"
                />
              )}
              <footer className="px-6 py-2 text-white/40 text-[15px]">
                {words} words · saved locally
              </footer>
            </div>
          ) : (
            <div className="flex-1 grid place-items-center text-white/40 text-[22px]">
              Create a note to begin
            </div>
          )}
        </div>
      </section>

      {/* Snippets */}
      <section className={panel}>
        <header className="flex items-center justify-center relative px-4 pt-[11px] pb-2">
          <h2 className="font-serif-italic italic text-[20px] leading-none">Code Snippets</h2>
          {active && <span className="absolute left-4 top-[13px] max-w-[90px] truncate text-[13px] text-white/35" title={active.title}>{active.title || 'Untitled'}</span>}
          <button
            className="absolute right-3 top-2 text-[22px] leading-none text-white/60 hover:text-white cursor-pointer"
            aria-label="Add snippet"
            onClick={() =>
              addSnippet({ id: uid(), title: 'New snippet', lang: 'js', code: '' }, true)
            }
          >
            +
          </button>
        </header>
        <div className="flex-1 overflow-auto p-3 flex flex-col gap-3">
          {visibleSnips.map((s) => {
            const n = noteSnips.indexOf(s) + 1
            const update = (next: Snippet) => setSnips((a) => a.map((x) => (x.id === s.id ? next : x)))
            const copy = () => navigator.clipboard.writeText(s.code).then(() => setToast('Copied'))
            const ins = () => insert(`\n\`\`\`${s.lang}\n${s.code}\n\`\`\`\n`)
            return editing.includes(s.id) ? (
              <SnippetEditor
                key={s.id}
                n={n}
                snip={s}
                onSave={(next) => {
                  update(next)
                  setEditing((e) => e.filter((i) => i !== s.id))
                  setToast(`Snippet ${n} saved`)
                }}
                onDelete={() => delSnippet(s)}
              />
            ) : (
              <SnippetSaved
                key={s.id}
                n={n}
                snip={s}
                onEdit={() => setEditing((e) => [...e, s.id])}
                onCopy={copy}
                onInsert={ins}
                onDelete={() => delSnippet(s)}
                onPin={() => update({ ...s, pinned: !s.pinned })}
                onOpen={() => setModal({ type: 'code', id: s.id })}
                onTag={setTagFilter}
              />
            )
          })}
          {!visibleSnips.length && noteSnips.length > 0 && <p className="text-white/40 text-center mt-6 text-[18px]">No matches</p>}
          {!noteSnips.length && (
            <p className="text-white/40 text-center mt-6 text-[18px]">Press + to add a snippet to this note</p>
          )}
        </div>
      </section>

      {/* Tools */}
      {toolsOpen && (
      <section className={panel}>
        <header className="flex justify-center items-center relative px-4 pt-[11px] pb-2">
          <h2 className="font-serif text-[20px] leading-none">Tools</h2>
          <button
            onClick={() => setToolsOpen(false)}
            aria-label="Hide tools sidebar"
            className="absolute right-3 top-2 text-[20px] leading-none text-white/50 hover:text-white cursor-pointer"
          >
            ×
          </button>
        </header>
        <div className="p-3 flex flex-col gap-5 overflow-auto">
          <Group label="Notes">
            <button className={ghost} disabled={!active} onClick={() => active && download(`${active.title || 'note'}.md`, embedImages(`# ${active.title}\n\n${active.body}\n`))}>
              Export note
            </button>
            <button className={ghost} onClick={() => download('notes.md', embedImages(notesToMd(notes)))}>
              Export all
            </button>
            <button className={ghost} onClick={() => noteImport.current?.click()}>
              Import .md
            </button>
            <button className={ghost} disabled={!active} onClick={delNote}>
              Delete note
            </button>
          </Group>
          <Group label="Snippets">
            <button className={ghost} onClick={() => download('snippets.md', snippetsToMd(snips))}>
              Export .md
            </button>
            <button className={ghost} onClick={() => snipImport.current?.click()}>
              Import .md
            </button>
          </Group>
          <Group label="Insert">
            <button className={ghost} onClick={() => insert(new Date().toLocaleString())}>
              Date & time
            </button>
            <button className={ghost} disabled={!active} onClick={() => imageInput.current?.click()}>
              Image upload
            </button>
            <button className={ghost} onClick={() => insert('\n```js\n\n```\n')}>
              Code block
            </button>
            <button className={ghost} onClick={() => insert('\n- [ ] \n')}>
              Checklist
            </button>
          </Group>
          <Group label="Utilities">
            <button
              className={ghost}
              disabled={!active}
              onClick={() => active && navigator.clipboard.writeText(active.body).then(() => setToast('Copied'))}
            >
              Copy markdown
            </button>
            <button
              className={ghost}
              disabled={!active}
              onClick={() => {
                if (!active) return
                try {
                  patch({ body: JSON.stringify(JSON.parse(active.body), null, 2) })
                  setRev((r) => r + 1)
                } catch {
                  setToast('Body is not valid JSON')
                }
              }}
            >
              Format JSON
            </button>
          </Group>
          <Group label="Workspace">
            <button className={ghost} onClick={() => setModal({ type: 'trash' })}>
              Trash ({trash.length})
            </button>
            <button className={ghost} onClick={() => setModal({ type: 'help' })}>
              Shortcuts
            </button>
          </Group>
        </div>
      </section>
      )}

      <input ref={imageInput} type="file" accept="image/*" hidden
        onChange={(e) => {
          uploadImage(e.target.files?.[0])
          e.target.value = ''
        }}
      />
      <input ref={noteImport} type="file" accept=".md,.markdown,text/markdown" multiple hidden
        onChange={(e) => {
          Array.from(e.target.files ?? []).forEach((f) =>
            readFile(f, (t) => {
              const imp = mdToNotes(t)
              if (!imp.length) return setToast('No notes found')
              setNotes((n) => [...imp, ...n])
              setActiveId(imp[0].id)
              setToast(`Imported ${imp.length} note${imp.length > 1 ? 's' : ''}`)
            }),
          )
          e.target.value = ''
        }}
      />
      <input ref={snipImport} type="file" accept=".md,.markdown,text/markdown" hidden
        onChange={(e) => {
          readFile(e.target.files?.[0], (t) => {
            const imp = mdToSnippets(t)
            if (!imp.length) return setToast('No snippets found (use ## Title + code fence)')
            setSnips((s) => [...imp.map((i) => ({ ...i, noteId: activeId })), ...s])
            setToast(`Imported ${imp.length} snippet${imp.length > 1 ? 's' : ''}`)
          })
          e.target.value = ''
        }}
      />
      {imgSel && (
        <div
          onMouseDown={(e) => e.preventDefault()}
          style={{ left: imgSel.x, top: imgSel.y }}
          className="fixed z-50 -translate-x-1/2 flex items-center gap-0.5 rounded-2xl bg-[#1e1e1e] border border-white/15 shadow-2xl p-1 text-[17px]"
        >
          <input
            type="range"
            min={10}
            max={100}
            step={1}
            value={imgW}
            aria-label="Image width"
            onChange={(e) => setImgWidth(`${e.target.value}%`)}
            className="w-28 mx-2 accent-white cursor-pointer"
          />
          {['25%', '50%', '100%'].map((w) => (
            <button key={w} onClick={() => setImgWidth(w)} className="h-8 px-2 rounded-lg hover:bg-white/15 cursor-pointer">{w}</button>
          ))}
          <span className="w-px h-5 bg-white/15 mx-1" />
          <button onClick={removeImg} className="h-8 px-2 rounded-lg hover:bg-white/15 cursor-pointer">Remove</button>
        </div>
      )}
      {sel && (
        <div
          onMouseDown={(e) => e.preventDefault()}
          style={{ left: sel.x, top: sel.y }}
          className="fixed z-50 -translate-x-1/2 flex items-center gap-0.5 rounded-2xl bg-[#1e1e1e] border border-white/15 shadow-2xl p-1 text-[17px]"
        >
          {([
            ['bold', 'B', 'font-bold', 'Bold'],
            ['italic', 'I', 'italic', 'Italic'],
            ['underline', 'U', 'underline', 'Underline'],
            ['strike', 'S', 'line-through', 'Strikethrough'],
            ['h1', 'H1', '', 'Heading 1'],
            ['h2', 'H2', '', 'Heading 2'],
            ['h3', 'H3', '', 'Heading 3'],
            ['sub', 'x\u2082', '', 'Subscript'],
            ['sup', 'x\u00b2', '', 'Superscript'],
            ['mark', 'Hi', '', 'Highlight'],
            ['quote', '\u201c', '', 'Quote'],
            ['code', '</>', 'font-mono text-[13px]', 'Inline code'],
          ] as const).map(([c, l, cls, t]) => (
            <button key={c} title={t} aria-label={t} onClick={() => fmt(c)}
              className={`min-w-8 h-8 px-1.5 rounded-lg hover:bg-white/15 cursor-pointer ${cls}`}>
              {l}
            </button>
          ))}
          <span className="w-px h-5 bg-white/15 mx-1" />
          {[14, 20, 28, 36, 48].map((n) => (
            <button key={n} title={`Text size ${n}px${n === 20 ? ' (normal)' : ''}`} aria-label={`Text size ${n}px`}
              onClick={() => fmt('size', String(n))}
              className="min-w-7 h-8 px-1 rounded-lg hover:bg-white/15 cursor-pointer leading-none"
              style={{ fontSize: 12 + (n - 14) * 0.3 }}>
              A
            </button>
          ))}
          <span className="w-px h-5 bg-white/15 mx-1" />
          <button onClick={saveSnippet} className="h-8 px-2 rounded-lg hover:bg-white/15 cursor-pointer whitespace-nowrap">
            Save snippet
          </button>
        </div>
      )}
      {modal && (
        <Modal onClose={() => setModal(null)} title={modal.type === 'code' ? snips.find((x) => x.id === modal.id)?.title ?? '' : modal.type === 'help' ? 'Keyboard shortcuts' : `Trash (${trash.length})`}>
          {modal.type === 'code' && (() => {
            const sn = snips.find((x) => x.id === modal.id)
            if (!sn) return null
            return (
              <>
                <div className="flex gap-2 text-[14px] text-white/50 mb-2">
                  <span className="bg-white/10 rounded-full px-2">{sn.lang}</span>
                  {sn.tags?.map((t) => <span key={t}>#{t}</span>)}
                </div>
                {sn.note && <p className="font-serif-italic italic text-white/70 mb-3">{sn.note}</p>}
                <CodeBlock code={sn.code} lang={sn.lang} lines={sn.lines !== false} full />
                <div className="flex gap-3 mt-4 text-[17px]">
                  <button className={ghost} onClick={() => navigator.clipboard.writeText(sn.code).then(() => setToast('Copied'))}>Copy</button>
                  <button className={ghost} onClick={() => { insert(`\n\`\`\`${sn.lang}\n${sn.code}\n\`\`\`\n`); setModal(null) }}>Insert</button>
                  <button className={ghost} onClick={() => { setEditing((e) => [...e, sn.id]); setModal(null) }}>Edit</button>
                </div>
              </>
            )
          })()}
          {modal.type === 'help' && (
            <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-[19px]">
              {[
                ['Ctrl/Cmd + N', 'New note'],
                ['Ctrl/Cmd + K', 'Search'],
                ['Ctrl/Cmd + \\', 'Toggle tools sidebar'],
                ['Ctrl/Cmd + Shift + C', 'Toggle code view'],
                ['Ctrl/Cmd + B / I', 'Bold / italic (code view)'],
                ['Double-click snippet', 'Full code view'],
                ['Esc', 'Close dialog'],
              ].map(([k, v]) => (
                <div key={k} className="contents"><dt className="font-mono text-[13px] text-white/60 pt-1">{k}</dt><dd>{v}</dd></div>
              ))}
            </dl>
          )}
          {modal.type === 'trash' && (
            <div className="flex flex-col gap-2">
              {!trash.length && <p className="text-white/40">Trash is empty</p>}
              {trash.map((t) => (
                <div key={t.at + t.item.id} className="flex items-center gap-3 border border-white/10 rounded-xl px-3 py-2">
                  <span className="text-[13px] text-white/40 w-14">{t.kind}</span>
                  <span className="flex-1 truncate text-[19px]">{t.item.title || 'Untitled'}</span>
                  <button className="text-white/70 hover:text-white cursor-pointer" onClick={() => restore(t)}>Restore</button>
                  <button className="text-white/40 hover:text-white cursor-pointer" onClick={() => setTrash((tr) => tr.filter((i) => i !== t))}>Delete</button>
                </div>
              ))}
              {!!trash.length && <button className={`${ghost} self-start mt-2`} onClick={() => setTrash([])}>Empty trash</button>}
            </div>
          )}
        </Modal>
      )}
      {toast && (
        <div className="fixed bottom-5 left-1/2 -translate-x-1/2 bg-white text-black rounded-full px-4 py-1.5 text-[18px] flex gap-3 items-center z-[60]">
          {toast.msg}
          {toast.undo && (
            <button className="underline cursor-pointer" onClick={() => { toast.undo?.(); setToastState(null) }}>
              Undo
            </button>
          )}
        </div>
      )}
    </div>
  )
}

function Group({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-2 items-stretch">
      <span className="font-serif-italic italic text-white/40 text-[16px] text-center">{label}</span>
      <div className="flex flex-col gap-1.5 [&>button]:text-center [&>button:disabled]:opacity-30 [&>button:disabled]:pointer-events-none">
        {children}
      </div>
    </div>
  )
}

function CodeBlock({ code, lang, lines, full }: { code: string; lang: string; lines: boolean; full?: boolean }) {
  const all = code.split('\n')
  const shown = full ? all : all.slice(0, 6)
  return (
    <div className="relative flex bg-black/40 rounded-xl overflow-hidden font-mono text-[12px] leading-5">
      {lines && (
        <pre aria-hidden className={`select-none text-right text-white/30 py-2 px-2 border-r border-white/10 ${full ? 'text-[13px] leading-6' : ''}`}>
          {shown.map((_, k) => k + 1).join('\n')}
        </pre>
      )}
      <pre
        className={`flex-1 min-w-0 overflow-x-auto p-2 text-white/85 ${full ? 'text-[13px] leading-6' : ''}`}
        dangerouslySetInnerHTML={{ __html: code.trim() ? highlight(shown.join('\n'), lang) : '<span class="text-white/30">empty</span>' }}
      />
      {!full && all.length > 6 && (
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-8 bg-gradient-to-t from-[#0b0b0b] to-transparent" />
      )}
    </div>
  )
}

function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null
    ref.current?.focus()
    return () => prev?.focus()
  }, [])
  return (
    <div className="fixed inset-0 z-[70] bg-black/70 grid place-items-center p-4" onMouseDown={onClose}>
      <div
        ref={ref}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onMouseDown={(e) => e.stopPropagation()}
        className="bg-panel border border-white/10 rounded-[19px] w-full max-w-[860px] max-h-[88vh] flex flex-col outline-none"
      >
        <header className="flex items-center px-6 pt-4 pb-2">
          <h2 className="font-serif text-[28px] flex-1 truncate">{title}</h2>
          <button className={ghost} onClick={onClose}>Close</button>
        </header>
        <div className="overflow-auto px-6 pb-6 pt-2">{children}</div>
      </div>
    </div>
  )
}

function SnippetEditor({ n, snip, onSave, onDelete }: { n: number; snip: Snippet; onSave: (s: Snippet) => void; onDelete: () => void }) {
  const [d, setD] = useState(snip)
  const [tags, setTags] = useState(snip.tags?.join(', ') ?? '')
  const lines = d.lines !== false
  const count = Math.max(d.code.split('\n').length, 5)
  const act = 'hover:text-white cursor-pointer'
  return (
    <article className="rounded-2xl border border-white/20 p-3 flex flex-col gap-2">
      <div className="flex gap-2 items-center">
        <span className="grid place-items-center size-6 shrink-0 rounded-full bg-white text-black text-[14px]">{n}</span>
        <input value={d.title} onChange={(e) => setD({ ...d, title: e.target.value })} aria-label="Snippet title" className="bg-transparent outline-none flex-1 min-w-0 text-[19px]" />
        <input value={d.lang} onChange={(e) => setD({ ...d, lang: e.target.value })} aria-label="Language" className="bg-white/10 rounded-full outline-none w-14 text-center text-[14px] py-0.5" />
      </div>
      <div className="flex bg-black/40 rounded-xl overflow-hidden">
        {lines && (
          <pre aria-hidden className="select-none text-right font-mono text-[12px] leading-5 text-white/30 py-2 px-2 border-r border-white/10">
            {Array.from({ length: count }, (_, k) => k + 1).join('\n')}
          </pre>
        )}
        <textarea value={d.code} rows={count} wrap="off" spellCheck={false} placeholder="code…" onChange={(e) => setD({ ...d, code: e.target.value })}
          className="flex-1 min-w-0 bg-transparent p-2 font-mono text-[12px] leading-5 outline-none resize-none text-white/85 overflow-x-auto" />
      </div>
      <input value={d.note ?? ''} onChange={(e) => setD({ ...d, note: e.target.value })} placeholder="Annotation…" aria-label="Annotation"
        className="bg-transparent outline-none border-b border-white/10 pb-1 font-serif-italic italic text-[16px] text-white/70 placeholder:text-white/30" />
      <input value={tags} onChange={(e) => setTags(e.target.value)} placeholder="Tags, comma separated" aria-label="Tags"
        className="bg-transparent outline-none border-b border-white/10 pb-1 text-[16px] text-white/70 placeholder:text-white/30" />
      <div className="flex items-center gap-3 text-[16px] text-white/60 flex-wrap">
        <button
          onClick={() => onSave({ ...d, tags: tags.split(',').map((t) => t.trim().replace(/^#/, '')).filter(Boolean) })}
          className="rounded-full px-3 py-0.5 bg-white text-black cursor-pointer"
        >
          Save
        </button>
        <button className={act} onClick={() => setD({ ...d, lines: !lines })}>{lines ? 'Hide' : 'Show'} numbers</button>
        <button className={`${act} ml-auto`} onClick={onDelete}>Delete</button>
      </div>
    </article>
  )
}

function SnippetSaved({
  n, snip, onEdit, onCopy, onInsert, onDelete, onPin, onOpen, onTag,
}: {
  n: number
  snip: Snippet
  onEdit: () => void
  onCopy: () => void
  onInsert: () => void
  onDelete: () => void
  onPin: () => void
  onOpen: () => void
  onTag: (t: string) => void
}) {
  const btn = 'px-2 py-0.5 rounded-full hover:bg-white/15 cursor-pointer'
  return (
    <article
      onDoubleClick={onOpen}
      title="Double-click for full code view"
      className="group relative rounded-2xl border border-white/10 hover:border-white/25 focus-within:border-white/25 p-3 flex flex-col gap-2 transition-colors"
    >
      <div className="flex gap-2 items-center">
        <span className="grid place-items-center size-6 shrink-0 rounded-full bg-white/10 text-[14px]">{n}</span>
        <h3 className="flex-1 min-w-0 truncate text-[19px]">{snip.pinned ? '\u2605 ' : ''}{snip.title}</h3>
        <span className="bg-white/10 rounded-full px-2 text-[13px] py-0.5">{snip.lang}</span>
      </div>
      <CodeBlock code={snip.code} lang={snip.lang} lines={snip.lines !== false} />
      {snip.note && <p className="font-serif-italic italic text-[16px] text-white/60">{snip.note}</p>}
      {!!snip.tags?.length && (
        <div className="flex gap-2 flex-wrap text-[14px] text-white/50">
          {snip.tags.map((t) => (
            <button key={t} onClick={() => onTag(t)} className="hover:text-white cursor-pointer">#{t}</button>
          ))}
        </div>
      )}
      <div
        className="absolute right-2 top-2 flex gap-0.5 rounded-full bg-[#1e1e1e] border border-white/15 p-0.5 text-[15px] shadow-xl
          opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 [@media(hover:none)]:opacity-100 transition-opacity"
      >
        <button className={btn} onClick={onEdit}>Edit</button>
        <button className={btn} onClick={onCopy}>Copy</button>
        <button className={btn} onClick={onInsert}>Insert</button>
        <button className={btn} onClick={onPin}>{snip.pinned ? 'Unpin' : 'Pin'}</button>
        <button className={btn} onClick={onDelete}>Delete</button>
      </div>
    </article>
  )
}
