'use strict';

var assert = require('assert');
var engine = require('./tts-engine.js');

// 1. Empty / whitespace input
assert.deepStrictEqual(engine.splitTextIntoChunks(''), []);
assert.deepStrictEqual(engine.splitTextIntoChunks('   \n\n\t  '), []);
assert.strictEqual(engine.countWords('   '), 0);

var emptyStats = engine.computeTextStats('', 1.0);
assert.strictEqual(emptyStats.words, 0);
assert.strictEqual(emptyStats.chunkCount, 0);
assert.strictEqual(emptyStats.estimatedDuration, '0s');

// 2. Multi-paragraph sentence splitting preserves every word
var sample = [
  'First sentence here. Second sentence follows!',
  '',
  'New paragraph starts now? Yes it does.'
].join('\n');

var chunks = engine.splitTextIntoChunks(sample, 220);
assert.strictEqual(chunks.length, 2);
assert.strictEqual(chunks[0].paragraphBreakAfter, true);
assert.strictEqual(chunks[1].paragraphBreakAfter, true);
assert.strictEqual(
  chunks.map(function (c) { return c.text; }).join(' '),
  'First sentence here. Second sentence follows! New paragraph starts now? Yes it does.'
);

// 3. Long unpunctuated run-on sentence splits cleanly within limit
var words = [];
for (var i = 0; i < 120; i++) {
  words.push('word' + i);
}
var runOn = words.join(' ');
var runOnChunks = engine.splitTextIntoChunks(runOn, 180);
assert.ok(runOnChunks.length > 1, 'Expected multiple chunks for long run-on');
runOnChunks.forEach(function (chunk) {
  assert.ok(chunk.text.length <= 180, 'Chunk exceeded max limit: ' + chunk.text.length);
});
assert.strictEqual(
  runOnChunks.map(function (c) { return c.text; }).join(' '),
  runOn
);

// 4. Huge 25,000-word document (no word limit!)
var largeParagraphs = [];
for (var p = 0; p < 500; p++) {
  var paraWords = [];
  for (var w = 0; w < 50; w++) {
    paraWords.push('token' + ((p * 50 + w) % 997));
  }
  largeParagraphs.push(paraWords.join(' ') + '.');
}
var hugeText = largeParagraphs.join('\n\n');
var hugeStats = engine.computeTextStats(hugeText, 1.25, 220);
assert.strictEqual(hugeStats.words, 25000);
assert.ok(hugeStats.chunks.length >= 250);
hugeStats.chunks.forEach(function (chunk) {
  assert.ok(chunk.text.length <= 220);
});
var rejoinedWordCount = hugeStats.chunks
  .map(function (c) { return c.text; })
  .join(' ')
  .trim()
  .split(/\s+/).length;
assert.strictEqual(rejoinedWordCount, 25000);

// 5. Markdown sanitization & chunking on a multi-section sample document
var markdownSample = [
  '# Project Overview',
  '',
  '| Setting | Value |',
  '| :--- | :--- |',
  '| Rate | 1.0x |',
  '| Pitch | 1.0 |',
  '',
  '> **Note:** Read [documentation](https://example.com) and run `npm test`.',
  '',
  '```js',
  'console.log("hello world");',
  '```',
  '',
  '---',
  '',
  'This is *italic* and **bold** text across a second paragraph. Another sentence follows cleanly.'
].join('\n');

var sanitized = engine.sanitizeMarkdownForSpeech(markdownSample);
assert.ok(!sanitized.includes('```'), 'Code fences should be stripped');
assert.ok(!sanitized.includes('https://example.com'), 'Markdown link URLs should be stripped');
assert.ok(sanitized.includes('documentation'), 'Markdown link labels should remain');
assert.ok(sanitized.includes('italic') && sanitized.includes('bold'), 'Emphasis text should remain');

var mdStats = engine.computeTextStats(sanitized, 1.0, 220);
assert.ok(mdStats.words >= 25);
assert.ok(mdStats.chunkCount >= 2);
mdStats.chunks.forEach(function (chunk) {
  assert.ok(chunk.text.length <= 220, 'Markdown chunk exceeded max limit: ' + chunk.text.length);
});

// 6. Unbroken 500-char token does not hang or overflow
var unbroken = new Array(501).join('x');
var unbrokenChunks = engine.splitTextIntoChunks(unbroken, 120);
assert.strictEqual(unbrokenChunks.length, 5);
assert.strictEqual(unbrokenChunks.map(function (c) { return c.text; }).join(''), unbroken);

console.log('All TTSEngine tests passed! Huge chunks:', hugeStats.chunkCount, 'words:', hugeStats.words);
