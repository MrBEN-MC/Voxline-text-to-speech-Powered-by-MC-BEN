(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.TTSEngine = factory();
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var DEFAULT_MAX_CHUNK_CHARS = 220;
  var BASE_WORDS_PER_MINUTE = 155;

  function normalizeText(input) {
    if (typeof input !== 'string') {
      return '';
    }
    return input.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  }

  function splitLongSegment(segment, maxChars) {
    var trimmed = segment.trim();
    if (!trimmed) {
      return [];
    }
    if (trimmed.length <= maxChars) {
      return [trimmed];
    }

    var pieces = [];
    // First break gently along clause boundaries where punctuation is followed by whitespace.
    var clauseParts = trimmed.split(/(?<=[,;:\u2014])\s+/);
    var buffer = '';

    for (var i = 0; i < clauseParts.length; i++) {
      var part = clauseParts[i].trim();
      if (!part) {
        continue;
      }

      if (part.length > maxChars) {
        if (buffer) {
          pieces.push(buffer);
          buffer = '';
        }
        var words = part.split(/\s+/);
        for (var w = 0; w < words.length; w++) {
          var word = words[w];
          if (!word) {
            continue;
          }
          if (word.length > maxChars) {
            if (buffer) {
              pieces.push(buffer);
              buffer = '';
            }
            for (var offset = 0; offset < word.length; offset += maxChars) {
              pieces.push(word.slice(offset, offset + maxChars));
            }
            continue;
          }
          var candidateWord = buffer ? buffer + ' ' + word : word;
          if (candidateWord.length > maxChars) {
            pieces.push(buffer);
            buffer = word;
          } else {
            buffer = candidateWord;
          }
        }
      } else {
        var candidateClause = buffer ? buffer + ' ' + part : part;
        if (candidateClause.length > maxChars) {
          pieces.push(buffer);
          buffer = part;
        } else {
          buffer = candidateClause;
        }
      }
    }

    if (buffer) {
      pieces.push(buffer);
    }

    return pieces;
  }

  /**
   * Splits arbitrary-length text into speakable chunks without dropping words
   * and without imposing any character or word cap.
   */
  function splitTextIntoChunks(rawText, maxChunkChars) {
    var limit = typeof maxChunkChars === 'number' && maxChunkChars >= 40
      ? Math.floor(maxChunkChars)
      : DEFAULT_MAX_CHUNK_CHARS;

    var normalized = normalizeText(rawText);
    if (!normalized.trim()) {
      return [];
    }

    var lines = normalized.split(/\n+/);
    var chunks = [];

    for (var l = 0; l < lines.length; l++) {
      var line = lines[l].trim();
      if (!line) {
        continue;
      }

      // Split into sentences while keeping terminal punctuation attached.
      var rawSentences = line.match(/[^.!?]+(?:[.!?]+["')\]]*)?|\S+/g) || [line];
      var sentenceGroup = '';

      for (var s = 0; s < rawSentences.length; s++) {
        var sentence = rawSentences[s].trim();
        if (!sentence) {
          continue;
        }

        if (sentence.length > limit) {
          if (sentenceGroup) {
            chunks.push({
              index: chunks.length,
              text: sentenceGroup,
              paragraphBreakAfter: false
            });
            sentenceGroup = '';
          }
          var subPieces = splitLongSegment(sentence, limit);
          for (var p = 0; p < subPieces.length; p++) {
            chunks.push({
              index: chunks.length,
              text: subPieces[p],
              paragraphBreakAfter: false
            });
          }
          continue;
        }

        var combined = sentenceGroup ? sentenceGroup + ' ' + sentence : sentence;
        if (combined.length > limit) {
          chunks.push({
            index: chunks.length,
            text: sentenceGroup,
            paragraphBreakAfter: false
          });
          sentenceGroup = sentence;
        } else {
          sentenceGroup = combined;
        }
      }

      if (sentenceGroup) {
        chunks.push({
          index: chunks.length,
          text: sentenceGroup,
          paragraphBreakAfter: true
        });
      } else if (chunks.length > 0) {
        chunks[chunks.length - 1].paragraphBreakAfter = true;
      }
    }

    return chunks;
  }

  function countWords(rawText) {
    var trimmed = normalizeText(rawText).trim();
    if (!trimmed) {
      return 0;
    }
    return trimmed.split(/\s+/).length;
  }

  function formatDurationSeconds(totalSeconds) {
    if (!totalSeconds || totalSeconds <= 0) {
      return '0s';
    }
    var rounded = Math.max(1, Math.round(totalSeconds));
    var hours = Math.floor(rounded / 3600);
    var minutes = Math.floor((rounded % 3600) / 60);
    var seconds = rounded % 60;

    if (hours > 0) {
      return hours + 'h ' + minutes + 'm';
    }
    if (minutes > 0) {
      return minutes + 'm ' + seconds + 's';
    }
    return seconds + 's';
  }

  function computeTextStats(rawText, rate, maxChunkChars) {
    var text = normalizeText(rawText);
    var words = countWords(text);
    var characters = text.length;
    var chunks = splitTextIntoChunks(text, maxChunkChars);
    var safeRate = typeof rate === 'number' && rate > 0 ? rate : 1;
    var estimatedSeconds = words > 0 ? (words / (BASE_WORDS_PER_MINUTE * safeRate)) * 60 : 0;

    return {
      words: words,
      characters: characters,
      chunkCount: chunks.length,
      estimatedDuration: formatDurationSeconds(estimatedSeconds),
      chunks: chunks
    };
  }

  function sanitizeMarkdownForSpeech(rawText) {
    // Strip common Markdown syntax tokens cleanly if a user loads a .md file.
    return normalizeText(rawText)
      .replace(/^#{1,6}\s+/gm, '')
      .replace(/```[\s\S]*?```/g, function (block) {
        return block.replace(/```[^\n]*\n?/g, '').replace(/```/g, '');
      })
      .replace(/`([^`]+)`/g, '$1')
      .replace(/!\[([^\]]*)\]\([^)]+\)/g, '$1')
      .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
      .replace(/^>\s?/gm, '')
      .replace(/^\s*\|[\s:|-]+\|\s*$/gm, '')
      .replace(/\|/g, ', ')
      .replace(/\*\*([^*]+)\*\*/g, '$1')
      .replace(/\*([^*]+)\*/g, '$1')
      .replace(/^-{3,}$/gm, '');
  }

  function normalizeLangTag(lang) {
    return String(lang || '').trim().replace(/_/g, '-').toLowerCase();
  }

  var NOVELTY_VOICE_RE = /\b(bad news|bahh|bells|boing|bubbles|cellos|good news|jester|organ|superstar|trinoids|whisper|wobble|zarvox)\b/i;
  var PREFERRED_EN_US_NAMES = [
    'samantha',
    'google us english',
    'microsoft aria',
    'microsoft jenny',
    'microsoft guy',
    'microsoft ava',
    'microsoft andrew',
    'alex',
    'ava',
    'allison',
    'aaron',
    'nicky',
    'victoria'
  ];

  function scoreVoiceForDefault(voice) {
    var lang = normalizeLangTag(voice && voice.lang);
    var lowerName = String((voice && voice.name) || '').trim().toLowerCase();
    var score = 0;

    if (lang === 'en-us' || lang.indexOf('en-us-') === 0) {
      score += 10000;
    } else if (lang === 'en' || lang.indexOf('en-') === 0) {
      score += 5000;
    }

    if (voice && voice.default) {
      if (lang === 'en-us' || lang.indexOf('en-us-') === 0) {
        score += 1000;
      } else if (lang === 'en' || lang.indexOf('en-') === 0) {
        score += 500;
      } else {
        score += 50;
      }
    }

    for (var i = 0; i < PREFERRED_EN_US_NAMES.length; i++) {
      if (lowerName.indexOf(PREFERRED_EN_US_NAMES[i]) !== -1) {
        score += 400 - i * 10;
        break;
      }
    }

    if (!NOVELTY_VOICE_RE.test(lowerName)) {
      score += 100;
    }

    if (voice && voice.localService) {
      score += 20;
    }

    return score;
  }

  /**
   * Selects the best default voice, prioritizing United States English (en-US)
   * before general English or browser defaults.
   */
  function pickPreferredVoice(voices) {
    if (!Array.isArray(voices) || !voices.length) {
      return null;
    }
    var best = voices[0];
    var bestScore = scoreVoiceForDefault(best);
    for (var i = 1; i < voices.length; i++) {
      var candidate = voices[i];
      var candidateScore = scoreVoiceForDefault(candidate);
      if (candidateScore > bestScore) {
        best = candidate;
        bestScore = candidateScore;
      }
    }
    return best;
  }

  /**
   * Snaps a raw numeric value to a slider's step increment within [min, max].
   */
  function snapRangeValue(raw, min, max, step) {
    var safeMin = typeof min === 'number' && !isNaN(min) ? min : 0;
    var safeMax = typeof max === 'number' && !isNaN(max) ? max : 100;
    var safeStep = typeof step === 'number' && step > 0 ? step : 1;
    var numeric = typeof raw === 'number' && !isNaN(raw) ? raw : safeMin;
    var clamped = Math.min(safeMax, Math.max(safeMin, numeric));
    var stepsFromMin = Math.round((clamped - safeMin) / safeStep);
    var snapped = Math.min(safeMax, Math.max(safeMin, safeMin + stepsFromMin * safeStep));
    var stepStr = String(safeStep);
    var dotIdx = stepStr.indexOf('.');
    var decimals = dotIdx === -1 ? 0 : stepStr.length - dotIdx - 1;
    return Number(snapped.toFixed(decimals));
  }

  return {
    DEFAULT_MAX_CHUNK_CHARS: DEFAULT_MAX_CHUNK_CHARS,
    splitTextIntoChunks: splitTextIntoChunks,
    countWords: countWords,
    formatDurationSeconds: formatDurationSeconds,
    computeTextStats: computeTextStats,
    sanitizeMarkdownForSpeech: sanitizeMarkdownForSpeech,
    normalizeLangTag: normalizeLangTag,
    pickPreferredVoice: pickPreferredVoice,
    snapRangeValue: snapRangeValue
  };
});
