// Rows of one, two and three photos in a six-column grid. An unfinished last row is stretched to fill the width.
export function photoSpan(index: number, total: number) {
  const position = index % 6
  const [rowStart, rowSize] = position === 0 ? [0, 1] : position < 3 ? [1, 2] : [3, 3]
  return 6 / Math.min(rowSize, total - (index - position + rowStart))
}
