(function () {
  'use strict';

  var SETTINGS_KEY = 'voxline_tts_settings_v1';
  var DRAFT_KEY = 'voxline_tts_draft_v1';

  var DEFAULT_SETTINGS = {
    voiceURI: '',
    hasCustomVoice: false,
    languageFilter: 'all',
    rate: 1.0,
    pitch: 1.0,
    volume: 1.0,
    pauseMs: 150,
    maxChunkChars: 220,
    cleanMarkdown: true
  };

  var SAMPLE_TEXT = [
    'Welcome to Voxline, powered by MC BEN. You can paste notes, articles, technical reports, or complete books here with no word or character cap.',
    'Long documents are divided cleanly along natural sentence breaks so your browser reads every paragraph from start to finish without cutting off.',
    'Use the voice controls on the right to choose any voice installed on your system, adjust speaking speed, fine tune pitch and volume, and control pause timing between segments.'
  ].join('\n\n');

  var dom = {
    textarea: document.getElementById('speech-input'),
    btnPaste: document.getElementById('btn-paste'),
    fileUpload: document.getElementById('file-upload'),
    btnSample: document.getElementById('btn-sample'),
    btnClear: document.getElementById('btn-clear'),
    statWords: document.getElementById('stat-words'),
    statChars: document.getElementById('stat-chars'),
    statChunks: document.getElementById('stat-chunks'),
    statDuration: document.getElementById('stat-duration'),
    statusBanner: document.getElementById('status-banner'),
    statusMessage: document.getElementById('status-message'),
    btnPlay: document.getElementById('btn-play'),
    btnPlayLabel: document.getElementById('btn-play-label'),
    btnPause: document.getElementById('btn-pause'),
    btnStop: document.getElementById('btn-stop'),
    btnPrev: document.getElementById('btn-prev'),
    btnNext: document.getElementById('btn-next'),
    playbackStateLabel: document.getElementById('playback-state-label'),
    chunkProgressLabel: document.getElementById('chunk-progress-label'),
    progressTrack: document.getElementById('progress-track'),
    progressFill: document.getElementById('progress-fill'),
    readerEmptyState: document.getElementById('reader-empty-state'),
    readerActiveState: document.getElementById('reader-active-state'),
    subtitleCarousel: document.getElementById('subtitle-carousel'),
    subtitlePrevCard: document.getElementById('subtitle-prev-card'),
    subtitleNextCard: document.getElementById('subtitle-next-card'),
    prevSegmentText: document.getElementById('prev-segment-text'),
    activeSegmentBadge: document.getElementById('active-segment-badge'),
    activeSegmentText: document.getElementById('active-segment-text'),
    nextSegmentText: document.getElementById('next-segment-text'),
    languageFilter: document.getElementById('language-filter'),
    voiceCountReadout: document.getElementById('voice-count-readout'),
    voiceSkeleton: document.getElementById('voice-skeleton'),
    voiceSelectWrap: document.getElementById('voice-select-wrap'),
    voiceSelect: document.getElementById('voice-select'),
    rateSlider: document.getElementById('rate-slider'),
    rateReadout: document.getElementById('rate-readout'),
    ratePresets: document.querySelectorAll('.rate-preset'),
    pitchSlider: document.getElementById('pitch-slider'),
    pitchReadout: document.getElementById('pitch-readout'),
    volumeSlider: document.getElementById('volume-slider'),
    volumeReadout: document.getElementById('volume-readout'),
    pauseSlider: document.getElementById('pause-slider'),
    pauseReadout: document.getElementById('pause-readout'),
    chunkSizeSelect: document.getElementById('chunk-size-select'),
    cleanMarkdownToggle: document.getElementById('clean-markdown-toggle'),
    btnResetSettings: document.getElementById('btn-reset-settings'),
    btnTestVoice: document.getElementById('btn-test-voice'),
    taglineWavePanel: document.getElementById('tagline-wave-panel'),
    taglineWaveBars: document.getElementById('tagline-wave-bars'),
    waveStatusLabel: document.getElementById('wave-status-label'),
    waveRateChip: document.getElementById('wave-rate-chip'),
    wavePitchChip: document.getElementById('wave-pitch-chip'),
    waveVolumeChip: document.getElementById('wave-volume-chip'),
    menuToggle: document.getElementById('menu-toggle'),
    mobileMenu: document.getElementById('mobile-menu')
  };

  var state = {
    settings: loadSettings(),
    voices: [],
    filteredVoices: [],
    chunks: [],
    currentChunkIndex: 0,
    lastRenderedIndex: -1,
    playback: 'idle', // 'idle' | 'playing' | 'paused'
    sessionToken: 0,
    nextTimerId: null,
    reapplyTimerId: null,
    statsTimerId: null,
    speechSupported: typeof window !== 'undefined' && 'speechSynthesis' in window && typeof SpeechSynthesisUtterance !== 'undefined'
  };

  function loadSettings() {
    var copy = Object.assign({}, DEFAULT_SETTINGS);
    try {
      var raw = localStorage.getItem(SETTINGS_KEY);
      if (!raw) {
        return copy;
      }
      var parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        if (typeof parsed.hasCustomVoice === 'boolean') copy.hasCustomVoice = parsed.hasCustomVoice;
        if (copy.hasCustomVoice && typeof parsed.voiceURI === 'string') copy.voiceURI = parsed.voiceURI;
        if (typeof parsed.languageFilter === 'string') copy.languageFilter = parsed.languageFilter;
        if (typeof parsed.rate === 'number') copy.rate = clamp(parsed.rate, 0.5, 2.0);
        if (typeof parsed.pitch === 'number') copy.pitch = clamp(parsed.pitch, 0.5, 2.0);
        if (typeof parsed.volume === 'number') copy.volume = clamp(parsed.volume, 0, 1);
        if (typeof parsed.pauseMs === 'number') copy.pauseMs = clamp(parsed.pauseMs, 0, 800);
        if (typeof parsed.maxChunkChars === 'number') copy.maxChunkChars = clamp(parsed.maxChunkChars, 120, 320);
        if (typeof parsed.cleanMarkdown === 'boolean') copy.cleanMarkdown = parsed.cleanMarkdown;
      }
    } catch (e) {
      // Ignore storage access errors.
    }
    return copy;
  }

  function saveSettings() {
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(state.settings));
    } catch (e) {
      // Ignore storage quota errors.
    }
  }

  function saveDraft(text) {
    try {
      localStorage.setItem(DRAFT_KEY, text);
    } catch (e) {
      // Ignore quota exceeded for multi megabyte pastes.
    }
  }

  function loadDraft() {
    try {
      return localStorage.getItem(DRAFT_KEY) || '';
    } catch (e) {
      return '';
    }
  }

  function clamp(val, min, max) {
    return Math.min(max, Math.max(min, val));
  }

  function cleanHyphensFromLabel(text) {
    return String(text || '').replace(/[-_]+/g, ' ').replace(/\s+/g, ' ').trim();
  }

  function formatLanguageLabel(langTag) {
    var cleanTag = String(langTag || 'unknown').trim();
    try {
      if (typeof Intl !== 'undefined' && typeof Intl.DisplayNames === 'function') {
        var display = new Intl.DisplayNames(['en'], { type: 'language' });
        var resolved = display.of(cleanTag);
        if (resolved) {
          return cleanHyphensFromLabel(resolved);
        }
      }
    } catch (e) {
      // Fallback below.
    }
    return cleanHyphensFromLabel(cleanTag);
  }

  function showStatus(message, isError) {
    if (!message) {
      dom.statusBanner.hidden = true;
      dom.statusBanner.classList.remove('is-error');
      dom.statusMessage.textContent = '';
      return;
    }
    dom.statusBanner.hidden = false;
    dom.statusBanner.classList.toggle('is-error', Boolean(isError));
    dom.statusMessage.textContent = message;
  }

  function getSpeakableText() {
    var raw = dom.textarea.value || '';
    if (state.settings.cleanMarkdown) {
      return window.TTSEngine.sanitizeMarkdownForSpeech(raw);
    }
    return raw;
  }

  function refreshStatsAndChunks() {
    var raw = dom.textarea.value || '';
    var speakable = getSpeakableText();
    var rawWordCount = window.TTSEngine.countWords(raw);
    var stats = window.TTSEngine.computeTextStats(
      speakable,
      state.settings.rate,
      state.settings.maxChunkChars
    );

    state.chunks = stats.chunks;
    if (state.currentChunkIndex >= state.chunks.length) {
      state.currentChunkIndex = 0;
    }

    dom.statWords.textContent = rawWordCount.toLocaleString();
    dom.statChars.textContent = raw.length.toLocaleString();
    dom.statChunks.textContent = stats.chunkCount.toLocaleString();
    dom.statDuration.textContent = stats.estimatedDuration;

    updateReaderDisplay();
  }

  function updateReaderDisplay() {
    var total = state.chunks.length;
    var hasChunks = total > 0;

    if (!hasChunks) {
      dom.readerEmptyState.hidden = false;
      dom.readerActiveState.hidden = true;
      dom.chunkProgressLabel.textContent = 'Segment 0 of 0';
      dom.progressFill.style.transform = 'scaleX(0)';
      dom.progressTrack.setAttribute('aria-valuenow', '0');
      state.lastRenderedIndex = -1;
    } else {
      dom.readerEmptyState.hidden = true;
      dom.readerActiveState.hidden = false;
      var activeIndex = clamp(state.currentChunkIndex, 0, total - 1);
      var currentNumber = activeIndex + 1;

      var prevChunk = activeIndex > 0 ? state.chunks[activeIndex - 1] : null;
      var nextChunk = activeIndex < total - 1 ? state.chunks[activeIndex + 1] : null;

      dom.prevSegmentText.textContent = prevChunk ? prevChunk.text : 'Beginning of script';
      dom.subtitlePrevCard.classList.toggle('is-placeholder', !prevChunk);
      dom.subtitlePrevCard.disabled = !prevChunk;

      dom.activeSegmentBadge.textContent = currentNumber + ' of ' + total;
      dom.activeSegmentText.textContent = state.chunks[activeIndex].text;

      dom.nextSegmentText.textContent = nextChunk ? nextChunk.text : 'End of script';
      dom.subtitleNextCard.classList.toggle('is-placeholder', !nextChunk);
      dom.subtitleNextCard.disabled = !nextChunk;

      if (state.lastRenderedIndex !== -1 && state.lastRenderedIndex !== activeIndex && dom.subtitleCarousel) {
        var animClass = activeIndex > state.lastRenderedIndex
          ? 'is-animating-forward'
          : 'is-animating-backward';
        dom.subtitleCarousel.classList.remove('is-animating-forward', 'is-animating-backward');
        void dom.subtitleCarousel.offsetWidth;
        dom.subtitleCarousel.classList.add(animClass);
      }
      state.lastRenderedIndex = activeIndex;

      dom.chunkProgressLabel.textContent = 'Segment ' + currentNumber + ' of ' + total;

      var progressFraction = state.playback === 'idle' && activeIndex === 0
        ? 0
        : currentNumber / total;
      dom.progressFill.style.transform = 'scaleX(' + progressFraction.toFixed(4) + ')';
      dom.progressTrack.setAttribute('aria-valuenow', String(Math.round(progressFraction * 100)));
    }

    updateControlStates();
  }

  function updateControlStates() {
    var hasText = state.chunks.length > 0;
    var isPlaying = state.playback === 'playing';
    var isPaused = state.playback === 'paused';

    dom.btnPlay.disabled = !state.speechSupported || isPlaying;
    dom.btnPlayLabel.textContent = isPaused ? 'Resume audio' : isPlaying ? 'Reading aloud' : 'Play audio';
    dom.btnPause.disabled = !isPlaying;
    dom.btnStop.disabled = state.playback === 'idle';
    dom.btnPrev.disabled = !hasText || state.currentChunkIndex <= 0;
    dom.btnNext.disabled = !hasText || state.currentChunkIndex >= state.chunks.length - 1;

    if (isPlaying) {
      dom.playbackStateLabel.textContent = 'Reading aloud';
    } else if (isPaused) {
      dom.playbackStateLabel.textContent = 'Playback paused';
    } else if (hasText) {
      dom.playbackStateLabel.textContent = 'Ready to read';
    } else {
      dom.playbackStateLabel.textContent = 'Waiting for text';
    }

    if (dom.taglineWavePanel) {
      dom.taglineWavePanel.classList.toggle('is-live', isPlaying);
      dom.taglineWavePanel.style.setProperty('--wave-rate', String(state.settings.rate));
      if (dom.waveStatusLabel) {
        dom.waveStatusLabel.textContent = isPlaying
          ? 'Reading at ' + state.settings.rate.toFixed(2) + 'x'
          : isPaused
          ? 'Paused'
          : 'Ambient pulse';
      }
    }
  }

  function syncSliderVisual(inputEl, numericValue, valueText) {
    if (!inputEl) return;
    inputEl.value = String(numericValue);
    var control = document.querySelector('[data-slider-for="' + inputEl.id + '"]');
    if (!control) return;
    var min = parseFloat(inputEl.min);
    var max = parseFloat(inputEl.max);
    var span = max - min;
    var pct = span > 0 ? clamp((numericValue - min) / span, 0, 1) : 0;
    var fill = control.querySelector('[data-slider-fill]');
    var thumb = control.querySelector('[data-slider-thumb]');
    if (fill) {
      fill.style.transform = 'scaleX(' + pct.toFixed(4) + ')';
    }
    if (thumb) {
      thumb.style.left = (pct * 100).toFixed(4) + '%';
      thumb.setAttribute('aria-valuenow', String(numericValue));
      if (valueText) {
        thumb.setAttribute('aria-valuetext', valueText);
      }
    }
  }

  function syncSettingsUI() {
    var rateText = state.settings.rate.toFixed(2) + 'x';
    syncSliderVisual(dom.rateSlider, state.settings.rate, rateText);
    dom.rateReadout.textContent = rateText;
    dom.ratePresets.forEach(function (btn) {
      var preset = parseFloat(btn.getAttribute('data-rate'));
      btn.classList.toggle('is-selected', Math.abs(preset - state.settings.rate) < 0.01);
    });

    var pitchText = state.settings.pitch.toFixed(2);
    syncSliderVisual(dom.pitchSlider, state.settings.pitch, pitchText);
    dom.pitchReadout.textContent = pitchText;

    var volumeText = Math.round(state.settings.volume * 100) + '%';
    syncSliderVisual(dom.volumeSlider, state.settings.volume, volumeText);
    dom.volumeReadout.textContent = volumeText;

    var pauseText = state.settings.pauseMs + 'ms';
    syncSliderVisual(dom.pauseSlider, state.settings.pauseMs, pauseText);
    dom.pauseReadout.textContent = pauseText;

    if (dom.languageFilter && dom.languageFilter.querySelector('option[value="' + state.settings.languageFilter + '"]')) {
      dom.languageFilter.value = state.settings.languageFilter;
    }
    dom.chunkSizeSelect.value = String(state.settings.maxChunkChars);
    dom.cleanMarkdownToggle.checked = Boolean(state.settings.cleanMarkdown);

    if (dom.waveRateChip) dom.waveRateChip.textContent = rateText;
    if (dom.wavePitchChip) dom.wavePitchChip.textContent = pitchText;
    if (dom.waveVolumeChip) dom.waveVolumeChip.textContent = volumeText;
    if (dom.taglineWavePanel) {
      dom.taglineWavePanel.style.setProperty('--wave-rate', String(state.settings.rate));
    }
  }

  function populateVoices() {
    if (!state.speechSupported) {
      dom.voiceSkeleton.hidden = true;
      dom.voiceSelectWrap.hidden = false;
      dom.voiceSelect.innerHTML = '<option value="">Speech synthesis unavailable</option>';
      dom.voiceSelect.disabled = true;
      dom.btnTestVoice.disabled = true;
      return;
    }

    var voices = window.speechSynthesis.getVoices() || [];
    if (!voices.length) {
      return;
    }

    state.voices = voices.slice().sort(function (a, b) {
      if (a.default && !b.default) return -1;
      if (!a.default && b.default) return 1;
      return a.name.localeCompare(b.name);
    });

    var langSet = Object.create(null);
    state.voices.forEach(function (voice) {
      var baseLang = String(voice.lang || 'unknown').split(/[-_]/)[0].toLowerCase();
      if (!langSet[baseLang]) {
        langSet[baseLang] = formatLanguageLabel(baseLang);
      }
    });

    var prevLang = state.settings.languageFilter || 'all';
    dom.languageFilter.innerHTML = '<option value="all">All available languages</option>';
    Object.keys(langSet)
      .sort(function (a, b) {
        return langSet[a].localeCompare(langSet[b]);
      })
      .forEach(function (code) {
        var opt = document.createElement('option');
        opt.value = code;
        opt.textContent = langSet[code];
        dom.languageFilter.appendChild(opt);
      });

    if (prevLang !== 'all' && !langSet[prevLang]) {
      state.settings.languageFilter = 'all';
    }
    dom.languageFilter.value = state.settings.languageFilter;

    renderFilteredVoices();

    dom.voiceSkeleton.hidden = true;
    dom.voiceSelectWrap.hidden = false;
  }

  function renderFilteredVoices() {
    var lang = state.settings.languageFilter || 'all';
    state.filteredVoices = state.voices.filter(function (v) {
      if (lang === 'all') return true;
      var base = String(v.lang || '').split(/[-_]/)[0].toLowerCase();
      return base === lang;
    });

    dom.voiceSelect.innerHTML = '';
    dom.voiceCountReadout.textContent =
      state.filteredVoices.length + (state.filteredVoices.length === 1 ? ' voice' : ' voices');

    if (!state.filteredVoices.length) {
      var emptyOpt = document.createElement('option');
      emptyOpt.value = '';
      emptyOpt.textContent = 'No voices match this filter';
      dom.voiceSelect.appendChild(emptyOpt);
      return;
    }

    var matched = false;
    state.filteredVoices.forEach(function (voice) {
      var opt = document.createElement('option');
      opt.value = voice.voiceURI;
      var cleanName = cleanHyphensFromLabel(voice.name);
      var cleanLang = cleanHyphensFromLabel(voice.lang);
      opt.textContent = cleanName + ' (' + cleanLang + ')';
      if (state.settings.voiceURI && voice.voiceURI === state.settings.voiceURI) {
        opt.selected = true;
        matched = true;
      }
      dom.voiceSelect.appendChild(opt);
    });

    if (!matched) {
      var defaultVoice = window.TTSEngine.pickPreferredVoice(state.filteredVoices);
      if (defaultVoice) {
        state.settings.voiceURI = defaultVoice.voiceURI;
        dom.voiceSelect.value = defaultVoice.voiceURI;
        saveSettings();
      }
    }
  }

  function getSelectedVoice() {
    if (!state.voices.length) return null;
    var targetURI = state.settings.voiceURI;
    return state.voices.find(function (v) { return v.voiceURI === targetURI; }) ||
      window.TTSEngine.pickPreferredVoice(state.voices);
  }

  function clearScheduledTimers() {
    if (state.nextTimerId !== null) {
      window.clearTimeout(state.nextTimerId);
      state.nextTimerId = null;
    }
  }

  function stopPlayback(resetIndex) {
    state.sessionToken += 1;
    clearScheduledTimers();
    if (state.speechSupported) {
      window.speechSynthesis.cancel();
    }
    state.playback = 'idle';
    if (resetIndex) {
      state.currentChunkIndex = 0;
    }
    updateReaderDisplay();
  }

  function speakChunk(index, token) {
    if (token !== state.sessionToken) return;
    if (index >= state.chunks.length) {
      state.playback = 'idle';
      state.currentChunkIndex = 0;
      updateReaderDisplay();
      return;
    }

    state.currentChunkIndex = index;
    state.playback = 'playing';
    updateReaderDisplay();

    var chunk = state.chunks[index];
    var utterance = new SpeechSynthesisUtterance(chunk.text);
    var selectedVoice = getSelectedVoice();
    if (selectedVoice) {
      utterance.voice = selectedVoice;
      utterance.lang = selectedVoice.lang;
    }
    utterance.rate = state.settings.rate;
    utterance.pitch = state.settings.pitch;
    utterance.volume = state.settings.volume;

    utterance.onend = function () {
      if (token !== state.sessionToken || state.playback !== 'playing') {
        return;
      }
      var nextIndex = index + 1;
      if (nextIndex >= state.chunks.length) {
        state.playback = 'idle';
        state.currentChunkIndex = 0;
        updateReaderDisplay();
        return;
      }
      var delay = state.settings.pauseMs + (chunk.paragraphBreakAfter ? 120 : 0);
      if (delay > 0) {
        state.nextTimerId = window.setTimeout(function () {
          speakChunk(nextIndex, token);
        }, delay);
      } else {
        speakChunk(nextIndex, token);
      }
    };

    utterance.onerror = function (event) {
      if (token !== state.sessionToken) {
        return;
      }
      var reason = event && event.error ? String(event.error) : '';
      if (reason === 'canceled' || reason === 'interrupted') {
        return;
      }
      state.playback = 'idle';
      updateReaderDisplay();
      showStatus('Speech playback encountered a browser error. Press Play audio to continue from this segment.', true);
    };

    window.speechSynthesis.speak(utterance);
  }

  function startOrResumePlayback() {
    if (!state.speechSupported) {
      showStatus('Speech playback is not supported in this browser. Open this file in Safari, Chrome, or Edge.', true);
      return;
    }

    showStatus('', false);
    refreshStatsAndChunks();

    if (!state.chunks.length) {
      showStatus('Paste or type some text above before pressing Play audio.', true);
      dom.textarea.focus();
      return;
    }

    if (state.playback === 'paused') {
      if (window.speechSynthesis.paused) {
        state.playback = 'playing';
        window.speechSynthesis.resume();
        updateControlStates();
        return;
      }
      // Fallback if browser cleared the paused queue: re-speak from current chunk cleanly.
      state.sessionToken += 1;
      clearScheduledTimers();
      window.speechSynthesis.cancel();
      speakChunk(state.currentChunkIndex, state.sessionToken);
      return;
    }

    state.sessionToken += 1;
    clearScheduledTimers();
    window.speechSynthesis.cancel();
    speakChunk(state.currentChunkIndex, state.sessionToken);
  }

  function pausePlayback() {
    if (state.playback !== 'playing' || !state.speechSupported) return;
    clearScheduledTimers();
    state.playback = 'paused';
    window.speechSynthesis.pause();
    updateControlStates();
  }

  function jumpToChunk(targetIndex) {
    if (!state.chunks.length) return;
    var clamped = clamp(targetIndex, 0, state.chunks.length - 1);
    var shouldKeepPlaying = state.playback === 'playing';
    state.sessionToken += 1;
    clearScheduledTimers();
    if (state.speechSupported) {
      window.speechSynthesis.cancel();
    }
    state.currentChunkIndex = clamped;
    if (shouldKeepPlaying) {
      speakChunk(clamped, state.sessionToken);
    } else {
      state.playback = 'idle';
      updateReaderDisplay();
    }
  }

  function scheduleLiveReapply() {
    if (state.playback !== 'playing') return;
    window.clearTimeout(state.reapplyTimerId);
    state.reapplyTimerId = window.setTimeout(function () {
      if (state.playback === 'playing') {
        state.sessionToken += 1;
        clearScheduledTimers();
        window.speechSynthesis.cancel();
        speakChunk(state.currentChunkIndex, state.sessionToken);
      }
    }, 180);
  }

  function previewVoice() {
    if (!state.speechSupported) {
      showStatus('Speech playback is not supported in this browser.', true);
      return;
    }
    showStatus('', false);
    if (state.playback !== 'idle') {
      stopPlayback(false);
    } else {
      window.speechSynthesis.cancel();
    }
    var utterance = new SpeechSynthesisUtterance(
      'Voxline voice preview, powered by MC BEN. Speed, pitch, and volume controls are active.'
    );
    var voice = getSelectedVoice();
    if (voice) {
      utterance.voice = voice;
      utterance.lang = voice.lang;
    }
    utterance.rate = state.settings.rate;
    utterance.pitch = state.settings.pitch;
    utterance.volume = state.settings.volume;
    window.speechSynthesis.speak(utterance);
  }

  function bindEvents() {
    dom.textarea.addEventListener('input', function () {
      showStatus('', false);
      if (state.playback !== 'idle') {
        stopPlayback(true);
      }
      saveDraft(dom.textarea.value);
      window.clearTimeout(state.statsTimerId);
      state.statsTimerId = window.setTimeout(refreshStatsAndChunks, 60);
    });

    dom.btnPaste.addEventListener('click', function () {
      if (!navigator.clipboard || typeof navigator.clipboard.readText !== 'function') {
        showStatus('Clipboard permission is unavailable here. Click inside the box and paste directly.', true);
        dom.textarea.focus();
        return;
      }
      navigator.clipboard.readText()
        .then(function (clipText) {
          if (!clipText || !clipText.trim()) {
            showStatus('Your clipboard appears empty. Copy some text first, then try again.', true);
            return;
          }
          if (state.playback !== 'idle') {
            stopPlayback(true);
          }
          dom.textarea.value = clipText;
          saveDraft(clipText);
          refreshStatsAndChunks();
          showStatus('Text pasted from clipboard.', false);
        })
        .catch(function () {
          showStatus('Browser blocked clipboard access. Click inside the box and paste with your keyboard.', true);
          dom.textarea.focus();
        });
    });

    dom.fileUpload.addEventListener('change', function (event) {
      var file = event.target.files && event.target.files[0];
      if (!file) return;
      var reader = new FileReader();
      reader.onload = function (loadEvent) {
        var content = typeof loadEvent.target.result === 'string' ? loadEvent.target.result : '';
        if (state.playback !== 'idle') {
          stopPlayback(true);
        }
        dom.textarea.value = content;
        saveDraft(content);
        refreshStatsAndChunks();
        showStatus('Loaded ' + file.name + ' into the workspace.', false);
      };
      reader.onerror = function () {
        showStatus('Could not read that file. Choose a plain text or Markdown file.', true);
      };
      reader.readAsText(file);
      event.target.value = '';
    });

    dom.btnSample.addEventListener('click', function () {
      if (state.playback !== 'idle') {
        stopPlayback(true);
      }
      dom.textarea.value = SAMPLE_TEXT;
      saveDraft(SAMPLE_TEXT);
      refreshStatsAndChunks();
      showStatus('Sample text loaded.', false);
    });

    dom.btnClear.addEventListener('click', function () {
      stopPlayback(true);
      dom.textarea.value = '';
      saveDraft('');
      refreshStatsAndChunks();
      showStatus('', false);
      dom.textarea.focus();
    });

    dom.btnPlay.addEventListener('click', startOrResumePlayback);
    dom.btnPause.addEventListener('click', pausePlayback);
    dom.btnStop.addEventListener('click', function () {
      stopPlayback(true);
    });
    dom.btnPrev.addEventListener('click', function () {
      jumpToChunk(state.currentChunkIndex - 1);
    });
    dom.btnNext.addEventListener('click', function () {
      jumpToChunk(state.currentChunkIndex + 1);
    });
    dom.subtitlePrevCard.addEventListener('click', function () {
      if (state.currentChunkIndex > 0) {
        jumpToChunk(state.currentChunkIndex - 1);
      }
    });
    dom.subtitleNextCard.addEventListener('click', function () {
      if (state.currentChunkIndex < state.chunks.length - 1) {
        jumpToChunk(state.currentChunkIndex + 1);
      }
    });
    if (dom.subtitleCarousel) {
      dom.subtitleCarousel.addEventListener('animationend', function () {
        dom.subtitleCarousel.classList.remove('is-animating-forward', 'is-animating-backward');
      });
    }

    dom.progressTrack.addEventListener('click', function (event) {
      if (!state.chunks.length) return;
      var rect = dom.progressTrack.getBoundingClientRect();
      var ratio = clamp((event.clientX - rect.left) / rect.width, 0, 1);
      var target = Math.min(state.chunks.length - 1, Math.floor(ratio * state.chunks.length));
      jumpToChunk(target);
    });

    dom.languageFilter.addEventListener('change', function () {
      state.settings.languageFilter = dom.languageFilter.value;
      if (state.settings.languageFilter === 'all' && !state.settings.hasCustomVoice) {
        state.settings.voiceURI = '';
      }
      renderFilteredVoices();
      saveSettings();
      scheduleLiveReapply();
    });

    dom.voiceSelect.addEventListener('change', function () {
      state.settings.voiceURI = dom.voiceSelect.value;
      state.settings.hasCustomVoice = true;
      saveSettings();
      scheduleLiveReapply();
    });

    dom.rateSlider.addEventListener('input', function () {
      state.settings.rate = parseFloat(dom.rateSlider.value);
      syncSettingsUI();
      refreshStatsAndChunks();
      saveSettings();
      scheduleLiveReapply();
    });

    dom.ratePresets.forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.settings.rate = parseFloat(btn.getAttribute('data-rate'));
        syncSettingsUI();
        refreshStatsAndChunks();
        saveSettings();
        scheduleLiveReapply();
      });
    });

    dom.pitchSlider.addEventListener('input', function () {
      state.settings.pitch = parseFloat(dom.pitchSlider.value);
      syncSettingsUI();
      saveSettings();
      scheduleLiveReapply();
    });

    dom.volumeSlider.addEventListener('input', function () {
      state.settings.volume = parseFloat(dom.volumeSlider.value);
      syncSettingsUI();
      saveSettings();
      scheduleLiveReapply();
    });

    dom.pauseSlider.addEventListener('input', function () {
      state.settings.pauseMs = parseInt(dom.pauseSlider.value, 10);
      syncSettingsUI();
      saveSettings();
    });

    dom.chunkSizeSelect.addEventListener('change', function () {
      var wasPlaying = state.playback === 'playing';
      state.settings.maxChunkChars = parseInt(dom.chunkSizeSelect.value, 10);
      saveSettings();
      if (wasPlaying) {
        stopPlayback(true);
      }
      refreshStatsAndChunks();
    });

    dom.cleanMarkdownToggle.addEventListener('change', function () {
      var wasPlaying = state.playback === 'playing';
      state.settings.cleanMarkdown = dom.cleanMarkdownToggle.checked;
      saveSettings();
      if (wasPlaying) {
        stopPlayback(true);
      }
      refreshStatsAndChunks();
    });

    dom.btnResetSettings.addEventListener('click', function () {
      state.settings = Object.assign({}, DEFAULT_SETTINGS);
      syncSettingsUI();
      renderFilteredVoices();
      refreshStatsAndChunks();
      saveSettings();
      scheduleLiveReapply();
      showStatus('Voice settings restored to defaults.', false);
    });

    dom.btnTestVoice.addEventListener('click', previewVoice);

    // Keyboard shortcuts when editor or inputs are not focused
    document.addEventListener('keydown', function (event) {
      var active = document.activeElement;
      var tag = active ? active.tagName : '';
      if (tag === 'TEXTAREA' || tag === 'INPUT' || tag === 'SELECT' || (active && active.getAttribute('role') === 'slider')) {
        return;
      }
      if (event.code === 'Space') {
        event.preventDefault();
        if (state.playback === 'playing') {
          pausePlayback();
        } else {
          startOrResumePlayback();
        }
      } else if (event.code === 'Escape') {
        if (dom.mobileMenu.classList.contains('is-open')) {
          toggleMobileMenu(false);
        } else if (state.playback !== 'idle') {
          stopPlayback(true);
        }
      } else if (event.code === 'ArrowLeft' && state.chunks.length) {
        jumpToChunk(state.currentChunkIndex - 1);
      } else if (event.code === 'ArrowRight' && state.chunks.length) {
        jumpToChunk(state.currentChunkIndex + 1);
      }
    });

    // Mobile Navigation
    function toggleMobileMenu(forceOpen) {
      var isOpen = typeof forceOpen === 'boolean'
        ? forceOpen
        : dom.menuToggle.getAttribute('aria-expanded') !== 'true';
      dom.menuToggle.setAttribute('aria-expanded', String(isOpen));
      dom.menuToggle.setAttribute('aria-label', isOpen ? 'Close navigation menu' : 'Open navigation menu');
      dom.mobileMenu.classList.toggle('is-open', isOpen);
      dom.mobileMenu.setAttribute('aria-hidden', String(!isOpen));
      document.body.style.overflow = isOpen ? 'hidden' : '';
    }

    dom.menuToggle.addEventListener('click', function () {
      toggleMobileMenu();
    });

    dom.mobileMenu.querySelectorAll('a').forEach(function (link) {
      link.addEventListener('click', function () {
        toggleMobileMenu(false);
      });
    });

    // FAQ Accordion
    document.querySelectorAll('.faq-trigger').forEach(function (trigger) {
      trigger.addEventListener('click', function () {
        var expanded = trigger.getAttribute('aria-expanded') === 'true';
        var panel = trigger.nextElementSibling;
        trigger.setAttribute('aria-expanded', String(!expanded));
        if (panel) {
          panel.hidden = expanded;
        }
      });
    });

    // Modals (Privacy / Terms)
    document.querySelectorAll('[data-dialog-open]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var dialogId = btn.getAttribute('data-dialog-open');
        var dialog = document.getElementById(dialogId);
        if (dialog && typeof dialog.showModal === 'function') {
          dialog.showModal();
        }
      });
    });

    document.querySelectorAll('dialog').forEach(function (dialog) {
      dialog.addEventListener('click', function (event) {
        if (event.target === dialog) {
          dialog.close();
        }
      });
      var closeBtn = dialog.querySelector('[data-dialog-close]');
      if (closeBtn) {
        closeBtn.addEventListener('click', function () {
          dialog.close();
        });
      }
    });

    window.addEventListener('beforeunload', function () {
      if (state.speechSupported) {
        window.speechSynthesis.cancel();
      }
    });

    document.addEventListener('contextmenu', function (event) {
      event.preventDefault();
    }, true);
  }

  function initThumbOnlySliders() {
    var controls = document.querySelectorAll('[data-slider-for]');
    controls.forEach(function (control) {
      var inputId = control.getAttribute('data-slider-for');
      var input = document.getElementById(inputId);
      var rail = control.querySelector('.slider-thumb-rail');
      var thumb = control.querySelector('[data-slider-thumb]');
      if (!input || !rail || !thumb) return;

      var activeDrag = null;

      function emitValue(nextVal) {
        if (String(nextVal) !== input.value && nextVal !== parseFloat(input.value)) {
          input.value = String(nextVal);
          input.dispatchEvent(new Event('input', { bubbles: true }));
        }
      }

      thumb.addEventListener('pointerdown', function (event) {
        if (event.pointerType === 'mouse' && event.button !== 0) return;
        event.preventDefault();
        event.stopPropagation();

        var min = parseFloat(input.min);
        var max = parseFloat(input.max);
        var step = parseFloat(input.step) || 1;
        var currentVal = parseFloat(input.value);
        var railWidth = Math.max(1, rail.getBoundingClientRect().width);

        activeDrag = {
          pointerId: event.pointerId,
          startX: event.clientX,
          startVal: isNaN(currentVal) ? min : currentVal,
          min: min,
          max: max,
          step: step,
          railWidth: railWidth,
          activated: false
        };

        thumb.focus({ preventScroll: true });
        if (typeof thumb.setPointerCapture === 'function') {
          try {
            thumb.setPointerCapture(event.pointerId);
          } catch (e) {
            // Ignore pointer capture errors.
          }
        }
      });

      thumb.addEventListener('pointermove', function (event) {
        if (!activeDrag || event.pointerId !== activeDrag.pointerId) return;
        var dx = event.clientX - activeDrag.startX;
        if (!activeDrag.activated) {
          if (Math.abs(dx) < 3) return;
          activeDrag.activated = true;
          thumb.classList.add('is-dragging');
          control.classList.add('is-dragging');
        }

        var span = activeDrag.max - activeDrag.min;
        var rawNext = activeDrag.startVal + (dx / activeDrag.railWidth) * span;
        var snapped = window.TTSEngine.snapRangeValue(
          rawNext,
          activeDrag.min,
          activeDrag.max,
          activeDrag.step
        );
        emitValue(snapped);
      });

      function endDrag(event) {
        if (!activeDrag) return;
        if (event && typeof event.pointerId === 'number' && event.pointerId !== activeDrag.pointerId) {
          return;
        }
        var pointerId = activeDrag.pointerId;
        activeDrag = null;
        thumb.classList.remove('is-dragging');
        control.classList.remove('is-dragging');
        if (typeof thumb.releasePointerCapture === 'function') {
          try {
            if (thumb.hasPointerCapture && thumb.hasPointerCapture(pointerId)) {
              thumb.releasePointerCapture(pointerId);
            }
          } catch (e) {
            // Ignore pointer release errors.
          }
        }
      }

      thumb.addEventListener('pointerup', endDrag);
      thumb.addEventListener('pointercancel', endDrag);
      thumb.addEventListener('lostpointercapture', endDrag);

      thumb.addEventListener('keydown', function (event) {
        var min = parseFloat(input.min);
        var max = parseFloat(input.max);
        var step = parseFloat(input.step) || 1;
        var currentVal = parseFloat(input.value);
        if (isNaN(currentVal)) currentVal = min;

        var nextVal = null;
        if (event.key === 'ArrowRight' || event.key === 'ArrowUp') {
          nextVal = currentVal + step;
        } else if (event.key === 'ArrowLeft' || event.key === 'ArrowDown') {
          nextVal = currentVal - step;
        } else if (event.key === 'PageUp') {
          nextVal = currentVal + step * 5;
        } else if (event.key === 'PageDown') {
          nextVal = currentVal - step * 5;
        } else if (event.key === 'Home') {
          nextVal = min;
        } else if (event.key === 'End') {
          nextVal = max;
        } else {
          return;
        }

        event.preventDefault();
        emitValue(window.TTSEngine.snapRangeValue(nextVal, min, max, step));
      });
    });
  }

  function initScrollReveals() {
    var sections = document.querySelectorAll('.scroll-reveal');
    var navLinks = document.querySelectorAll('.nav-link[data-nav-target]');
    var reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (reducedMotion || !('IntersectionObserver' in window)) {
      sections.forEach(function (s) {
        s.classList.add('is-visible');
      });
    } else {
      var revealObserver = new IntersectionObserver(
        function (entries, observer) {
          entries.forEach(function (entry) {
            if (entry.isIntersecting) {
              entry.target.classList.add('is-visible');
              observer.unobserve(entry.target);
            }
          });
        },
        { threshold: 0.14 }
      );
      sections.forEach(function (s) {
        revealObserver.observe(s);
      });
    }

    if ('IntersectionObserver' in window) {
      var navObserver = new IntersectionObserver(
        function (entries) {
          entries.forEach(function (entry) {
            if (entry.isIntersecting) {
              var id = entry.target.getAttribute('id');
              navLinks.forEach(function (link) {
                link.classList.toggle('is-active', link.getAttribute('data-nav-target') === id);
              });
            }
          });
        },
        { rootMargin: '-40% 0px -45% 0px' }
      );
      ['studio', 'how-it-works', 'user-guide', 'faq'].forEach(function (id) {
        var el = document.getElementById(id);
        if (el) navObserver.observe(el);
      });
    }
  }

  // B11 Tagline word by word reveal
  function initWordReveal() {
    var target = document.querySelector('[data-reveal-words]');
    if (!target) return;

    var nodes = Array.prototype.slice.call(target.childNodes);
    var wordSpans = [];
    target.innerHTML = '';

    nodes.forEach(function (node) {
      if (node.nodeType === Node.TEXT_NODE) {
        var parts = node.textContent.split(/(\s+)/);
        parts.forEach(function (part) {
          if (!part) return;
          if (/^\s+$/.test(part)) {
            target.appendChild(document.createTextNode(part));
          } else {
            var span = document.createElement('span');
            span.className = 'reveal-word';
            span.textContent = part;
            target.appendChild(span);
            wordSpans.push(span);
          }
        });
      } else {
        target.appendChild(node.cloneNode(true));
      }
    });

    var reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reducedMotion || !wordSpans.length) {
      wordSpans.forEach(function (span) {
        span.classList.add('is-lit');
      });
      return;
    }

    var rafScheduled = false;
    function updateWordSweep() {
      rafScheduled = false;
      var viewportHeight = window.innerHeight || 800;
      var triggerBottom = viewportHeight * 0.82;
      var rect = target.getBoundingClientRect();

      if (rect.top > viewportHeight) {
        return;
      }

      var totalTravel = Math.max(180, rect.height + viewportHeight * 0.32);
      var progressed = clamp((triggerBottom - rect.top) / totalTravel, 0, 1);
      var litCount = Math.round(progressed * wordSpans.length);

      for (var i = 0; i < wordSpans.length; i++) {
        wordSpans[i].classList.toggle('is-lit', i < litCount);
      }
    }

    function requestUpdate() {
      if (!rafScheduled) {
        rafScheduled = true;
        window.requestAnimationFrame(updateWordSweep);
      }
    }

    window.addEventListener('scroll', requestUpdate, { passive: true });
    window.addEventListener('resize', requestUpdate, { passive: true });
    requestUpdate();
  }

  function initIntroAnimation() {
    var curtain = document.getElementById('intro-curtain');
    var root = document.documentElement;
    if (!curtain || !root.classList.contains('has-intro-anim')) {
      root.classList.add('intro-done');
      return;
    }

    var dismissed = false;
    function dismissIntro() {
      if (dismissed) return;
      dismissed = true;
      curtain.classList.add('is-leaving');
      window.setTimeout(function () {
        root.classList.add('intro-done');
      }, 100);
      window.setTimeout(function () {
        curtain.classList.add('is-gone');
      }, 600);
    }

    curtain.addEventListener('click', dismissIntro);
    window.setTimeout(dismissIntro, 2400);
  }

  function initTaglineWave() {
    if (!dom.taglineWaveBars) return;
    var barCount = 28;
    var fragment = document.createDocumentFragment();
    for (var i = 0; i < barCount; i++) {
      var bar = document.createElement('span');
      bar.className = 'voice-wave-bar';
      // Symmetrical acoustic envelope peaking near the center
      var centerDist = Math.abs(i - (barCount - 1) / 2) / ((barCount - 1) / 2);
      var envelope = 1 - centerDist * 0.52;
      var harmonic = 0.72 + 0.28 * Math.sin(i * 1.15);
      var minScale = (0.12 + 0.08 * envelope).toFixed(2);
      var midScale = Math.min(0.84, 0.26 + 0.54 * envelope * harmonic).toFixed(2);
      var peakScale = Math.min(1.0, 0.42 + 0.58 * envelope * harmonic).toFixed(2);
      var delayMs = -Math.round((i * 135) % 1650);
      var cycleMs = 1380 + (i % 5) * 140;

      bar.style.setProperty('--bar-min', minScale);
      bar.style.setProperty('--bar-mid', midScale);
      bar.style.setProperty('--bar-peak', peakScale);
      bar.style.setProperty('--bar-delay', delayMs + 'ms');
      bar.style.setProperty('--wave-cycle', cycleMs + 'ms');
      fragment.appendChild(bar);
    }
    dom.taglineWaveBars.appendChild(fragment);
  }

  function init() {
    initIntroAnimation();
    initTaglineWave();
    if (!state.speechSupported) {
      showStatus('Speech playback is not supported in this browser. Open this file in Safari, Chrome, or Edge.', true);
    }

    var savedDraft = loadDraft();
    if (savedDraft) {
      dom.textarea.value = savedDraft;
    }

    syncSettingsUI();
    refreshStatsAndChunks();
    initThumbOnlySliders();
    bindEvents();
    initScrollReveals();
    initWordReveal();

    if (state.speechSupported) {
      populateVoices();
      if (typeof window.speechSynthesis.addEventListener === 'function') {
        window.speechSynthesis.addEventListener('voiceschanged', populateVoices);
      } else {
        window.speechSynthesis.onvoiceschanged = populateVoices;
      }
      // Clear skeleton gracefully if voices are absent after 1.5s
      window.setTimeout(function () {
        if (!state.voices.length) {
          dom.voiceSkeleton.hidden = true;
          dom.voiceSelectWrap.hidden = false;
          dom.voiceSelect.innerHTML = '<option value="">Default system voice</option>';
          dom.voiceCountReadout.textContent = 'System default';
        }
      }, 1500);
    } else {
      populateVoices();
    }
  }

  init();
})();
