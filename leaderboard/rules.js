const hazards = [
  [7, 1],
  [13.4, 0],
  [18, -1],
  [22, 0],
  [28, 1],
  [33.5, -1],
  [39, 1],
  [43, 0],
  [47.6, -1],
  [51, 0],
  [55.2, 1],
  [59, 0],
  [63, -1],
  [66, 0],
  [71, 1],
  [76, 0],
];
const course = [
  [5, -1.12],
  [11, 1.22, true],
  [16, -1.09],
  [23, 1.18],
  [30, -1.05],
  [36, 1.15],
  [41, -1.08],
  [49, 1.11],
  [53.5, -1.2, true],
  [61, 1.11, true],
  [68, -1.1],
  [73, 1.14],
];
export const names = [
  "COBALT",
  "VAPOR",
  "NICKEL",
  "KRAKEN",
  "DRIFT",
  "COBRA",
  "ONYX",
  "KESTREL",
  "ASPHALT",
  "DELTA",
  "NITRO",
  "CHROME",
];
const { abs, min, max, sin } = Math,
  clamp = (n, a, b) => min(b, max(n, a)),
  S = () => 0,
  note = () => {};
export function verify({ events, frames }) {
  if (
    !Array.isArray(events) ||
    !Number.isInteger(frames) ||
    frames > 36000 ||
    frames < 1100 ||
    events.length > 12000
  )
    return null;
  let last = -1;
  for (let e of events) {
    if (
      !Array.isArray(e) ||
      e.length !== 2 ||
      !e.every(Number.isInteger) ||
      e[0] <= last ||
      e[0] >= frames ||
      e[1] < 0 ||
      e[1] > 127
    )
      return null;
    last = e[0];
  }
  const trial = true,
    units = hazards.map(([q, d]) => ({ q, d })),
    stamps = course.map(([q, x, jump]) => ({ q, x, jump })),
    targets = [20, 57, 75],
    bloom = [];
  let u = 0,
    s = 0,
    speed = 0,
    pace = 0,
    index = 0,
    level = 0,
    climb = 0,
    boost = 0,
    hits = 0,
    stunned = 0,
    flash = 0,
    grab = false,
    climbing = false,
    orb = 2.52,
    offset = 0,
    sailing = false,
    board = 0,
    apex = false,
    arrive = -1,
    jumpY = 0,
    velocityY = 0,
    spinning = -1,
    medals = 0,
    landing = false,
    time = 0,
    useUntil = -1,
    hopUntil = -1,
    button = 0,
    cursor = 0;
  for (let i = 0; i < frames; i++) {
    const dt = 1 / 60,
      t = (time += dt);
    if (events[cursor]?.[0] === i) button = events[cursor++][1];
    const K = {
      w: button & 1,
      s: button & 2,
      a: button & 4,
      d: button & 8,
      shift: button & 16,
      " ": button & 32,
      e: button & 64,
    };

    let dx = +!!K.d - !!K.a,
      dz = +!!K.w - !!K.s;
    let move = trial
      ? boost > time
        ? 4.13
        : K.shift
          ? 3.29
          : 2.55
      : K.shift
        ? 2.84
        : 1.36;
    if (trial && t < stunned) dz = 0;
    speed += (dz * move - speed) * 0.153;
    pace += (dx * move - pace) * 0.17;
    let old = s,
      oldU = u,
      prev = climb;
    let msg = "",
      act = K.e || t < useUntil;
    if (t > 3.64 && !landing) {
      landing = true;
      note(420, 0.431, 0.239, "sine", 0, 0, 1190);
      note(3200, 1.45, 0.37, "noise", 0, 0, 352);
      note(179, 0.55, 0.13, "sine", 0, 0.081, 590);
    }
    if (!climbing) {
      u = clamp(u + pace * dt, -1.69, 1.69);
      if (!dx && dz) u *= trial ? 0.997 : 0.983;
      if (s > 75) u *= 0.94;
      s = clamp(s + speed * dt, 0, 78);
      if (!index && t < 3.9) s = 0;
      if (index === 2 && spinning < 0) {
        s = min(s, 66.54);
        if (s > 64) {
          msg = "E  ·  Wind the watch";
          if (act) {
            spinning = t;
            note(956, 0.81, 0.21, "triangle");
            note(760, 1, 0.17, "noise");
            orb = 70;
          }
        }
      }
      if (index < 3 && (index !== 2 || spinning >= 0)) {
        if (!grab) {
          s = min(s, orb - 2.37);
          if (s > orb - 3.98 && t > 3.9 && (index !== 2 || t - spinning > 1)) {
            msg = "E  ·  Roll the dew";
            if (act) grab = true;
          }
        }
        if (grab) {
          orb = max(orb, s + 2.42);
          offset += (u - offset) * 0.08;
          if (orb >= targets[index]) {
            bloom[index] = t;
            index++;
            grab = false;
            offset = 0;
            orb = index === 1 ? 47 : 70;
            for (let k = 0; k < 5; k++)
              note(
                [523, 659, 784, 1046, 1318][k],
                2,
                0.12,
                "sine",
                -0.46 + 0.22 * k,
                k * 0.122,
              );
          }
        }
      }
      if (index >= 1 && !sailing && old < 26) {
        s = min(s, 25.79);
        if (s > 25.4) {
          msg = "E  ·  Board the leaf";
          if (act && s > 25.4) {
            sailing = true;
            board = t;
            note(1240, 1.2, 0.176, "noise");
          }
        }
      }
      if (sailing) {
        s = max(s, 25.4);
        if (s >= 45.26) {
          sailing = false;
        }
      }
      if (index >= 1) s = max(s, old >= 45.26 ? 45.26 : 0);
      if (index === 3 && s >= 77.91) {
        msg = "E  ·  Climb the sunflower";
        if (act) {
          climbing = true;
          s = 78;
          u = 0;
        }
      }
    }
    if (climbing) {
      if (apex && trial) speed = 0;
      if (apex && !trial && speed < -0.15) {
        apex = false;
        arrive = -1;
      }
      climb = clamp(climb + (speed * dt) / 1.49, 0, 13);
      level = 1.76 * climb + 0.43 * S(11, 13, climb);
      if (climb >= 13 && !apex) {
        apex = true;
        arrive = t;
        for (let i = 0; i < 7; i++)
          note(
            293.66 * 2 ** ([0, 4, 7, 9, 12, 16, 19][i] / 12),
            3,
            0.14,
            "sine",
            0,
            0.18 * i,
          );
      }
    }

    if ((K[" "] || t < hopUntil) && jumpY <= 0 && !climbing) {
      hopUntil = -1;
      velocityY = 4.63;
      note(353, 0.21, 0.066, "sine", 0, 0, 728);
    }
    velocityY -= dt * 12.23;
    jumpY += velocityY * dt;
    if (jumpY < 0) {
      if (velocityY < -2) note(1314, 0.31, 0.16, "noise");
      jumpY = velocityY = 0;
    }
    if (trial && !apex) {
      for (let m of units) {
        if (
          !m.hit &&
          old < m.q &&
          s >= m.q &&
          jumpY < 0.57 &&
          (!m.d || abs(u - m.d * (1 + 0.297 * sin(time * 2.2 + m.q))) < 1.38)
        ) {
          m.hit = true;
          hits++;
          stunned = t + 0.64;
          flash = t + 0.98;
          speed *= 0.04;
          boost = 0;
          note(121, 0.45, 0.21, "triangle", 0, 0, 33);
          note(840, 0.39, 0.33, "noise", 0, 0, 236);
        }
      }
    }

    for (let m of stamps) {
      let { q, x, jump } = m;
      if (
        !m.taken &&
        abs(s - q) < 0.59 &&
        abs(u - x) < 0.59 &&
        (!jump || jumpY > 0.45)
      ) {
        m.taken = true;
        medals++;
        boost = time + 1.15;
      }
    }
    if (apex)
      return i === frames - 1
        ? {
            score: Math.round((arrive - 3.9 - medals * 1.5 + hits * 2) * 1000),
            seals: medals,
          }
        : null;
  }
  return null;
}
