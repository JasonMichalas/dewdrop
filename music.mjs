// Slipstream — one two-bar phrase at a time, in D major.
export function phrase(bar, racing, rate = 48000) {
  const beat = 0.39,
    unit = beat / 2,
    length = Math.round(rate * 4.75);
  let L = new Float32Array(length),
    R = new Float32Array(length),
    state = bar + 799;
  const pi = Math.PI,
    sin = Math.sin,
    exp = Math.exp;
  const random = () =>
    (state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296 - 0.5;
  function voice(offset, midi, kind, vol, span, pan = 0) {
    let hz = 440 * 2 ** ((midi - 69) / 12),
      pos = Math.round(offset * unit * rate),
      end = Math.min(length - pos, Math.floor(span * rate));
    let left = vol * Math.sqrt(0.5 - 0.5 * pan),
      right = vol * Math.sqrt(0.5 + 0.5 * pan),
      low = 0;
    for (let i = 0; i < end; i++) {
      let t = i / rate,
        x = t * 2 * pi * hz,
        y = 0,
        e = 1 - t / span;
      if (kind === "pick") {
        let b = 0.049 * exp(-48 * t);
        y =
          sin(x + b + 1.23 * sin(2 * x) * exp(-17 * t)) +
          0.24 * sin(x * 2.002) +
          0.137 * sin(3 * x) * exp(-7 * t);
        y *= exp(-4.3 * t) * (1 - exp(-590 * t)) * e;
      } else if (kind === "lead") {
        let a = x + 0.087 * sin(t * 34) + 0.65 * exp(-72 * t);
        y =
          (sin(a + 0.92 * exp(-8 * t) * sin(a * 2)) +
            0.28 * sin(2.003 * a) +
            0.17 * sin(a * 3.008) +
            0.17 * sin(0.995 * a)) *
          exp(-2.44 * t) *
          Math.min(1, e * 6) *
          (1 - exp(-149 * t));
      } else if (kind === "bass") {
        y =
          Math.tanh(
            1.34 * sin(x + 0.6 * exp(-56 * t)) +
              0.39 * sin(2 * x) +
              0.12 * sin(3 * x),
          ) *
          exp(-2.1 * t) *
          Math.min(1, e * 6) *
          (1 - exp(-310 * t));
      } else if (kind === "hat") {
        let n = random();
        low += 0.63 * (n - low);
        y = (n - low) * exp((-6 * t) / span);
      } else if (kind === "clap") {
        low += 0.35 * (random() - low);
        y =
          (low + sin(1196 * t) * 0.12 * exp(-38 * t)) *
          exp(-17 * t) *
          (t < 0.033 ? 0.54 + 0.46 * sin(t * 540) : 1);
      } else if (kind === "kick") {
        y =
          (sin(2 * pi * (47 * t + 1.91 * (1 - exp(-49 * t)))) +
            0.093 * random() * exp(-76 * t)) *
          exp(-10 * t);
      }
      L[pos + i] += left * y;
      R[pos + i] += right * y;
      if (kind === "lead" || kind === "pick") {
        let j = pos + i + Math.round(0.2925 * rate);
        if (j < length) {
          L[j] += right * y * 0.19;
          R[j] += left * y * 0.19;
        }
        j += Math.round(0.2925 * rate);
        if (j < length) {
          L[j] += left * y * 0.088;
          R[j] += right * y * 0.088;
        }
      }
    }
  }
  const phase = bar % 4,
    root = [38, 33, 35, 31][phase],
    chord = [
      [62, 66, 69, 76],
      [61, 64, 69, 71],
      [59, 62, 66, 73],
      [59, 62, 67, 69],
    ][phase];
  const hooks = [
    [
      [0, 69, 2],
      [3, 74, 1],
      [4, 76, 1.5],
      [6, 78, 3],
      [10, 76, 1],
      [11, 74, 1.5],
      [14, 69, 1],
    ],
    [
      [0, 73, 3],
      [4, 71, 1],
      [6, 69, 2.4],
      [9, 64, 1],
      [11, 69, 1.3],
      [13, 71, 2],
    ],
    [
      [0, 74, 1.4],
      [2, 73, 1],
      [4, 71, 2],
      [7, 66, 2],
      [10, 71, 1],
      [11, 74, 1.4],
      [14, 78, 1.5],
    ],
    [
      [0, 76, 3],
      [4, 74, 1.5],
      [6, 71, 1.6],
      [9, 69, 1],
      [11, 67, 1.5],
      [14, 69, 1.8],
    ],
    [
      [0, 78, 1],
      [2, 81, 1.8],
      [5, 78, 1],
      [7, 76, 1],
      [8, 74, 3],
      [13, 69, 1.5],
    ],
    [
      [0, 76, 1],
      [2, 78, 1],
      [3, 76, 1],
      [5, 73, 2],
      [8, 69, 2.4],
      [11, 73, 1.4],
      [14, 76, 1.2],
    ],
    [
      [0, 74, 3],
      [4, 71, 1],
      [5, 73, 1],
      [7, 74, 1.8],
      [9, 78, 2.5],
      [13, 76, 1.6],
    ],
    [
      [0, 74, 2],
      [4, 71, 1.6],
      [7, 69, 1.5],
      [10, 67, 1],
      [11, 69, 1.6],
      [14, 73, 1.4],
    ],
  ];
  let intro = bar === 0,
    breakdown = racing
      ? bar === 5 || bar === 10
      : bar % 12 === 2 || bar % 12 === 3 || bar % 12 === 10;
  if (!intro) {
    for (let k of racing ? [0, 3, 6, 8, 11, 14] : [0, 6, 8, 14]) {
      voice(
        k,
        root + (k === 6 ? 12 : k === 14 ? 7 : 0),
        "bass",
        racing ? 0.102 : 0.063,
        k === 0 ? 0.45 : 0.31,
      );
    }
    if (!breakdown) {
      for (let k of racing ? [0, 4, 7, 8, 12] : [0, 8])
        voice(k, 0, "kick", racing ? 0.137 : 0.078, 0.49);
      for (let k of [4, 12])
        voice(k, 0, "clap", racing ? 0.21 : 0.105, 0.31, -0.09);
      for (let j = 0; j < 16; j++)
        if (racing || j % 2)
          voice(
            j + 0.037 * (j % 2),
            0,
            "hat",
            j % 2 ? 0.105 : 0.043,
            j % 4 === 3 ? 0.24 : 0.119,
            j % 4 === 1 ? 0.44 : -0.44,
          );
    }
  }
  for (let k of racing ? [1, 5, 7, 9, 13] : [3, 7, 11, 15]) {
    for (let j = 0; j < 3; j++)
      voice(
        k + 0.058 * j,
        chord[j],
        "pick",
        racing ? 0.044 : 0.033,
        0.32 + 0.11 * j,
        (j - 1) * 0.52,
      );
  }
  if (!breakdown || !racing) {
    let motif = hooks[(racing ? bar : bar + 4) % 8];
    motif.forEach(([at, m, len], i) => {
      if (!racing && (i % 2 === 1 || bar % 8 === 3)) return;
      voice(
        at,
        m - (racing ? 0 : 12),
        racing ? "lead" : "pick",
        racing ? (intro ? 0.064 : 0.082) : 0.089,
        unit * len * (racing ? 1.09 : 2.4),
        0.15 * sin(i),
      );
    });
  }
  if (racing && bar === 10)
    for (let [i, n] of [62, 69, 74, 78, 81].entries())
      voice(10.8 + i * 0.56, n, "pick", 0.103, 0.94, i * 0.18 - 0.36);
  return [L, R];
}
