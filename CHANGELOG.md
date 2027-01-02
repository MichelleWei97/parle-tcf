# Changelog

## v1.6.0
- Automatically read the visibly revealed correct option after selecting an answer on BonTCF reading and listening flashcards in Auto mode.
- Support mouse, touch and A/B/C/D keyboard selection; prevent duplicate playback on redraws or already answered cards. Keep the original dedupe reader, voice and repeat settings.

## v1.5.1
- Extend one-click question copying to BonTCF reading and listening flashcards.
- Read the flashcard answer only after it is visibly revealed; preserve displayed option order and omit collapsed/hidden passages.

## v1.5.0
- Added one-click copying of the displayed BonTCF question, French passage, four shuffled options, and visibly marked correct answer.
- The draggable toolbar remains available without selecting text on reading and listening dedupe pages; no API calls or new permissions.

## v1.4.1
- Replay a correct answer when it is hidden and shown again on the same BonTCF question.
- Keep duplicate playback suppressed for normal page redraws and preserve replay on question revisits.

## v1.4.0
- Added Google Docs reading for actual DOM selections and an explicit copy-and-read shortcut for canvas selections.
- Added optional, revocable clipboard permission restricted to the Google Docs command; no background clipboard monitoring or document changes.

## v1.3.3
- Unified the extension and popup name as Parle TCF and removed middle-dot punctuation from interface labels and documentation.

## v1.3.2
- Added a drag handle to the selection toolbar, so it can be moved away from website highlight controls.
- Keeps the moved position for subsequent selections on the page; double-click the handle to restore the default placement.

## v1.3.1
- Fixed automatic reading when revisiting previously played questions, including after visiting an unanswered question.
- Kept duplicate playback suppressed while staying on the same question.

## v1.3.0
- Added all 30 French (France) Chirp 3 HD voices, grouped by female/male, alongside the original Neural2 options.
- Preserved playback speed, repeat, auto/manual reading, audio caching, and the shared monthly safety limit.

## v1.2.0
- Redesigned the popup in a pastel cloud-and-puppy theme inspired by Cinnamoroll, including a CSS mascot, rounded controls, and a matching selection toolbar.
- Preserved both reading modes, settings, cloud authentication, and playback behavior.

## v1.1.0
- Added opt-in automatic reading of revealed correct answers on BonTCF's reading deduplicated question page.
- Added manual/automatic mode selector; retained the original manual reading.
- Added automated tests, CI, versioned GitHub Releases, and macOS install/update scripts.

## v1.0.0
- Manual selection, context-menu and keyboard-shortcut French speech.
- Native Chrome TTS and optional Google Cloud Neural2 speech.
- Local SQLite audio cache and conservative monthly synthesis limit.
