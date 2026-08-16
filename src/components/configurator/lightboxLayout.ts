export interface StackLayoutPanel {
  width: number;
  height: number;
  depth: number;
}

export function getStackLayout(panels: StackLayoutPanel[]) {
  if (panels.length === 0) {
    return {
      heights: [],
      positions: [],
      totalHeight: 0,
      minY: 0,
      maxY: 0,
      centerY: 0,
      offsets: [],
      minX: 0,
      maxX: 0,
      maxWidth: 0,
      centerX: 0,
    };
  }
  const heights = panels.map(({ height }) => height);
  const positions: number[] = [];
  let nextBottom = 0;
  for (let index = panels.length - 1; index >= 0; index -= 1) {
    const height = heights[index] ?? 0;
    positions[index] = nextBottom + height / 2;
    nextBottom += height;
  }
  const totalHeight = nextBottom;
  const maxWidth = Math.max(...panels.map(({ width }) => width), 0);
  return {
    heights,
    positions,
    totalHeight,
    minY: 0,
    maxY: totalHeight,
    centerY: totalHeight / 2,
    offsets: panels.map(() => 0),
    minX: -maxWidth / 2,
    maxX: maxWidth / 2,
    maxWidth,
    centerX: 0,
  };
}
