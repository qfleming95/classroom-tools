<script lang="ts">
  import { exitDoorPath } from '../../../packages/navigation-icons/index'
  import { onMount, tick } from 'svelte'
  import { qrShare } from '@classroom-tools/qr-share'
  import { cardSets, cardImage, createHeartWordsSet, createNonsenseSet, createPrimarySpellingSet, sessionStorageKey, setFromHash, spellingInventories } from './sets'
  import type { CardSet, CardSetId, Flashcard } from './sets'
  import { chooseAnotherCard, createOrderedSession, createSession, nextCard, previousCard, restoreSession } from './deck'
  import type { DeckSession } from './deck'
  import { createTransitionQueue } from './transitions'
  import type { CardTransition } from './transitions'
  import CardArtwork from './CardArtwork.svelte'
  import { eyeWordsCrop, heartWordsCrop } from './artwork'
  import { nonsenseGroups, nonsenseCards, normalizeNonsenseSelection } from './nonsense-words'
  import type { NonsenseGroupId } from './nonsense-words'
  import { allPrimarySpellingGroupIds, createShuffledPrimarySpellingSession, normalizePrimarySpellingSelection, primarySpellingCardsForGroups, primarySpellingGroups } from './primary-spelling-inventory'
  import type { PrimarySpellingGroupId } from './primary-spelling-inventory'

  type CardAction = 'flip' | 'next' | 'another' | 'back'

  const themeKey = 'literacy-flashcards.dark-mode'
  const nonsenseSelectionKey = 'literacy-flashcards.nonsense-words.selection.v1'
  const primarySpellingSelectionKey = 'literacy-flashcards.primary-spelling-inventory.selection.v1'
  const shufflePrimaryGroupsKey = 'literacy-flashcards.primary-spelling-inventory.shuffle-groups'
  const lesson62SettingKey = 'literacy-flashcards.heart-words.include-lesson-62'
  let includeLesson62 = $state(false)
  let shufflePrimaryGroups = $state(false)
  let activeSetId = $state<CardSetId>('eyewords')
  let nonsenseIds = $state<NonsenseGroupId[]>(['A'])
  let draftNonsenseIds = $state<NonsenseGroupId[]>(['A'])
  let primarySpellingIds = $state<PrimarySpellingGroupId[]>([...allPrimarySpellingGroupIds])
  let draftPrimarySpellingIds = $state<PrimarySpellingGroupId[]>([])
  let primarySpellingGroupsOpen = $state(false)
  let sessions = $state<Record<string, DeckSession>>({})
  let screen = $state<'sets' | 'deck'>('sets')
  let darkMode = $state(true)
  let flipped = $state(false)
  let busy = $state(false)
  let fullscreen = $state(false)
  let queuedId = $state<number | null>(null)
  let queuedFlipped = $state(false)
  let returning = $state(false)
  let storageUnavailable = $state(false)
  let imageFailed = $state(false)
  let notice = $state('')
  let restartConfirm = $state(false)
  let cardElement = $state<HTMLElement>(null!)
  let helpDialog = $state<HTMLDialogElement>(null!)
  let helpButton = $state<HTMLButtonElement>(null!)
  let nonsenseDialog = $state<HTMLDialogElement>(null!)
  let nonsenseButton = $state<HTMLButtonElement>(null!)
  let inventoryDialog = $state<HTMLDialogElement>(null!)
  let inventoryButton = $state<HTMLButtonElement>(null!)
  const heartWordsSet = $derived(createHeartWordsSet(includeLesson62))
  const nonsenseSet = $derived(createNonsenseSet(nonsenseIds))
  const primarySpellingSet = $derived(createPrimarySpellingSet(primarySpellingIds))
  const displaySets = $derived(cardSets.map(set => {
    if (set.id === 'heart-words') return heartWordsSet
    if (set.id === 'nonsense-words') return nonsenseSet
    if (set.id === 'primary-spelling-inventory') return primarySpellingSet
    return set
  }))
  const landingSets = $derived(displaySets.filter(set => set.frontKind !== 'picture'))
  const draftWordCount = $derived(nonsenseCards(draftNonsenseIds).length)
  const draftSpellingCount = $derived(primarySpellingCardsForGroups(draftPrimarySpellingIds).length)
  const activeSet = $derived(displaySets.find(set => set.id === activeSetId)!)
  const isInventory = $derived(activeSet.frontKind === 'picture')
  const activeSessionKey = $derived(deckSessionKey(activeSetId))
  const session = $derived(sessions[activeSessionKey])
  const cardCount = $derived(activeSet.cards.length)
  const currentId = $derived(session?.order[session.position])
  const currentCard = $derived(currentId ? activeSet.cards[currentId - 1] : undefined)
  const complete = $derived(session?.position === cardCount)
  const hubUrl = import.meta.env.DEV
    ? `${window.location.protocol}//${window.location.hostname}:5173/`
    : new URL('../', new URL(import.meta.env.BASE_URL, window.location.origin)).pathname

  const wordGames = [
    { id: 'classroom-wordle', name: 'Classroom Wordle', preview: 'ClassroomWordle-screenshot.png', color: '#f2dba5', description: 'Guess the hidden word.' },
    { id: 'classroom-connections', name: 'Classroom Connections', preview: 'ClassroomConnections-screenshot.png', color: '#dedafa', description: 'Sort 16 words into four groups.' },
  ]

  function fitCards(grid: HTMLElement) {
    function update() {
      const count = grid.childElementCount - wordGames.length - 1

      const style = getComputedStyle(grid)
      const bounds = grid.getBoundingClientRect()
      const width = bounds.width - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight)
      const height = bounds.height - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom)
      const gap = parseFloat(style.columnGap)
      const rem = parseFloat(getComputedStyle(document.documentElement).fontSize)
      const maxColumns = Math.min(count, Math.max(1, Math.floor((width + gap) / (8.5 * rem + gap))))
      let columns = maxColumns
      let bestSize = 0

      for (let candidate = 1; candidate <= maxColumns; candidate++) {
        const rows = Math.ceil(wordGames.length / candidate) + Math.ceil(count / candidate)
        const cardWidth = (width - (candidate - 1) * gap) / candidate
        const cardHeight = (height - 1 - rows * gap) / rows
        if (cardHeight < 8 * rem) continue

        // Prefer the layout with the most room for previews and labels.
        const size = Math.min(cardWidth / 1.4, cardHeight)
        if (size > bestSize) {
          columns = candidate
          bestSize = size
        }
      }

      grid.style.setProperty('--columns', String(columns))
      grid.style.setProperty('--game-rows', String(Math.ceil(wordGames.length / columns)))
    }

    update()
    const resize = new ResizeObserver(update)
    resize.observe(grid)
    const cards = new MutationObserver(update)
    cards.observe(grid, { childList: true })
    return {
      destroy() {
        resize.disconnect()
        cards.disconnect()
      },
    }
  }

  const navigation = createTransitionQueue<CardAction>(performCardAction, value => {
    busy = value
    if (!value) void tick().then(() => {
      if (!busy && screen === 'deck' && !complete && cardElement?.isConnected) {
        cardElement.focus({ preventScroll: true })
      }
    })
  }, () => { notice = 'Card navigation couldn’t finish. Please try again.' })

  function freshSession(set: CardSet, ids: readonly string[] = primarySpellingIds) {
    if (set.id === 'primary-spelling-inventory' && shufflePrimaryGroups) {
      return createShuffledPrimarySpellingSession(normalizePrimarySpellingSelection(ids))
    }
    return set.frontKind === 'picture' ? createOrderedSession(set.cards.length) : createSession(set.cards.length)
  }

  function deckSessionKey(setId: CardSetId, ids?: readonly string[]) {
    const groups = ids ?? (setId === 'primary-spelling-inventory' ? primarySpellingIds : nonsenseIds)
    return sessionStorageKey(setId, groups, shufflePrimaryGroups, includeLesson62)
  }

  function saveSession(key: string, updated: DeckSession) {
    sessions[key] = updated
    try { localStorage.setItem(key, JSON.stringify(updated)) }
    catch { storageUnavailable = true }
  }

  function loadSession(set: CardSet, ids?: readonly string[]) {
    const key = deckSessionKey(set.id, ids)
    if (sessions[key]) return
    let stored: string | null = null
    try { stored = localStorage.getItem(key) }
    catch { storageUnavailable = true }
    const session = restoreSession(stored, set.cards.length)
    saveSession(key, session ?? freshSession(set, ids))
  }

  function showNonsensePicker(button: HTMLButtonElement) {
    nonsenseButton = button
    draftNonsenseIds = [...nonsenseIds]
    nonsenseDialog.showModal()
  }

  async function startNonsense() {
    const selected = normalizeNonsenseSelection(draftNonsenseIds)
    if (!selected.length) return
    loadSession(createNonsenseSet(selected), selected)
    nonsenseIds = selected
    try { localStorage.setItem(nonsenseSelectionKey, JSON.stringify(selected)) }
    catch { storageUnavailable = true }
    nonsenseDialog.close()
    await openDeck('nonsense-words')
  }

  function showInventoryPicker() {
    draftPrimarySpellingIds = [...primarySpellingIds]
    primarySpellingGroupsOpen = false
    inventoryDialog.showModal()
  }

  function startInventory(setId: CardSetId) {
    inventoryDialog.close()
    return openDeck(setId)
  }

  function startPrimarySpelling() {
    const selected = normalizePrimarySpellingSelection(draftPrimarySpellingIds)
    if (!selected.length) return
    loadSession(createPrimarySpellingSet(selected), selected)
    primarySpellingIds = selected
    try { localStorage.setItem(primarySpellingSelectionKey, JSON.stringify(selected)) }
    catch { storageUnavailable = true }
    return startInventory('primary-spelling-inventory')
  }

  function setScreenFromHash() {
    navigation.cancel()
    const set = setFromHash(window.location.hash)
    if (set) activeSetId = set.id
    screen = set ? 'deck' : 'sets'
    queuedId = null
    queuedFlipped = false
    returning = false
    flipped = false
    imageFailed = false
  }

  async function openDeck(setId: CardSetId) {
    window.location.hash = setId
    setScreenFromHash()
    await tick()
    if (!complete) cardElement?.focus({ preventScroll: true })
  }

  function returnToSets() {
    history.replaceState(null, '', `${location.pathname}${location.search}`)
    setScreenFromHash()
  }

  function toggleTheme() {
    darkMode = !darkMode
    try { localStorage.setItem(themeKey, String(darkMode)) } catch { /* The theme still works for this visit. */ }
  }

  function togglePrimaryGroupShuffle() {
    shufflePrimaryGroups = !shufflePrimaryGroups
    try { localStorage.setItem(shufflePrimaryGroupsKey, String(shufflePrimaryGroups)) }
    catch { storageUnavailable = true }
    loadSession(primarySpellingSet, primarySpellingIds)
    setScreenFromHash()
    restartConfirm = false
  }

  function toggleLesson62() {
    includeLesson62 = !includeLesson62
    try { localStorage.setItem(lesson62SettingKey, String(includeLesson62)) }
    catch { storageUnavailable = true }
    loadSession(heartWordsSet)
    setScreenFromHash()
    restartConfirm = false
  }

  function showHelp() {
    restartConfirm = false
    helpDialog.showModal()
  }

  function restart() {
    navigation.cancel()
    saveSession(activeSessionKey, freshSession(activeSet))
    flipped = false
    imageFailed = false
    restartConfirm = false
    if (helpDialog.open) helpDialog.close()
  }

  function playCardAnimation(transition: CardTransition, frames: Keyframe[], duration: number) {
    return transition.play(() => cardElement.animate(frames, {
      duration, easing: 'cubic-bezier(.2,.7,.2,1)', fill: 'forwards',
    }))
  }

  async function performCardAction(action: CardAction, transition: CardTransition) {
    if (screen !== 'deck' || transition.cancelled) return
    if (action === 'flip') {
      if (complete || !activeSet.flippable) return
      const outgoing = await playCardAnimation(transition, [{ transform: 'rotateY(0)' }, { transform: 'rotateY(88deg)', opacity: .42 }], 240)
      if (transition.cancelled) return
      flipped = !flipped
      imageFailed = false
      await tick()
      outgoing?.cancel()
      if (transition.cancelled) return
      await playCardAnimation(transition, [{ transform: 'rotateY(-88deg)', opacity: .42 }, { transform: 'rotateY(0)', opacity: 1 }], 290)
      return
    }

    if ((action === 'back' && session.position === 0) ||
      (action !== 'back' && complete) ||
      (action === 'another' && (isInventory || session.position >= cardCount - 1))) return
    const key = activeSessionKey
    const updated = action === 'back' ? previousCard(session)
      : action === 'another' ? chooseAnotherCard(session) : nextCard(session)
    try {
      if (action === 'back') {
        // Keep the current card underneath while the previous card returns from the left.
        queuedId = currentId ?? null
        queuedFlipped = flipped
        returning = true
        saveSession(key, updated)
        flipped = false
        imageFailed = false
        await tick()
        if (transition.cancelled) return
        await playCardAnimation(transition, [
          { transform: 'translateX(-118vw) rotate(-8deg)', opacity: 0 },
          { transform: 'translateX(0) rotate(0)', opacity: 1 },
        ], 520)
      } else {
        queuedId = updated.order[updated.position] ?? null
        queuedFlipped = false
        await tick()
        if (transition.cancelled) return
        await playCardAnimation(transition, [
          { transform: 'translateX(0) rotate(0)', opacity: 1 },
          { transform: 'translateX(-118vw) rotate(-8deg)', opacity: 0 },
        ], 520)
        if (transition.cancelled) return
        saveSession(key, updated)
        flipped = false
        imageFailed = false
        await tick()
      }
    } finally {
      queuedId = null
      queuedFlipped = false
      returning = false
    }
  }

  function flipCard() { navigation.enqueue('flip') }
  function advance(kind: 'another' | 'next') { navigation.enqueue(kind) }
  function goBack() { navigation.enqueue('back') }

  function frontLabel(card: Flashcard) {
    return card.textFront ? 'Word side' : activeSet.frontLabel
  }

  function flipLabel(card: Flashcard) {
    const content = flipped ? card.sentence ?? `${card.word}.`
      : isInventory ? card.pictureDescription : `${card.word}.`
    const side = flipped ? activeSet.backLabel : frontLabel(card)
    const hint = flipped ? (card.textFront ? 'Tap to show the word' : activeSet.returnHint) : activeSet.revealHint
    return `${content ? `${content} ` : ''}${side}. ${hint}.`
  }

  async function toggleFullscreen() {
    try {
      if (document.fullscreenElement) await document.exitFullscreen()
      else if (document.documentElement.requestFullscreen) await document.documentElement.requestFullscreen()
      else notice = 'Fullscreen is unavailable in this browser.'
    } catch { notice = 'Fullscreen is unavailable in this browser.' }
  }

  function onKeydown(event: KeyboardEvent) {
    const target = event.target as HTMLElement
    if (screen !== 'deck' || helpDialog?.open || nonsenseDialog?.open || inventoryDialog?.open || event.ctrlKey || event.metaKey || event.altKey ||
      target.closest('input, select, textarea, dialog, [contenteditable="true"]')) return
    if (event.repeat && event.code !== 'ArrowRight' && event.code !== 'ArrowLeft') return
    if (event.code === 'Space' && activeSet.flippable && !target.closest('button, a')) { event.preventDefault(); void flipCard() }
    if (event.code === 'ArrowRight') { event.preventDefault(); void advance('next') }
    if (event.code === 'ArrowLeft') { event.preventDefault(); void goBack() }
  }

  onMount(() => {
    try {
      const savedSelection = JSON.parse(localStorage.getItem(nonsenseSelectionKey) ?? 'null')
      const selected = normalizeNonsenseSelection(Array.isArray(savedSelection) ? savedSelection : [])
      if (selected.length) nonsenseIds = selected
    } catch { /* Invalid saved choices fall back to Set A. */ }
    try {
      const savedSelection = JSON.parse(localStorage.getItem(primarySpellingSelectionKey) ?? 'null')
      const selected = normalizePrimarySpellingSelection(Array.isArray(savedSelection) ? savedSelection : [])
      if (selected.length) primarySpellingIds = selected
    } catch { /* Invalid saved choices fall back to the full inventory. */ }
    try {
      shufflePrimaryGroups = localStorage.getItem(shufflePrimaryGroupsKey) === 'true'
    } catch { storageUnavailable = true }
    try {
      includeLesson62 = localStorage.getItem(lesson62SettingKey) === 'true'
    } catch { storageUnavailable = true }
    for (const set of displaySets) loadSession(set)
    try {
      darkMode = localStorage.getItem(themeKey) !== 'false'
    } catch { storageUnavailable = true }
    setScreenFromHash()
    return () => navigation.cancel()
  })

  $effect(() => {
    if (!currentId || screen !== 'deck' || activeSet.frontKind === 'text') return
    if (activeSet.frontKind === 'image') {
      const back = new Image()
      back.src = cardImage(activeSet, currentId, 'back')
    }
    const upcoming = session.order[session.position + 1]
    if (upcoming && !activeSet.cards[upcoming - 1].textFront) {
      const image = new Image()
      image.src = cardImage(activeSet, upcoming, 'front')
    }
  })
</script>

<svelte:window onhashchange={setScreenFromHash} onkeydown={onKeydown}
  onfullscreenchange={() => fullscreen = Boolean(document.fullscreenElement)} />

{#snippet cardFace(id: number, showBack: boolean, failed: boolean, reportError: boolean)}
  {@const card = activeSet.cards[id - 1]}
  {#if !isInventory}
    <span class="card-label"><span>{activeSet.name}</span><span>{showBack ? activeSet.backLabel : frontLabel(card)}</span></span>
  {/if}
  {#if activeSet.frontKind === 'text' || (card.textFront && !showBack) || (isInventory && showBack)}
    <span class="card-word" style={`--word-length: ${Math.max(card.word.length, 3)}`}>{card.word}</span>
  {:else if isInventory}
    {#if failed}
      <span class="image-fallback">Picture unavailable</span>
    {:else}
      <img src={cardImage(activeSet, id, 'front')} alt={card.pictureDescription ?? ''}
        onerror={() => { if (reportError) imageFailed = true }} draggable="false" />
    {/if}
  {:else if activeSet.frontKind === 'symbols' && showBack}
    <span class="sentence">{card.sentence ?? card.word}</span>
  {:else if failed}
    <span class="image-fallback"><strong>{card.word}</strong><span>{card.cue}</span></span>
  {:else if activeSet.id === 'heart-words'}
    <CardArtwork src={cardImage(activeSet, id, 'front')} crop={heartWordsCrop} consistentScale
      label={`${card.word}. Original UFLI word with hearts and sound boxes.`}
      clipId={`heart-words-${id}-${reportError ? 'main' : 'underlay'}`}
      onerror={() => { if (reportError) imageFailed = true }} />
  {:else if activeSet.id === 'eyewords'}
    <CardArtwork src={cardImage(activeSet, id, showBack ? 'back' : 'front')}
      crop={eyeWordsCrop(id, showBack ? 'back' : 'front')} consistentScale
      label={showBack ? `${card.word}. ${card.cue}` : `Illustrated sight word: ${card.word}`}
      clipId={`eyewords-${id}-${showBack ? 'back' : 'front'}-${reportError ? 'main' : 'underlay'}`}
      onerror={() => { if (reportError) imageFailed = true }} />
  {:else}
    <img src={cardImage(activeSet, id, showBack ? 'back' : 'front')}
      alt={activeSet.frontKind === 'symbols' ? `${card.word}. Original UFLI card with hearts and sound boxes.` : `Closed syllable: ${card.word}`}
      onerror={() => { if (reportError) imageFailed = true }} draggable="false" />
  {/if}
{/snippet}

<div class="app" class:dark-mode={darkMode} class:landing={screen === 'sets'}>
  {#if screen === 'sets'}
    <header class="sets-header">
      <a class="icon-button" href={hubUrl} aria-label="Return to Classroom Tools" title="Classroom Tools">
        <svg viewBox="1.5 1.5 21 21" aria-hidden="true"><path d="m3.5 11 8.5-7 8.5 7M6 9.5V20h12V9.5M9.5 20v-6h5v6" /></svg>
      </a>
      <div class="header-actions">
        <button class="icon-button" type="button" title="Show QR code" use:qrShare={{ app: 'literacy-flashcards', title: 'Literacy Tools' }}></button>
        <button class="icon-button" onclick={toggleTheme} aria-label={darkMode ? 'Use light mode' : 'Use dark mode'} title={darkMode ? 'Use light mode' : 'Use dark mode'}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4" /><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5" /></svg>
        </button>
      </div>
    </header>
    <main class="sets-main">
      <h1>Literacy Tools</h1>
      <div class="set-grid" use:fitCards>
        {#if import.meta.env.VITE_HAS_UFLI === 'true'}
          <a class="set-card" href="/literacy-flashcards/ufli/" aria-label="Open UFLI">
            <span class="set-preview" style="--preview-background: #e3edf7">
              <svg class="card-art" width="960" height="600" viewBox="0 0 960 600" aria-hidden="true">
                <path fill="white" stroke="#224971" stroke-width="12" d="M140 130 Q310 75 480 150 Q650 75 820 130 V475 Q650 420 480 495 Q310 420 140 475 Z M480 150 V495"/>
                <g text-anchor="middle" font-size="125" fill="#163e65">
                  <text x="310" y="340">sh</text>
                  <text x="650" y="340">/ʃ/</text>
                </g>
                <path stroke="#ed8049" stroke-width="14" stroke-linecap="round" d="M240 385 H380 M580 385 H720"/>
              </svg>
            </span>
            <span class="set-copy">
              <span class="set-count">A–J · 1–128</span>
              <span class="set-title">UFLI <span aria-hidden="true">↗</span></span>
              <span class="set-bottom">Browse Foundations lessons, slides and transcripts</span>
            </span>
          </a>
        {/if}
        {#each wordGames as game (game.id)}
          <a class="set-card" href={`${hubUrl}${game.id}/`}>
            <span class="set-preview" style={`--preview-background: ${game.color}`}>
              <img src={`${hubUrl}images/${game.preview}`} alt="" />
            </span>
            <span class="set-copy">
              <span class="set-title">{game.name} <span aria-hidden="true">↗</span></span>
              <span class="set-bottom">{game.description}</span>
            </span>
          </a>
        {/each}
        <hr class="set-divider" />
        {#each landingSets as set (set.id)}
          {@const progress = sessions[deckSessionKey(set.id)]?.position ?? 0}
          <button class="set-card" onclick={(event) => set.id === 'nonsense-words' ? showNonsensePicker(event.currentTarget) : openDeck(set.id)}
            aria-label={set.id === 'nonsense-words' ? 'Nonsense Words. Choose practice sets.' : `Open ${set.name}. ${progress} of ${set.cards.length} cards completed.`}
            aria-haspopup={set.id === 'nonsense-words' ? 'dialog' : undefined}>
            <span class="set-preview" style={`--preview-background: ${set.previewBackground}`}>
              {#if set.frontKind === 'text'}
                <span class="text-preview" aria-hidden="true">som</span>
              {:else if set.id === 'heart-words'}
                <CardArtwork src={cardImage(set, 1, 'front')} crop={heartWordsCrop}
                  label={`${set.name} card: ${set.cards[0].word}`} clipId="heart-words-preview" />
              {:else if set.id === 'eyewords'}
                <CardArtwork src={cardImage(set, 1, 'front')} crop={eyeWordsCrop(1, 'front')}
                  label={`${set.name} card: ${set.cards[0].word}`} clipId="eyewords-preview" />
              {:else}
                <img src={cardImage(set, 1, 'front')} alt={`${set.name} card: ${set.cards[0].word}`} width="946" height="633" />
              {/if}
            </span>
            <span class="set-copy"><span class="set-count">{set.id === 'nonsense-words' ? `${nonsenseGroups.length} sets · Single-sided` : `${set.cards.length} cards`}</span>
              <span class="set-title">{set.name} <span aria-hidden="true">↗</span></span>
              {#if set.id === 'nonsense-words'}
                <span class="set-bottom">Choose sets to practise</span>
              {:else}
                <span class="set-progress"><span style={`width: ${progress / set.cards.length * 100}%`}></span></span>
                <span class="set-bottom">{progress}/{set.cards.length} completed</span>
              {/if}
            </span>
          </button>
        {/each}
        <button class="set-card" bind:this={inventoryButton} onclick={showInventoryPicker} aria-haspopup="dialog">
          <span class="set-preview" style={`--preview-background: ${spellingInventories[0].previewBackground}`}>
            <img src={cardImage(spellingInventories[0], 1, 'front')} alt="" />
          </span>
          <span class="set-copy">
            <span class="set-title">Spelling Inventories <span aria-hidden="true">↗</span></span>
            <span class="set-bottom">Flip pictures to reveal their spelling</span>
          </span>
        </button>
        <a class="set-card" href={`${hubUrl}blending-board/`} aria-label="Open Blending Board">
          <span class="set-preview" style="--preview-background: #d7ebf0">
            <svg class="card-art" width="960" height="600" viewBox="0 0 960 600" aria-hidden="true">
              <text x="40" y="48" font-size="20" fill="#56636b">Blending Board</text>
              <text x="480" y="250" text-anchor="middle" font-size="170">ship</text>
              <g stroke="#fff" stroke-width="3">
                <rect x="170" y="320" width="170" height="130" rx="20" fill="#9fceda" />
                <rect x="355" y="320" width="115" height="130" rx="20" fill="#fce4aa" />
                <rect x="485" y="320" width="115" height="130" rx="20" fill="#9fdbcf" />
                <rect x="615" y="320" width="115" height="130" rx="20" fill="#efbddd" />
              </g>
              <g font-size="64" text-anchor="middle">
                <text x="255" y="405">sh</text>
                <text x="412" y="405">i</text>
                <text x="542" y="405">p</text>
              </g>
              <text x="480" y="530" text-anchor="middle" font-size="22" fill="#64717a">UFLI lesson segment banks</text>
            </svg>
          </span>
          <span class="set-copy">
            <span class="set-count">UFLI Lessons</span>
            <span class="set-title">Blending Board <span aria-hidden="true">↗</span></span>
            <span class="set-bottom">Build words with colour-coded segments</span>
          </span>
        </a>
      </div>
    </main>
  {:else}
    <header class="question-header">
      <button class="icon-button" onclick={returnToSets} disabled={busy} aria-label="Return to card sets" title="Return to card sets">
        <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d={exitDoorPath} /></svg>
      </button>
      <div class="active-set-heading">
        <h1>{activeSet.name}</h1>
        <span>{session.position}/{cardCount} completed{#if activeSetId === 'primary-spelling-inventory' && primarySpellingIds.length < allPrimarySpellingGroupIds.length}
          · {primarySpellingIds.length === 1 ? 'Group' : 'Groups'} {primarySpellingIds.join(', ')}{/if}</span>
      </div>
      <div class="header-actions">
        <button class="icon-button" bind:this={helpButton} onclick={showHelp} disabled={busy} aria-label="Help and settings" title="Help and settings"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M9.5 9a2.5 2.5 0 0 1 5 0c0 2-2.5 2-2.5 4M12 16.5v.1" /></svg></button>
        <button class="icon-button" type="button" title="Show QR code" use:qrShare={{ app: 'literacy-flashcards', title: activeSet.name, hash: activeSetId }}></button>
        <button class="icon-button fullscreen-button" onclick={toggleFullscreen} aria-label={fullscreen ? 'Exit fullscreen' : 'Enter fullscreen'} title={fullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 3H3v5m13-5h5v5M3 16v5h5m13-5v5h-5" /></svg></button>
        <button class="icon-button previous-card-button" onclick={goBack} disabled={!busy && session.position === 0} aria-label="Previous card" title={busy || session.position > 0 ? 'Return to the previous card and mark it incomplete.' : 'No completed cards to return to.'}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 12H4m7-7-7 7 7 7" /></svg></button>
      </div>
    </header>
    <main class="question-stage">
      {#if complete}
        <section class="complete-card">
          <span class="complete-icon" aria-hidden="true">✓</span>
          <p class="eyebrow">{activeSet.name} · Set complete</p>
          <h2>{cardCount} cards.<br />Well done!</h2>
          <p>You’ve practised every card in this set.</p>
          <button class="primary-button" onclick={restart}>{isInventory ? 'Practise again' : 'Shuffle and practise again'} <span aria-hidden="true">↻</span></button>
          <button class="text-button" onclick={returnToSets}>Back to card sets</button>
        </section>
      {:else if currentId && currentCard}
        <div class="card-stack" aria-busy={busy}>
          {#if queuedId}
            <div class="flashcard underlay" class:single-sided={!activeSet.flippable} class:inventory-card={isInventory} class:returning aria-hidden="true">
              {@render cardFace(queuedId, queuedFlipped, false, false)}
            </div>
          {/if}
          {#if activeSet.flippable}
            <button class="flashcard" class:cue-side={flipped} class:inventory-card={isInventory} bind:this={cardElement} onclick={flipCard} disabled={busy}
              aria-label={flipLabel(currentCard)} aria-pressed={flipped}>
              {@render cardFace(currentId, flipped, imageFailed, true)}
            </button>
          {:else}
            <article class="flashcard single-sided" bind:this={cardElement} tabindex="-1" aria-label={`${activeSet.frontLabel}: ${currentCard.word}`}>
              {@render cardFace(currentId, false, imageFailed, true)}
            </article>
          {/if}
        </div>
        <div class="deck-footer">
          <div class="question-controls" class:inventory-controls={isInventory}>
            {#if !isInventory}
              <button class="secondary-button" disabled={!busy && session.position >= cardCount - 1} onclick={() => advance('another')}>Reshuffle</button>
            {/if}
            <button class="primary-button" onclick={() => advance('next')}>Next</button>
          </div>
          <p class="keyboard-hint">{#if activeSet.flippable}Space to flip <span>·</span>{/if} ← previous card <span>·</span> → next card</p>
        </div>
      {/if}
    </main>
  {/if}
  {#if storageUnavailable}<p class="status-notice" role="status">Progress can’t be saved in this browser. You can still practise.</p>{/if}
  {#if notice}<button class="status-notice" onclick={() => notice = ''} aria-label={`${notice} Dismiss.`}>{notice} ×</button>{/if}
  <span class="sr-only" aria-live="polite">{screen === 'deck' ? complete ? `Set complete. All ${cardCount} cards practised.` : `Card ${session.position + 1} of ${cardCount}. ${flipped ? activeSet.backLabel : activeSet.frontLabel}.` : ''}</span>
</div>

<dialog bind:this={inventoryDialog} class:light-dialog={!darkMode}
  aria-labelledby="inventory-picker-title" aria-describedby="inventory-picker-description"
  onclose={() => { if (screen === 'sets' && inventoryButton?.isConnected) inventoryButton.focus() }}>
  <div class="dialog-heading">
    <h2 id="inventory-picker-title">Spelling Inventories</h2>
    <button class="icon-button" aria-label="Close inventory picker" onclick={() => inventoryDialog.close()}>×</button>
  </div>
  <p id="inventory-picker-description">Which spelling inventory would you like to use?</p>
  <div class="inventory-options">
    {#each spellingInventories as inventory (inventory.id)}
      {#if inventory.id === 'primary-spelling-inventory'}
        <details bind:open={primarySpellingGroupsOpen} class="inventory-groups">
          <summary class="secondary-button">{inventory.name}</summary>
          <fieldset>
            <legend>Choose groups</legend>
            {#each primarySpellingGroups as group (group.id)}
              <label class="inventory-group-choice">
                <input type="checkbox" bind:group={draftPrimarySpellingIds} value={group.id} />
                <span>Group {group.id}</span>
                <span class="inventory-group-range">Words {group.first}–{group.last}</span>
              </label>
            {/each}
          </fieldset>
          <button class="primary-button" onclick={startPrimarySpelling} disabled={!draftSpellingCount}>
            {draftSpellingCount ? `Practise ${draftSpellingCount} cards` : 'Choose a group to practise'}
          </button>
        </details>
      {:else}
        <button class="secondary-button" onclick={() => startInventory(inventory.id)}>
          {inventory.name} · {inventory.cards.length} cards
        </button>
      {/if}
    {/each}
  </div>
</dialog>

<dialog bind:this={nonsenseDialog} class="nonsense-picker" class:light-dialog={!darkMode}
  aria-labelledby="nonsense-picker-title" aria-describedby="nonsense-picker-description"
  onclose={() => { if (nonsenseButton?.isConnected) nonsenseButton.focus() }}>
  <div class="dialog-heading">
    <h2 id="nonsense-picker-title">Nonsense Words</h2>
    <button class="icon-button" aria-label="Close set picker" onclick={() => nonsenseDialog.close()}>×</button>
  </div>
  <p id="nonsense-picker-description">Choose one or more sets. Words from your chosen sets are shuffled together.</p>
  <form onsubmit={(event) => { event.preventDefault(); void startNonsense() }}>
    <div class="nonsense-table-scroll">
      <table class="nonsense-table">
        <caption class="sr-only">Select nonsense word sets by syllables and blends.</caption>
        <thead><tr>
          <th scope="col">Set</th>
          {#each nonsenseGroups as group (group.id)}
            <th scope="col"><label class="nonsense-choice"><input type="checkbox" bind:group={draftNonsenseIds} value={group.id} aria-label={`Include Set ${group.id}`} /><span>{group.id}</span></label></th>
          {/each}
        </tr></thead>
        <tbody>
          <tr><th scope="row">Syllables?</th>{#each nonsenseGroups as group (group.id)}<td>{group.syllables}</td>{/each}</tr>
          <tr><th scope="row">R-Blends?</th>{#each nonsenseGroups as group (group.id)}<td>{group.rBlends ? 'Yes' : 'No'}</td>{/each}</tr>
          <tr><th scope="row">S-Blends?</th>{#each nonsenseGroups as group (group.id)}<td>{group.sBlends ? 'Yes' : 'No'}</td>{/each}</tr>
          <tr><th scope="row">L-Blends?</th>{#each nonsenseGroups as group (group.id)}<td>{group.lBlends ? 'Yes' : 'No'}</td>{/each}</tr>
          <tr><th scope="row">Words</th>{#each nonsenseGroups as group (group.id)}<td>{group.words.length}</td>{/each}</tr>
          <tr><th scope="row">Examples</th>{#each nonsenseGroups as group (group.id)}<td class="nonsense-examples">{#each group.words.slice(0, 3) as word}<span>{word}</span>{/each}</td>{/each}</tr>
        </tbody>
      </table>
    </div>
    <details class="nonsense-word-lists">
      <summary>View all word lists</summary>
      {#each nonsenseGroups as group (group.id)}
        <section><h3>Set {group.id} · {group.words.length} words</h3><p>{group.words.join(' · ')}</p></section>
      {/each}
    </details>
    <p class="help-note" role="status">{draftWordCount ? `${draftWordCount} words selected. Progress is saved for each combination of sets.` : 'Choose at least one set to begin.'}</p>
    <div class="nonsense-picker-actions">
      <button type="button" class="secondary-button" onclick={() => nonsenseDialog.close()}>Cancel</button>
      <button type="submit" class="primary-button" disabled={!draftWordCount}>{draftWordCount ? `Practise ${draftWordCount} words` : 'Choose a set'}</button>
    </div>
  </form>
</dialog>

<dialog bind:this={helpDialog} class:light-dialog={!darkMode} onclose={() => helpButton?.focus()}>
  <div class="dialog-heading"><h2>Help & settings</h2><button class="icon-button" aria-label="Close help" onclick={() => helpDialog.close()}>×</button></div>
  <p>{activeSet.instructions}</p>
  <dl>
    <dt>Next</dt><dd>Marks this card complete and opens the next card.</dd>
    {#if !isInventory}
      <dt>Reshuffle</dt><dd>Draws a different card. This one stays in the deck for later.</dd>
    {/if}
    <dt>Previous card (←)</dt><dd>Returns to the last completed card and marks it incomplete. Press again to go further back.</dd>
  </dl>
  <p class="help-note">{activeSetId === 'primary-spelling-inventory' ? 'Progress is saved separately on this device for each combination of groups and shuffle setting.' : isInventory ? 'Your place in the inventory is saved on this device.' : 'Completed cards won’t repeat. Your shuffled deck and progress are saved on this device.'}</p>
  <label class="theme-setting">Dark mode<input type="checkbox" checked={darkMode} onchange={toggleTheme} /></label>
  {#if activeSetId === 'primary-spelling-inventory'}
    <label class="theme-setting">Shuffle groups<input type="checkbox" checked={shufflePrimaryGroups} onchange={togglePrimaryGroupShuffle} /></label>
    <p class="help-note">Shuffles the selected groups. Words within each group stay in order.</p>
  {/if}
  {#if activeSetId === 'heart-words'}
    <label class="theme-setting">add UFLI Lesson 62 words<input type="checkbox" checked={includeLesson62} onchange={toggleLesson62} /></label>
    <p class="help-note">Progress is saved separately for each version of the deck.</p>
  {/if}
  <div class="restart-setting">
    {#if restartConfirm}
      <p>Restart {activeSet.name}? Your completed count will return to 0.</p>
      <div class="restart-actions"><button class="secondary-button" onclick={() => restartConfirm = false}>Keep progress</button><button class="primary-button" onclick={restart}>Restart set</button></div>
    {:else}
      <button class="secondary-button" onclick={() => restartConfirm = true}>{isInventory ? 'Restart inventory' : 'Restart and shuffle set'}</button>
    {/if}
  </div>
  <p class="source-credit">{activeSet.credit}</p>
</dialog>
