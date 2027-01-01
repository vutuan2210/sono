// Công cụ dùng chung cho test domain. Không phải file test (không có đuôi .test.ts).

/** Bộ sinh số giả ngẫu nhiên có seed (mulberry32): cùng seed thì luôn ra cùng dãy số, nên test lặp lại được. */
export function makeRng(seed: number) {
  let a = seed >>> 0;
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    /** Số nguyên trong [min, max]. */
    int: (min: number, max: number) => min + Math.floor(next() * (max - min + 1)),
    pick: <T>(arr: T[]) => arr[Math.floor(next() * arr.length)],
    shuffle: <T>(arr: T[]) => {
      const out = [...arr];
      for (let i = out.length - 1; i > 0; i--) {
        const j = Math.floor(next() * (i + 1));
        [out[i], out[j]] = [out[j], out[i]];
      }
      return out;
    },
  };
}

export type Rng = ReturnType<typeof makeRng>;

export const USERS = ["u1", "u2", "u3", "u4", "u5", "u6", "u7", "u8", "u9"];

/** Chọn ngẫu nhiên n người (n từ 1 tới max) từ danh sách USERS. */
export function randomGroup(rng: Rng, max = 8): string[] {
  return rng.shuffle(USERS).slice(0, rng.int(1, max));
}

/** Tách 10.000 bp thành n phần dương ngẫu nhiên. */
export function randomBasisPoints(rng: Rng, n: number): number[] {
  const cuts = new Set<number>();
  while (cuts.size < n - 1) cuts.add(rng.int(1, 9999));
  const points = [0, ...[...cuts].sort((a, b) => a - b), 10_000];
  return points.slice(1).map((p, i) => p - points[i]);
}
