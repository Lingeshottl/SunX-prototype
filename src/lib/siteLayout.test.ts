import { expect, test } from 'vitest'
import { addCols, addRows, allPanels, cellAt, clampView, colName, countPanels, cropToPanels, deleteCols, deleteRows, fitLayout, HEAD_H, HEAD_W, MAX_SIDE, newGrid, serialsOf, setPanels, setSerial, setString, stringFill, stringsNote, stringsOf, turnPanels, withoutString, spanOf, W, H, zoomAt, type Grid } from './siteLayout'

const show = (g: Grid) => g.map((r) => r.map((c) => (c ? '#' : '.')).join(''))
const at = (r0: number, c0: number, r1 = r0, c1 = c0) => ({ r0, c0, r1, c1 })
const g = setPanels(newGrid(3, 3), at(0, 0, 1, 1), true)

test('column names run A to Z, then AA like a spreadsheet', () => {
  expect([0, 25, 26, 51, 52, 99].map(colName)).toEqual(['A', 'Z', 'AA', 'AZ', 'BA', 'CV'])
})

test('panels are added to and removed from a selection dragged in any direction', () => {
  expect(show(g)).toEqual(['##.', '##.', '...'])
  expect(show(setPanels(g, spanOf(at(1, 2, 0, 1)), false))).toEqual(['#..', '#..', '...'])
  expect([countPanels(g), allPanels(g, at(0, 0, 1, 1)), allPanels(g, at(0, 0, 0, 2))]).toEqual([4, true, false])
})

test('turning makes every panel in the selection horizontal, then vertical; empty cells stay empty', () => {
  const flat = turnPanels(g, at(0, 0, 0, 2))
  expect(flat[0]).toEqual([{ flat: true }, { flat: true }, null])
  expect(turnPanels(flat, at(0, 0, 1, 1)).flat().filter((p) => p?.flat)).toHaveLength(4) // mixed: all horizontal
  expect(turnPanels(flat, at(0, 0, 0, 1))[0]![0]!.flat).toBe(false)
})

test('a serial number goes to one panel, adds the panel if needed, and stays when the panel turns or more are added', () => {
  const s = setSerial(g, { r: 2, c: 2 }, 'LMP1')
  expect([countPanels(s), serialsOf(s)]).toEqual([5, ['LMP1']])
  expect(serialsOf(setPanels(turnPanels(s, at(2, 2)), at(0, 0, 2, 2), true))).toEqual(['LMP1'])
  expect(serialsOf(setSerial(s, { r: 2, c: 2 }, undefined))).toEqual([])
  expect(serialsOf(setPanels(s, at(2, 2), false))).toEqual([])
})

test('selected panels go in a string; empty cells stay empty, and the string stays when they turn, get a serial or more are added', () => {
  const s = setString(setString(g, at(0, 0, 0, 2), 2), at(1, 0), 1)
  expect(s.map((row) => row.map((p) => p && p.string))).toEqual([[2, 2, null], [1, undefined, null], [null, null, null]])
  expect([stringsOf(s), withoutString(s), stringsNote(s), stringsNote(g)]).toEqual([[1, 2], 1, ' · 2 strings, 1 not marked', ''])
  expect(stringsNote(setString(g, at(0, 0, 2, 2), 1))).toBe(' · 1 string')
  expect(setPanels(setSerial(turnPanels(s, at(0, 0)), { r: 0, c: 0 }, 'LMP1'), at(0, 0, 2, 2), true)[0]![0]).toEqual({ flat: true, serial: 'LMP1', string: 2 })
  expect(stringsOf(setString(s, at(0, 0, 2, 2), undefined))).toEqual([])
  expect([stringFill(), stringFill(5)]).toEqual([stringFill(1), stringFill(1)])
})

test('new rows and columns go after the selection, as many as are selected', () => {
  expect(show(addRows(g, at(0, 0)))).toEqual(['##.', '...', '##.', '...'])
  expect(show(addCols(g, at(0, 0, 0, 1)))).toEqual(['##...', '##...', '.....'])
  expect(addRows(newGrid(MAX_SIDE - 1, 1), at(0, 0, 5, 0))).toHaveLength(MAX_SIDE)
})

test('deleting takes the selected rows or columns, but never the last one', () => {
  expect([show(deleteRows(g, at(0, 0))), show(deleteCols(g, at(0, 0, 0, 1)))]).toEqual([['##.', '...'], ['.', '.', '.']])
  expect([show(deleteRows(g, at(0, 0, 2, 0))), show(deleteCols(g, at(0, 0, 0, 2)))]).toEqual([['...'], ['.', '.', '.']])
})

test('cropToPanels cuts the empty edges but keeps the gaps between panels', () => {
  expect(show(cropToPanels(setPanels(setPanels(newGrid(9, 9), at(2, 3), true), at(4, 5), true)))).toEqual(['#..', '...', '..#'])
  expect(cropToPanels(newGrid(2, 2))).toEqual([])
})

test('cellAt follows scroll and zoom; the headers are row or column -1; past the grid is null', () => {
  expect(cellAt(HEAD_W + 1, HEAD_H + 1, { x: 0, y: 0, z: 1 }, g)).toEqual({ r: 0, c: 0 })
  expect(cellAt(HEAD_W + 1, HEAD_H + 1, { x: W, y: 2 * H, z: 1 }, g)).toEqual({ r: 2, c: 1 })
  expect(cellAt(HEAD_W + W + 1, HEAD_H + 1, { x: 0, y: 0, z: 2 }, g)).toEqual({ r: 0, c: 0 })
  expect([cellAt(5, HEAD_H + 1, { x: 0, y: 0, z: 1 }, g), cellAt(5, 5, { x: 0, y: 0, z: 1 }, g)]).toEqual([{ r: 0, c: -1 }, { r: -1, c: -1 }])
  expect(cellAt(HEAD_W + 3 * W + 1, HEAD_H + 1, { x: 0, y: 0, z: 1 }, g)).toBeNull()
})

test('the view stays on the grid, and zooming keeps the point under the finger', () => {
  const big = newGrid(50, 50)
  expect(clampView({ x: -5, y: 1e9, z: 9 }, big, 300, 300)).toMatchObject({ x: 0, z: 2 })
  expect(clampView({ x: 1e9, y: 0, z: 1 }, newGrid(1, 1), 300, 300).x).toBe(0) // fits: nothing to scroll
  const v = { x: 500, y: 700, z: 1 }, p = { x: HEAD_W + 100, y: HEAD_H + 100 }
  expect(cellAt(p.x, p.y, zoomAt(v, 1.5, p.x, p.y), big)).toEqual(cellAt(p.x, p.y, v, big))
})

test('a saved layout is dropped once the numbers entered no longer fit it, and loses serials that were removed', () => {
  const l: Grid = [[{ string: 1, serial: 'A' }, { string: 2, serial: 'B' }]]
  expect(fitLayout(l, 2, undefined, ['A', 'B'])).toEqual(l)
  expect(fitLayout(l, 2, 2, ['A'])).toEqual([[{ string: 1, serial: 'A' }, { string: 2, serial: undefined }]])
  expect(fitLayout(l, 3, undefined, ['A', 'B'])).toBeUndefined()
  expect(fitLayout(l, 2, 1, ['A', 'B'])).toBeUndefined()
  expect(fitLayout([[{}, {}]], 2, 2, [])).toEqual([[{ serial: undefined }, { serial: undefined }]])
  expect(fitLayout(undefined, 2, 2, [])).toBeUndefined()
})
