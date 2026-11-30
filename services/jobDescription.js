const cheerio = require('cheerio');

// Recognize HTML formatting without interpreting plain-text comparisons such as x < 5.
const markup = /<\/?(?:html|body|div|p|br|hr|strong|b|em|i|u|s|strike|span|font|small|big|sub|sup|h[1-6]|ul|ol|li|dl|dt|dd|blockquote|pre|code|a|table|thead|tbody|tfoot|tr|td|th|section|article|header|footer|main|aside|img|script|style|iframe|object|embed|template|noscript|svg|form|input|button|label|video|audio|source|link|meta)\b[^>]*>|<!--/i;
const block = /^(?:address|article|aside|blockquote|dd|div|dl|dt|footer|h[1-6]|header|main|ol|p|pre|section|table|tr|ul)$/;
const ignored = /^(?:script|style|template|noscript|iframe|object|embed|svg|head)$/;
const entity = /&(?:#[0-9]+|#x[0-9a-f]+|[a-z][a-z0-9]+);/i;

function decode(value) {
  // Protect literal angle brackets when decoding entities.
  return cheerio.load(value.replace(/</g, '&lt;').replace(/>/g, '&gt;'), {}, false).root().text();
}

function extract(value) {
  const $ = cheerio.load(value, {}, false);
  function visit(node) {
    if (node.type === 'text') return node.data;
    const tag = node.name || '';
    if (ignored.test(tag) || node.type === 'comment') return '';
    if (tag === 'br' || tag === 'hr') return '\n';
    const text = (node.children || []).map(visit).join('');
    if (tag === 'li') return '\n• ' + text.trim() + '\n';
    if (tag === 'td' || tag === 'th') return text + ' ';
    return block.test(tag) ? '\n' + text + '\n' : text;
  }
  return $.root().contents().toArray().map(visit).join('');
}

function normalizeJobDescription(input) {
  let value = typeof input === 'string' ? input : '';
  // A bounded number of passes handles raw, escaped and double-escaped HTML.
  for (let i = 0; i < 4; i++) {
    if (markup.test(value)) {
      value = extract(value);
    } else if (entity.test(value)) {
      const decoded = decode(value);
      if (decoded === value) break;
      value = decoded;
    } else break;
  }
  return value.replace(/\r\n?/g, '\n').replace(/\u00a0/g, ' ')
    .split('\n').map(line => line.replace(/[\t ]+/g, ' ').trim()).join('\n')
    .replace(/\n{3,}/g, '\n\n').trim();
}

module.exports = normalizeJobDescription;
