import { describe, expect, it } from 'vitest'
import { fileError, fileSize } from './files'

describe('fileError', () => {
  it('accepts PDF, JPG and PNG up to 10 MB', () => {
    expect(fileError('bill.PDF', 1000)).toBeNull()
    expect(fileError('roof.jpeg', 10 * 1024 * 1024)).toBeNull()
  })
  it('rejects other types, oversize and empty files', () => {
    expect(fileError('setup.exe', 1000)).toMatch(/PDF, JPG and PNG/)
    expect(fileError('noext', 1000)).toMatch(/PDF, JPG and PNG/)
    expect(fileError('big.png', 10 * 1024 * 1024 + 1)).toMatch(/10 MB/)
    expect(fileError('empty.pdf', 0)).toMatch(/empty/)
  })
})

it('fileSize', () => {
  expect(fileSize(500)).toBe('1 KB')
  expect(fileSize(2.5 * 1024 * 1024)).toBe('2.5 MB')
})
