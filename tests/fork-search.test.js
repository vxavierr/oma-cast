const test = require('node:test')
const assert = require('node:assert/strict')
const Ranker = require('../core/Ranker.js')
const Root = require('../core/RootSearch.js')
const Countdown = require('../core/Countdown.js')
const Schema = require('../core/Schema.js')

const search = (query, ctx = {}) => Root.rootSections([], query, ctx, { Ranker, Countdown })

test('the calculator and the local countdown can coexist in root search', () => {
  const sections = search('timer 5 tea', { calculation: { formatted: '5' } })
  const timer = sections.find(section => section.id === 'timer')
  assert.equal(timer.rows[0].candidate.id, 'timer:300:tea')
  assert.ok(sections.some(section => section.id === 'calculator'))
  assert.equal(search('timer 5', { filter: 'applications' }).length, 0)
})

test('the running timer exposes cancel and extend actions', () => {
  const [section] = search('timer', { timer: { running: true, remaining: 50 } })
  assert.deepEqual(Root.actionsFor(section.rows[0].candidate).map(action => action.id), ['cancel', 'add-minute'])
})

test('legacy command forwarding is opt-in', () => {
  assert.equal(Schema.withConfigDefaults(null).legacyForkCommands, false)
  assert.equal(Schema.withConfigDefaults({ legacyForkCommands: true }).legacyForkCommands, true)
})

test('legacy library indexing carries titles and safe IDs, not private bodies', () => {
  const Fork = require('../core/ForkCommands.js')
  const [row] = Fork.library(JSON.stringify({items: [
    {id: 'sample-1', name: 'Sample snippet', keyword: ';sample', text: 'Private snippet text'},
    {id: 'bad id', name: 'Ignore this', text: 'also private'}
  ]}), 'snippet')
  assert.equal(row.run.legacyCommand, 'snippet:sample-1')
  assert.deepEqual(row.keywords, [';sample'])
  assert.equal(JSON.stringify(row).includes('Private snippet text'), false)
  assert.deepEqual(Fork.library('invalid', 'quicklink'), [])
})

test('legacy volume forwarding accepts only the former numeric command', () => {
  const Fork = require('../core/ForkCommands.js')
  assert.equal(Fork.volumeRow('volume 40').id, 'volume-set:40')
  assert.equal(Fork.volumeRow('volume 120'), null)
  assert.equal(Fork.volumeFromId('volume-set:40'), 40)
  assert.equal(Fork.volumeFromId('volume-set:40 other command'), null)
})
