// Clean descriptions from older imports as well as freshly imported text.
// HTML is parsed in an inert template, never inserted into the live document.
const markup = /<\/?(?:html|body|div|p|br|hr|strong|b|em|i|u|s|strike|span|font|small|big|sub|sup|h[1-6]|ul|ol|li|dl|dt|dd|blockquote|pre|code|a|table|thead|tbody|tfoot|tr|td|th|section|article|header|footer|main|aside|img|script|style|iframe|object|embed|template|noscript|svg|form|input|button|label|video|audio|source|link|meta)\b[^>]*>|<!--/i
const block = /^(?:address|article|aside|blockquote|dd|div|dl|dt|footer|h[1-6]|header|main|ol|p|pre|section|table|tr|ul)$/
const ignored = /^(?:script|style|template|noscript|iframe|object|embed|svg|head)$/
const entity = /&(?:#[0-9]+|#x[0-9a-f]+|[a-z][a-z0-9]+);/i

function extract(value: string): string {
  const template = document.createElement('template')
  template.innerHTML = value
  function visit(node: Node): string {
    if (node.nodeType === Node.TEXT_NODE) return node.textContent ?? ''
    if (node.nodeType === Node.COMMENT_NODE) return ''
    const tag = node.nodeName.toLowerCase()
    if (ignored.test(tag)) return ''
    if (tag === 'br' || tag === 'hr') return '\n'
    const text = Array.from(node.childNodes, visit).join('')
    if (tag === 'li') return '\n• ' + text.trim() + '\n'
    if (tag === 'td' || tag === 'th') return text + ' '
    return block.test(tag) ? '\n' + text + '\n' : text
  }
  return visit(template.content)
}

export function normalizeJobDescription(input: string): string {
  let value = input
  if (!markup.test(value) && !entity.test(value)) return value
  for (let i = 0; i < 4; i++) {
    if (markup.test(value)) {
      value = extract(value)
    } else if (entity.test(value)) {
      const decoded = extract(value.replace(/</g, '&lt;').replace(/>/g, '&gt;'))
      if (decoded === value) break
      value = decoded
    } else break
  }
  return value.replace(/\r\n?/g, '\n').replace(/\u00a0/g, ' ')
    .split('\n').map(line => line.replace(/[\t ]+/g, ' ').trim()).join('\n')
    .replace(/\n{3,}/g, '\n\n').trim()
}
