// Countdown engine for "timer 5" queries (SPEC §8.1 System).
//
// Parses a timer query into seconds and an optional name, formats durations,
// and builds the rows the launcher shows. No Qt import, so both QML
// (Backend.qml) and the node tests can run it.

var MAX_SECONDS = 24 * 3600
var MAX_NAME = 60
var PRESETS = [60, 180, 300, 600, 1500]

var UNIT_SECONDS = {
  s: 1, sec: 1, secs: 1, second: 1, seconds: 1,
  m: 60, min: 60, mins: 60, minute: 60, minutes: 60,
  h: 3600, hr: 3600, hrs: 3600, hour: 3600, hours: 3600
}

function label(seconds) {
  var s = Math.max(0, Math.round(Number(seconds) || 0))
  var h = Math.floor(s / 3600)
  var m = Math.floor((s % 3600) / 60)
  var sec = s % 60
  var parts = []
  if (h) parts.push(h + " h")
  if (m) parts.push(m + " min")
  if (sec) parts.push(sec + " s")
  return parts.length ? parts.join(" ") : "0 s"
}

// mm:ss, or h:mm:ss from an hour on.
function clock(seconds) {
  var s = Math.max(0, Math.round(Number(seconds) || 0))
  var h = Math.floor(s / 3600)
  var m = Math.floor((s % 3600) / 60)
  var sec = s % 60
  var mm = h ? ("0" + m).slice(-2) : String(m)
  return (h ? h + ":" : "") + mm + ":" + ("0" + sec).slice(-2)
}

// The quick rows shown when the query is just "timer".
function presets() {
  return PRESETS.map(function(seconds) { return { seconds: seconds } })
}

// A word that is only duration: "5", "5m", "90s", "1h30m".
function durationWord(word) {
  var left = String(word || "")
  var any = false
  while (left.length) {
    var m = /^(\d+(?:\.\d+)?)([a-z]*)/.exec(left)
    if (!m) return false
    if (m[2] && UNIT_SECONDS[m[2]] === undefined) return false
    any = true
    left = left.slice(m[0].length)
  }
  return any
}

// Seconds in one duration word; a bare number is minutes.
function wordSeconds(word) {
  var total = 0
  var left = String(word || "")
  while (left.length) {
    var m = /^(\d+(?:\.\d+)?)([a-z]*)/.exec(left)
    if (!m) break
    total += parseFloat(m[1]) * (m[2] ? UNIT_SECONDS[m[2]] : 60)
    left = left.slice(m[0].length)
  }
  return total
}

function cleanName(text) {
  var name = String(text || "").replace(/\s+/g, " ").trim()
  return name.length > MAX_NAME ? name.slice(0, MAX_NAME).trim() : name
}

function isUnitWord(word) {
  return /^[a-z]+$/.test(String(word || "")) && UNIT_SECONDS[word] !== undefined
}

// "timer 5" (5 minutes), "timer 5m", "timer 90s", "timer 1h30m",
// "timer 1:30" (m:ss), "timer 5 pasta" (named), "timer cancel".
// Returns {seconds, name?} or {cancel: true}; null when it is not a timer.
function parse(query) {
  var q = String(query || "").trim().toLowerCase()
  var m = /^timer(?:\s+([\s\S]*))?$/.exec(q)
  if (!m) return null
  var rest = (m[1] || "").trim()
  if (!rest) return null
  if (rest === "cancel" || rest === "stop" || rest === "clear") return { cancel: true }

  var words = rest.split(/\s+/)
  var seconds = 0
  var name = ""
  var clockMatch = /^(\d+):(\d{1,2})(?::(\d{1,2}))?$/.exec(words[0])
  if (clockMatch) {
    seconds = clockMatch[3] !== undefined
      ? (+clockMatch[1]) * 3600 + (+clockMatch[2]) * 60 + (+clockMatch[3])
      : (+clockMatch[1]) * 60 + (+clockMatch[2])
    name = cleanName(words.slice(1).join(" "))
  } else {
    // "5 min" is one duration word: glue a lone unit onto the number before it.
    var merged = []
    for (var w = 0; w < words.length; w++) {
      if (merged.length && isUnitWord(words[w]) && /^\d+(?:\.\d+)?$/.test(merged[merged.length - 1])) merged[merged.length - 1] += words[w]
      else merged.push(words[w])
    }
    words = merged
    var i = 0
    while (i < words.length && durationWord(words[i])) { seconds += wordSeconds(words[i]); i++ }
    if (i === 0) return null   // no duration at the start
    name = cleanName(words.slice(i).join(" "))
  }
  seconds = Math.round(seconds)
  if (!(seconds > 0) || seconds > MAX_SECONDS) return null
  return name ? { seconds: seconds, name: name } : { seconds: seconds }
}

// The timer behind a row id: "timer:300", "timer:300:pasta%20com%20molho",
// "timer:cancel", "timer:running"; null for anything else.
function fromId(id) {
  var s = String(id || "")
  if (s === "timer:cancel") return { cancel: true }
  if (s === "timer:running") return { running: true }
  var m = /^timer:(\d+)(?::([\s\S]*))?$/.exec(s)
  if (!m) return null
  var seconds = Number(m[1])
  if (!(seconds > 0)) return null
  var name = ""
  if (m[2]) { try { name = decodeURIComponent(m[2]) } catch (e) { name = m[2] } }
  return name ? { seconds: seconds, name: name } : { seconds: seconds }
}

// The root-search row for a timer: a start row, the cancel row, or, with the
// status of the running one, the row that shows what is left.
function candidate(timer, status) {
  if (!timer) return null
  if (timer.running) {
    var st = status || {}
    return {
      id: "timer:running", type: "timer", kind: "timer", timerAction: "running",
      title: (st.name ? st.name + " · " : "Timer Running · ") + clock(st.remaining) + " left",
      subtitle: "Rings and notifies when it ends",
      typeLabel: "Timer", glyph: "\uf017", glyphFont: "symbols",
      rootSearch: { when: "searching" }
    }
  }
  if (timer.cancel) return {
    id: "timer:cancel", type: "timer", kind: "timer", timerAction: "cancel",
    title: "Cancel Timer", subtitle: "Stops the running timer",
    typeLabel: "Timer", glyph: "\uf00d", glyphFont: "symbols",
    rootSearch: { when: "searching" }
  }
  var name = cleanName(timer.name)
  return {
    id: "timer:" + timer.seconds + (name ? ":" + encodeURIComponent(name) : ""),
    type: "timer", kind: "timer", timerAction: "start", seconds: timer.seconds, name: name,
    title: "Start Timer · " + label(timer.seconds) + (name ? " · " + name : ""),
    subtitle: "Rings and notifies when it ends",
    typeLabel: "Timer", glyph: "\uf017", glyphFont: "symbols",
    rootSearch: { when: "searching" }
  }
}

if (typeof module !== "undefined") {
  module.exports = {
    MAX_SECONDS: MAX_SECONDS,
    label: label,
    clock: clock,
    presets: presets,
    parse: parse,
    cleanName: cleanName,
    fromId: fromId,
    candidate: candidate
  }
}
