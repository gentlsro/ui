import type { IProgressBarProps } from '../types/progress-bar-props.type'
import { describe, expect, expectTypeOf, it } from 'vitest'
import {
  formatProgressBarPercent,
  getProgressBarSegmentFills,
  resolveProgressBarColor,
  resolveProgressBarValues,
} from './progress-bar-values'

describe('progress bar values', () => {
  it('normalises the value between min and max and clamps it', () => {
    expect(resolveProgressBarValues({ progress: 2, max: 5 })).toMatchObject({
      value: 2,
      percent: 40,
      min: 0,
      max: 5,
      status: 'progressing',
    })
    expect(resolveProgressBarValues({ progress: 150 })).toMatchObject({ value: 100, percent: 100, status: 'complete' })
    expect(resolveProgressBarValues({ progress: -5, min: 10, max: 20 })).toMatchObject({ value: 10, percent: 0 })
  })

  it('reads a missing or invalid value as min, and null as indeterminate', () => {
    expect(resolveProgressBarValues({})).toMatchObject({ value: 0, percent: 0, status: 'progressing' })
    expect(resolveProgressBarValues({ progress: Number.NaN, min: 3 })).toMatchObject({ value: 3, percent: 0 })
    expect(resolveProgressBarValues({ progress: null })).toMatchObject({
      value: null,
      percent: null,
      indeterminate: true,
      status: 'indeterminate',
    })
    expect(resolveProgressBarValues({ progress: 40, indeterminate: true }).value).toBeNull()
  })

  it('treats an empty range as done once the value reaches it', () => {
    expect(resolveProgressBarValues({ progress: 5, min: 5, max: 5 })).toMatchObject({ percent: 100, status: 'complete' })
    expect(resolveProgressBarValues({ progress: 5, min: 10, max: 2 })).toMatchObject({ value: 10, max: 10 })
  })

  it('keeps the buffer on the same scale and never below the value', () => {
    expect(resolveProgressBarValues({ progress: 1, max: 4, buffer: 3 }).bufferPercent).toBe(75)
    expect(resolveProgressBarValues({ progress: 60, buffer: 20 }).bufferPercent).toBe(60)
    expect(resolveProgressBarValues({ progress: 60 }).bufferPercent).toBeNull()
  })
})

describe('progress bar colour thresholds', () => {
  const thresholds = { warning: 80, negative: 95 }

  it('takes the colour of the highest threshold reached', () => {
    expect(resolveProgressBarColor('primary', { value: 50, thresholds })).toBe('primary')
    expect(resolveProgressBarColor('primary', { value: 80, thresholds })).toBe('warning')
    expect(resolveProgressBarColor('primary', { value: 99, thresholds })).toBe('negative')
    expect(resolveProgressBarColor('primary', { value: 99, thresholds: { negative: 95, warning: 80 } })).toBe('negative')
  })

  it('keeps the colour while indeterminate', () => {
    expect(resolveProgressBarColor('info', { value: null, thresholds })).toBe('info')
  })
})

describe('progress bar segments and text', () => {
  it('fills segments in turn', () => {
    expect(getProgressBarSegmentFills(50, 4)).toEqual([100, 100, 0, 0])
    expect(getProgressBarSegmentFills(30, 4)).toEqual([100, 20, 0, 0])
    expect(getProgressBarSegmentFills(null, 3)).toEqual([0, 0, 0])
  })

  it('splits the buffer across segments on the same scale as the value', () => {
    const { percent, bufferPercent } = resolveProgressBarValues({ progress: 1, max: 5, buffer: 3.5 })

    expect(getProgressBarSegmentFills(percent, 5)).toEqual([100, 0, 0, 0, 0])
    expect(getProgressBarSegmentFills(bufferPercent, 5)).toEqual([100, 100, 100, 50, 0])
  })

  it('accepts a label formatter written for the pre-3.0 contract', () => {
    const legacy = (progress?: number) => `${progress ?? 0}%`

    expectTypeOf({ label: legacy }).toExtend<IProgressBarProps>()
  })

  it('formats the percent in the locale', () => {
    expect(formatProgressBarPercent(75, 'en-US')).toBe('75%')
    expect(formatProgressBarPercent(40.4, 'cs-CZ')).toBe('40 %')
  })
})
