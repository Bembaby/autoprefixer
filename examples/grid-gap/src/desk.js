;(function () {
  'use strict'
  var selected = dataset[0],
    measuring = false
  function el(id) {
    return document.getElementById(id)
  }
  function put(id, t) {
    el(id).textContent = t
  }
  function make(tag, t, cls) {
    var node = document.createElement(tag)
    node.className = cls || ''
    node.textContent = t || ''
    return node
  }
  function show(id, visible) {
    if (visible) el(id).removeAttribute('hidden')
    else el(id).setAttribute('hidden', 'hidden')
  }
  function failed(job) {
    return /^(failure|error|timed out|startup failure)$/.test(job.state)
  }
  function count(n, label) {
    return n + ' ' + label + (n === 1 ? '' : 's')
  }
  function measure() {
    var a = el('checks').getBoundingClientRect(),
      b = el('review').getBoundingClientRect()
    var c = el('change').getBoundingClientRect(),
      d = el('next').getBoundingClientRect()
    var g = el('grid').getBoundingClientRect()
    return {
      column: b.left - a.right,
      row: c.top - a.bottom,
      left: d.left - g.left,
      top: d.top - g.top,
      width: g.width,
      height: g.height,
      display: window.getComputedStyle(el('grid')).display
    }
  }
  window.measureGrid = measure
  function readout() {
    if (!measuring || !selected) {
      put('readout', '')
      return
    }
    var m = measure()
    put(
      'readout',
      m.display === 'block'
        ? 'This screen uses one column.'
        : 'Column gap ' +
            m.column +
            'px   /   Row gap ' +
            m.row +
            'px   /   Bottom right starts at (' +
            m.left +
            ', ' +
            m.top +
            ')'
    )
  }
  function toggle(open) {
    el('jobs').setAttribute('aria-expanded', String(open))
    put('jobs', open ? 'Hide job details' : 'See job details')
    show('details', open)
  }
  function display(row) {
    selected = row
    show('record', !!row)
    show('empty', !row)
    show('measure', !!row)
    toggle(false)
    if (!row) {
      put('date', '')
      readout()
      return
    }
    var jobs = row.checks,
      ok = 0,
      bad = 0,
      many = 0
    put('state', row.state)
    put('title', row.title)
    put('project', row.name.replace('#', ' #'))
    put('date', (row.stale ? 'Last available ' : 'Saved ') + row.checked)
    put('base', row.base)
    put('sha', row.head.slice(0, 8))
    el('project').href = row.url.split('/pull/')[0]
    el('discussion').href = row.discussion
    el('url').href = row.url
    el('files').href = row.url + '/files'
    el('sha').href = row.url + '/commits/' + row.head
    put('comment', count(row.comments, 'comment'))
    put(
      'reviewstat',
      count(row.reviews, 'review') + ' / ' + count(row.threads, 'open thread')
    )
    put('strips', '')
    put('joblist', '')
    jobs.forEach(function (job) {
      var good = job.state === 'success',
        red = failed(job)
      if (good) ok++
      if (red) bad++
      if (/progress|pending|queued|waiting|requested/.test(job.state)) many++
      var b = make('span', '', 'bar' + (good ? ' pass' : red ? ' fail' : ''))
      b.title = job.name + ' (' + job.state + ')'
      el('strips').appendChild(b)
      var line = make('div', '', 'job')
      line.appendChild(make('span', job.name))
      line.appendChild(
        make('b', job.state, good ? '' : red ? 'failed' : 'pending')
      )
      el('joblist').appendChild(line)
    })
    put(
      'result',
      !jobs.length
        ? row.waiting
          ? 'On hold'
          : 'No jobs saved'
        : bad
          ? bad + ' failed'
          : ok + ' of ' + jobs.length + ' passed'
    )
    show('jobs', !!jobs.length)
    var next = 'Waiting for maintainer review.'
    if (row.discussion !== row.url)
      next = 'Read the latest comment before replying.'
    if (many) next = 'Wait for the remaining checks.'
    if (row.waiting) next = 'A maintainer needs to approve the checks.'
    if (bad) next = 'Check the failed jobs before editing the code.'
    if (row.threads || row.decision === 'CHANGES_REQUESTED')
      next = 'Check the requested changes.'
    if (row.state === 'Merged') next = 'The change was merged.'
    if (row.state === 'Closed') next = 'Read the closing note on GitHub.'
    if (row.stale) next = 'Open GitHub to check the latest status.'
    put('status', next)
    readout()
  }
  function select(row) {
    var buttons = el('list').getElementsByTagName('button')
    for (var i = 0; i < buttons.length; i++) {
      var active = !!row && buttons[i].getAttribute('data-name') === row.name
      buttons[i].className = active ? 'entry active' : 'entry'
      buttons[i].setAttribute('aria-pressed', String(active))
    }
    display(row)
  }
  function filter() {
    var q = el('search').value.toLowerCase().trim(),
      mode = el('filter').value
    var rows = dataset.filter(function (row) {
      var hit = (row.name + ' ' + row.title).toLowerCase().indexOf(q) !== -1
      return (
        hit &&
        (!mode ||
          mode === row.state ||
          (mode === 'Waiting for approval' && row.waiting) ||
          (mode === 'Failed checks' && row.checks.some(failed)))
      )
    })
    put('count', rows.length + ' / ' + dataset.length)
    put('list', '')
    rows.forEach(function (row) {
      var b = make('button', '', 'entry')
      b.type = 'button'
      b.setAttribute('data-name', row.name)
      b.appendChild(make('strong', row.name.split('/')[1].replace('#', ' #')))
      b.appendChild(make('span', row.title))
      b.onclick = function () {
        select(row)
        if (window.innerWidth <= 920) el('title').focus()
      }
      el('list').appendChild(b)
    })
    el('list').scrollTop = 0
    select(rows.indexOf(selected) !== -1 ? selected : rows[0])
  }
  el('search').oninput = filter
  el('filter').onchange = filter
  el('reset').onclick = function () {
    el('search').value = ''
    el('filter').value = ''
    filter()
    el('search').focus()
  }
  el('jobs').onclick = function () {
    var open = this.getAttribute('aria-expanded') !== 'true'
    toggle(open)
    if (open) el('details').focus()
  }
  el('measure').onclick = function () {
    measuring = !measuring
    this.setAttribute('aria-pressed', String(measuring))
    put('measure', measuring ? 'Hide measurements' : 'Measure gaps')
    readout()
  }
  window.addEventListener('resize', readout)
  filter()
  document.documentElement.setAttribute('data-ready', 'yes')
})()
