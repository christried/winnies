// The Size group's tiles (spec #807 stories 9 to 12, #827): the width's Narrow, Normal and Wide and the size's S, M, L
// and XL stand on values of their sliders. A tile is marked exactly when its slider stands on it, and none otherwise.

/**
 * The tile a value stands on.
 * @param presets the tiles and their values
 * @param value the width in px or the size in percent
 * @returns the tile's key, or undefined between the tiles
 */
export function tileAt<Tile extends string>(presets: Readonly<Record<Tile, number>>, value: number): Tile | undefined {
  return (Object.keys(presets) as Tile[]).find(tile => presets[tile] === value);
}
