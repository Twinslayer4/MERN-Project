const { test } = require('node:test');
const assert = require('node:assert/strict');
const normalize = require('../services/jobDescription');

test('raw HTML keeps heading, paragraph and bullet breaks', () => {
  assert.equal(normalize('<p><strong>Responsibilities:</strong></p><ul><li>Write code</li><li>Test &amp; review</li></ul>'), 'Responsibilities:\n\n• Write code\n\n• Test & review');
});
test('escaped and double-escaped formatting', () => {
  assert.equal(normalize('&lt;STRONG&gt;Skills&lt;/STRONG&gt;&lt;br&gt;C++ &amp; Python'), 'Skills\nC++ & Python');
  assert.equal(normalize('&amp;lt;strong&amp;gt;Skills&amp;lt;/strong&amp;gt;'), 'Skills');
});
test('plain text and angle-bracket comparisons remain text', () => {
  assert.equal(normalize('Experience with C++\n\nx < 5 & y > 0'), 'Experience with C++\n\nx < 5 & y > 0');
});
test('discard scripts and styles; decode entities', () => {
  assert.equal(normalize('<script>alert(1)</script><style>body{}</style><p>A&nbsp;&amp; B</p>'), 'A & B');
});
test('empty input', () => {
  assert.equal(normalize(null), '');
});
