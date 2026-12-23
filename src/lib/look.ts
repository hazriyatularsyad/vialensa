type Mix = readonly [brightness: number, contrast: number, saturate: number];

/** The live preview's CSS filter; applyLook gives the same colors on the saved photo. */
export const lookFilter = ([b, c, s]: Mix) => `brightness(${b}) contrast(${c}) saturate(${s})`;

export function applyLook(data: Uint8ClampedArray, [b, c, s]: Mix) {
  // Brightness and contrast work per channel, so one lookup table covers both.
  const tone = Uint8ClampedArray.from({ length: 256 }, (_, v) => (Math.min(v * b, 255) - 127.5) * c + 127.5);
  for (let i = 0; i < data.length; i += 4) {
    const red = tone[data[i]], green = tone[data[i + 1]], blue = tone[data[i + 2]];
    const grey = (0.213 * red + 0.715 * green + 0.072 * blue) * (1 - s);
    data[i] = grey + s * red;
    data[i + 1] = grey + s * green;
    data[i + 2] = grey + s * blue;
  }
}
