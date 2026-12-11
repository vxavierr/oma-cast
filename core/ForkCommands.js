// Commands retained from the local 0.0.1 fork while the main launcher follows upstream.
// Only fixed command IDs cross the old plugin's IPC boundary.
var groups = [
  ["Quicklinks", "", ["link", "bookmark", "url"], [
    ["builtin:search-quicklinks", "Search Quicklinks"], ["builtin:create-quicklink", "Create Quicklink"],
    ["builtin:import-quicklinks", "Import Quicklinks"], ["builtin:export-quicklinks", "Export Quicklinks"]
  ]],
  ["Snippets", "", ["text", "template", "paste"], [
    ["builtin:search-snippets", "Search Snippets"], ["builtin:create-snippet", "Create Snippet"],
    ["builtin:import-snippets", "Import Snippets"], ["builtin:export-snippets", "Export Snippets"]
  ]],
  ["Windows", "\uf2d2", ["window", "focus", "alt tab"], [["builtin:switch-windows", "Switch Windows"]]],
  ["Audio", "", ["sound", "volume", "speaker", "headphones"], [
    ["audio:select-output", "Select Audio Output"], ["audio:volume-up", "Volume Up"],
    ["audio:volume-down", "Volume Down"], ["audio:toggle-mute", "Mute or Unmute Output"]
  ]],
  ["Media", "", ["player", "music", "media"], [
    ["media:play-pause", "Play or Pause Media"], ["media:next", "Next Track"], ["media:previous", "Previous Track"]
  ]]
]

var builtins = []
groups.forEach(function(group) {
  group[3].forEach(function(entry) {
    builtins.push({ id: entry[0], title: entry[1], subtitle: group[0], glyph: group[1], keywords: group[2],
      run: { legacyCommand: entry[0] }, rootSearch: { when: "searching" } })
  })
})

function library(text, kind) {
  var doc
  try { doc = JSON.parse(text) } catch (_) { return [] }
  var items = doc && Array.isArray(doc.items) ? doc.items : []
  var validKind = kind === "quicklink" || kind === "snippet"
  if (!validKind) return []
  return items.filter(function(item) {
    return item && typeof item.id === "string" && /^[a-z0-9_-]{1,100}$/i.test(item.id) && typeof item.name === "string"
  }).map(function(item) {
    var id = kind + ":" + item.id
    return { id: id, title: item.name, subtitle: kind === "quicklink" ? "Quicklink" : "Snippet",
      keywords: typeof item.keyword === "string" ? [item.keyword] : [],
      glyph: kind === "quicklink" ? "" : "", run: { legacyCommand: id }, rootSearch: { when: "searching" } }
  })
}

function parseVolumeQuery(query) {
  var m = /^(?:set\s+)?(?:volume|vol)\s*(?:to\s+)?(\d{1,3})\s*%?$/i.exec(String(query || "").trim())
  if (!m) return null
  var n = parseInt(m[1], 10)
  return n >= 0 && n <= 100 ? n : null
}

function volumeRow(query) {
  var n = parseVolumeQuery(query)
  if (n === null) return null
  return { id: "volume-set:" + n, type: "command", kind: "volume-set", title: "Set Volume to " + n + "%",
    subtitle: "Audio", glyph: "", rootSearch: { when: "searching" } }
}

function volumeFromId(id) {
  var m = /^volume-set:(\d{1,3})$/.exec(String(id || ""))
  if (!m) return null
  var n = parseInt(m[1], 10)
  return n <= 100 ? n : null
}

if (typeof module !== "undefined") module.exports = { builtins: builtins, library: library, volumeRow: volumeRow, volumeFromId: volumeFromId }
