;(() => {
  'use strict'
  const $ = (selector, root = document) => root.querySelector(selector)
  const all = (selector, root = document) => [...root.querySelectorAll(selector)]
  const motion = matchMedia('(prefers-reduced-motion: reduce)')
  const menu = $('.menu')
  const nav = $('#nav')
  function toggleNav(active, restore = false) {
    menu.setAttribute('aria-expanded', String(active))
    menu.setAttribute('aria-label', active ? 'Close menu' : 'Open menu')
    nav.classList.toggle('revealed', active)
    if (active) $('a', nav).focus({ preventScroll: true })
    if (restore) menu.focus({ preventScroll: true })
  }
  menu.addEventListener('click', () => toggleNav(!nav.classList.contains('revealed')))
  function dismissMenu(e) {
    if (!nav.classList.contains('revealed') || menu.contains(e.target)) return
    if (!nav.contains(e.target) || e.target.closest('a,button')) toggleNav(false)
  }
  document.addEventListener('click', dismissMenu)
  document.addEventListener('focusin', e => {
    if (!nav.contains(e.target) && !menu.contains(e.target)) toggleNav(false)
  })
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && nav.classList.contains('revealed')) toggleNav(false, true)
  })
  matchMedia('(min-width:721px)').addEventListener('change', () => toggleNav(false))

  const film = $('#film'),
    video = $('video'),
    pop = $('#pop'),
    info = $('#playback')
  // Blob-backed captions work on file URLs without cross-origin subtitle fetches.
  const cc = $('#captions')
  if ('textTracks' in video && typeof VTTCue === 'function') {
    const track = document.createElement('track')
    track.kind = 'captions'
    track.label = 'English'
    track.srclang = 'en'
    track.src = URL.createObjectURL(new Blob([$('#caption-data').textContent], { type: 'text/vtt;charset=utf-8' }))
    video.append(track)
    cc.hidden = false
    const update = () => cc.setAttribute('aria-pressed', String(track.track.mode === 'showing'))
    video.textTracks.addEventListener('change', update)
    cc.addEventListener('click', () => {
      track.track.mode = track.track.mode === 'showing' ? 'disabled' : 'showing'
      update()
    })
  }
  const chapters = all('[data-jump]')
  const description = $('#transcript')
  description.addEventListener('toggle', () => {
    if (!film.open) return
    if (description.open) description.scrollIntoView({ block: 'nearest', behavior: 'instant' })
    else film.scrollTop = 0
  })
  const keys = $('#keys'),
    filter = $('input', keys)
  const hash = $('.verify code')
  const copyLabel = $('#copy-hash span')
  let opener
  function open(dialog, source) {
    opener = nav.classList.contains('revealed') && nav.contains(source) ? menu : source
    toggleNav(false)
    dialog.showModal()
    dialog.scrollTop = 0
  }
  for (const dialog of all('dialog')) {
    $('button[data-close]', dialog).addEventListener('click', () => dialog.close())
    let outside = false
    const inBackdrop = e => {
      const { left, right, top, bottom } = dialog.getBoundingClientRect()
      return (
        e.target === dialog && (e.clientX < left || e.clientX > right || e.clientY < top || e.clientY > bottom)
      )
    }
    dialog.addEventListener('pointerdown', e => {
      outside = inBackdrop(e)
    })
    dialog.addEventListener('click', e => {
      if (outside && inBackdrop(e)) dialog.close()
      outside = false
    })
    dialog.addEventListener('close', () => {
      for (const d of all('details', dialog)) d.open = false
      if (dialog === film) {
        video.pause()
        if (document.pictureInPictureElement === video) document.exitPictureInPicture().catch(() => {})
        if (video.readyState) video.currentTime = 0
        info.hidden = true
      }
      if (dialog === keys) {
        filter.value = ''
        listKeys()
      }
      if (dialog.id === 'download' && copyLabel) copyLabel.textContent = 'Copy checksum'
      if (!document.querySelector('dialog[open]')) opener?.focus({ preventScroll: true })
    })
  }
  for (const button of all('[data-open]')) {
    button.setAttribute('aria-haspopup', 'dialog')
    button.addEventListener('click', () => open(document.getElementById(button.dataset.open), button))
  }

  const report = text => {
    info.textContent = text
    info.hidden = false
  }
  function highlight(t) {
    const active = chapters.filter(b => Number(b.dataset.jump) <= t + 0.015).at(-1)
    for (const b of chapters) {
      if (b === active) b.setAttribute('aria-current', 'true')
      else b.removeAttribute('aria-current')
    }
  }
  function play(from) {
    info.hidden = true
    if (video.error) video.load()
    video.currentTime = from
    highlight(from)
    video.play().catch(err => {
      if (film.open && err.name !== 'AbortError')
        report(
          video.error
            ? 'Video unavailable here. Save the MP4 with the download button above.'
            : 'Use the player’s play button to start the film.',
        )
    })
  }
  video.addEventListener('timeupdate', () => highlight(video.currentTime))
  video.addEventListener('seeked', () => highlight(video.currentTime))
  video.addEventListener('error', () =>
    report('Video unavailable here. Save the MP4 with the download button above.'),
  )
  video.addEventListener('playing', () => {
    info.hidden = true
    if (!film.open) video.pause()
  })
  pop.hidden = !document.pictureInPictureEnabled || !video.requestPictureInPicture
  pop.addEventListener('click', async () => {
    try {
      if (document.pictureInPictureElement === video) await document.exitPictureInPicture()
      else await video.requestPictureInPicture()
      info.hidden = true
    } catch {
      report('Picture in Picture is unavailable. Start playback or use the inline player.')
    }
  })
  video.addEventListener('enterpictureinpicture', () => pop.setAttribute('aria-pressed', 'true'))
  video.addEventListener('leavepictureinpicture', () => pop.setAttribute('aria-pressed', 'false'))
  for (const b of all('[data-film]')) {
    b.setAttribute('aria-haspopup', 'dialog')
    b.addEventListener('click', () => {
      if (b.closest('dialog')) b.closest('dialog').close()
      if (!video.hasAttribute('poster')) video.poster = 'assets/poster.webp'
      open(film, b)
      play(Number(b.dataset.film))
    })
  }
  for (const b of chapters) b.addEventListener('click', () => play(Number(b.dataset.jump)))
  film.addEventListener('keydown', e => {
    if (
      e.target !== video &&
      e.code === 'Space' &&
      e.target.tagName !== 'BUTTON' &&
      e.target.tagName !== 'SUMMARY'
    ) {
      e.preventDefault()
      if (video.paused) void video.play()
      else video.pause()
    }
  })

  // Local, decorative motion only. Never change slides without the visitor choosing one.
  function switchers(selector, apply) {
    const items = all(selector)
    items.forEach((item, i) => {
      item.addEventListener('click', () => {
        if (item.getAttribute('aria-pressed') === 'true') return
        for (const x of items) x.setAttribute('aria-pressed', String(x === item))
        apply(item, i)
      })
      item.addEventListener('keydown', e => {
        const n = items.length
        let next
        if (e.key === 'Home') next = 0
        else if (e.key === 'End') next = n - 1
        else if (['ArrowRight', 'ArrowDown'].includes(e.key)) next = (i + 1) % n
        else if (['ArrowLeft', 'ArrowUp'].includes(e.key)) next = (i + n - 1) % n
        else return
        e.preventDefault()
        items[next].focus({ preventScroll: true })
        items[next].click()
      })
    })
  }
  function changeImage(img, url, description) {
    img.alt = description
    img.loading = 'eager'
    img.src = url
    img
      .decode()
      .then(() => {
        if (!motion.matches && img.getAttribute('src') === url)
          img.animate([{ opacity: 0.65 }, { opacity: 1 }], { duration: 230, easing: 'ease-out' })
      })
      .catch(() => {})
  }
  const features = {
    pair: [
      'Two pages, one window.',
      'Read the guide next to the map. Drag the divider for more room, swap sides or stack the pages.',
      'See split view',
      10,
      '⇧⌘S',
      $('#still').alt,
    ],
    found: [
      'Find the tab you meant.',
      'Type @tabs and a few words to jump to an open page, even in another workspace. Search stays local.',
      'See tab search',
      4,
      '⌘K',
      'In Search and commands, @tabs skye matches the open Isle of Skye guide.',
    ],
    reading: [
      'Keep the video in sight.',
      'Float a supported video over your reading. Switch tabs and the player stays with you.',
      'See Picture in Picture',
      16,
      '⇧⌘P',
      'A floating map video plays over the travel article in Cove.',
    ],
    approval: [
      'You approve the next click.',
      'Give a trusted MCP client an isolated copy of a page. Choose Ask before actions to review each click.',
      'See agent controls',
      24,
      '⇧⌘A',
      'A local client requests approval to open Ferry times while the original guide stays in view.',
    ],
  }
  function chord(combination) {
    const wrapper = document.createElement('span')
    wrapper.className = 'keys'
    for (const key of combination) {
      const cap = document.createElement('kbd')
      cap.textContent = key
      wrapper.append(cap)
    }
    return wrapper
  }
  const still = $('#still'),
    enlarge = $('#enlarge'),
    zoom = $('#zoom'),
    detail = $('#detail'),
    size = $('#actual'),
    pane = $('.zoom-pane')
  switchers('button[data-feature]', b => {
    const mode = b.dataset.feature
    const [title, body, action, start, shortcut, alt] = features[mode]
    changeImage(still, 'assets/' + mode + '.webp', alt)
    for (const p of all('.player')) p.hidden = mode !== 'reading'
    $('.feature-copy h2').textContent = title
    $('.feature-copy p').textContent = body
    const btn = $('.feature-copy .text-link')
    $('span', btn).textContent = action
    btn.dataset.film = String(start)
    const combo = $('.combo')
    combo.replaceChildren(chord(shortcut))
    combo.setAttribute('aria-label', shortcut + ', ' + b.textContent + ' shortcut. Open shortcut guide.')
    enlarge.setAttribute('aria-label', 'Enlarge ' + b.textContent + ' screenshot')
  })
  function zoomTo(large) {
    pane.classList.toggle('large', large)
    size.setAttribute('aria-pressed', String(large))
    size.setAttribute('aria-label', large ? 'Fit screenshot' : 'Show full size')
    pane.scrollTo((pane.scrollWidth - pane.clientWidth) / 2, 0)
  }
  size.addEventListener('click', () => zoomTo(!pane.classList.contains('large')))
  enlarge.addEventListener('click', () => {
    $('#zoom-title').textContent = $('[data-feature][aria-pressed=true]').textContent
    detail.src = still.src
    detail.alt = still.alt
    open(zoom, enlarge)
    zoomTo(false)
  })

  switchers('button[data-theme]', (b, i) => {
    const id = b.dataset.theme,
      name = b.getAttribute('aria-label')
    $('#themes').dataset.tone = id
    $('#themes').classList.toggle('dark', i >= 5)
    $('.tone').textContent = name
    changeImage($('#home'), 'assets/themes/' + id + '.webp', 'Cove Home in the ' + name + ' theme.')
  })

  // Defaults match src/shortcuts.ts. Checked against the source when building.
  const defaults = [
    ['Address bar', '⌘L'],
    ['Search and commands', '⌘K'],
    ['New tab', '⌘T'],
    ['Close tab', '⌘W'],
    ['Reopen closed tab', '⇧⌘T'],
    ['Private browsing', '⇧⌘N'],
    ['Back', '⌘['],
    ['Forward', '⌘]'],
    ['Reload', '⌘R'],
    ['Reload without cache', '⇧⌘R'],
    ['Find on page', '⌘F'],
    ['Split view', '⇧⌘S'],
    ['Swap split panes', '⌥⌘S'],
    ['Toggle sidebar', '⇧⌘L'],
    ['Bookmark page', '⌘D'],
    ['Bookmarks', '⇧⌘B'],
    ['History', '⇧⌘H'],
    ['Downloads', '⌘J'],
    ['Agents', '⇧⌘A'],
    ['Developer tools', '⌥⌘I'],
    ['Page diagnostics', '⇧⌘Y'],
    ['Picture in Picture', '⇧⌘P'],
    ['Print', '⌘P'],
    ['Open PDF', '⌘O'],
    ['Settings', '⌘,'],
    ['Keyboard shortcuts', '⌘/'],
  ]
  function listKeys() {
    const q = filter.value
      .trim()
      .toLowerCase()
      .replaceAll(/\b(cmd|command)\b/g, '⌘')
      .replaceAll(/\b(alt|option)\b/g, '⌥')
      .replaceAll(/\bshift\b/g, '⇧')
      .replaceAll(/[+\s]/g, '')
    const hits = defaults.filter(
      ([name, combo]) =>
        name.toLowerCase().replaceAll(' ', '').includes(q) ||
        combo.toLowerCase().includes(q) ||
        (q === 'pip' && name === 'Picture in Picture') ||
        (q === 'tabs' && name.toLowerCase().includes('tab')),
    )
    const list = $('.key-list ul')
    list.replaceChildren(
      ...hits.map(([name, combo]) => {
        const li = document.createElement('li')
        li.append(name, chord(combo))
        return li
      }),
    )
    list.parentNode.scrollTop = 0
    $('#matches').textContent = hits.length
      ? hits.length + (hits.length === 1 ? ' shortcut' : ' shortcuts')
      : 'No matches. Try “split” or “tabs”.'
  }
  listKeys()
  filter.addEventListener('input', listKeys)
  filter.addEventListener('keydown', e => {
    if (e.key === 'Escape' && !e.isComposing) {
      e.preventDefault()
      keys.close()
    }
  })
  $('#copy-hash')?.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(hash.textContent)
      copyLabel.textContent = 'Copied'
    } catch {
      const selection = getSelection()
      const range = document.createRange()
      range.selectNodeContents(hash)
      selection.removeAllRanges()
      selection.addRange(range)
      copyLabel.textContent = 'Selected — copy with your keyboard'
    }
  })
})()
