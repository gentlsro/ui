/** Numeric observations or a server summary of the same unpaged result. */
export type ITableRangeData = readonly number[] | {
  min: number
  max: number
  count?: number
  /** Ordered, non-overlapping intervals. Gaps are empty. */
  histogram?: readonly { from: number, to: number, count: number }[]
}
