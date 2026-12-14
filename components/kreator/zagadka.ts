/**
 * Ochrona formularza przed botami bez obrazków i bez obcych skryptów: baza daje jednorazowy bilet, a przeglądarka
 * musi znaleźć najmniejszą liczbę n, dla której sha256(bilet:n) zaczyna się od 18 zer. Dla jednej osoby to chwila
 * liczenia w tle, a dla kogoś, kto wysyła tysiące wiadomości - godziny. Sprawdza to funkcja zapytaj_o_wycene() w bazie.
 */

const K = Uint32Array.from(
  (
    "428a2f98 71374491 b5c0fbcf e9b5dba5 3956c25b 59f111f1 923f82a4 ab1c5ed5 d807aa98 12835b01 243185be 550c7dc3 72be5d74 80deb1fe " +
    "9bdc06a7 c19bf174 e49b69c1 efbe4786 0fc19dc6 240ca1cc 2de92c6f 4a7484aa 5cb0a9dc 76f988da 983e5152 a831c66d b00327c8 bf597fc7 " +
    "c6e00bf3 d5a79147 06ca6351 14292967 27b70a85 2e1b2138 4d2c6dfc 53380d13 650a7354 766a0abb 81c2c92e 92722c85 a2bfe8a1 a81a664b " +
    "c24b8b70 c76c51a3 d192e819 d6990624 f40e3585 106aa070 19a4c116 1e376c08 2748774c 34b0bcb5 391c0cb3 4ed8aa4a 5b9cca4f 682e6ff3 " +
    "748f82ee 78a5636f 84c87814 8cc70208 90befffa a4506ceb bef9a3f7 c67178f2"
  )
    .split(" ")
    .map((x) => parseInt(x, 16)),
);
const START = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19];
const W = new Uint32Array(64);

/** Jeden blok (64 bajty od miejsca `od`) dokłada się do stanu `h`. */
function blok(h: Uint32Array, dane: Uint8Array, od: number) {
  for (let i = 0; i < 16; i++, od += 4) W[i] = (dane[od] << 24) | (dane[od + 1] << 16) | (dane[od + 2] << 8) | dane[od + 3];
  for (let i = 16; i < 64; i++) {
    const [x, y] = [W[i - 15], W[i - 2]];
    const s0 = ((x >>> 7) | (x << 25)) ^ ((x >>> 18) | (x << 14)) ^ (x >>> 3);
    const s1 = ((y >>> 17) | (y << 15)) ^ ((y >>> 19) | (y << 13)) ^ (y >>> 10);
    W[i] = W[i - 16] + s0 + W[i - 7] + s1;
  }
  let a = h[0] | 0;
  let b = h[1] | 0;
  let c = h[2] | 0;
  let d = h[3] | 0;
  let e = h[4] | 0;
  let f = h[5] | 0;
  let g = h[6] | 0;
  let j = h[7] | 0;
  for (let i = 0; i < 64; i++) {
    const s1 = ((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7));
    const t1 = (j + s1 + ((e & f) ^ (~e & g)) + K[i] + W[i]) | 0;
    const s0 = ((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10));
    const t2 = (s0 + ((a & b) ^ (a & c) ^ (b & c))) | 0;
    j = g;
    g = f;
    f = e;
    e = (d + t1) | 0;
    d = c;
    c = b;
    b = a;
    a = (t1 + t2) | 0;
  }
  h[0] += a;
  h[1] += b;
  h[2] += c;
  h[3] += d;
  h[4] += e;
  h[5] += f;
  h[6] += g;
  h[7] += j;
}

/** Liczy w małych kawałkach, żeby strona cały czas reagowała. */
export async function rozwiaz(bilet: string): Promise<number> {
  const poczatek = new TextEncoder().encode(`${bilet}:`);
  // pełne bloki na początku są zawsze takie same, więc liczę je raz
  const pelne = poczatek.length - (poczatek.length % 64);
  const stan = Uint32Array.from(START);
  for (let i = 0; i < pelne; i += 64) blok(stan, poczatek, i);
  const reszta = poczatek.length - pelne;
  const bufor = new Uint8Array(128);
  const h = new Uint32Array(8);
  for (let n = 0; ; ) {
    const koniec = performance.now() + 14;
    do {
      for (let i = 0; i < 64; i++, n++) {
        const cyfry = String(n);
        const dl = reszta + cyfry.length;
        const rozmiar = dl + 9 > 64 ? 128 : 64;
        bufor.fill(0);
        bufor.set(poczatek.subarray(pelne));
        for (let k = 0; k < cyfry.length; k++) bufor[reszta + k] = cyfry.charCodeAt(k);
        bufor[dl] = 0x80;
        const bity = (pelne + dl) * 8;
        bufor[rozmiar - 2] = bity >> 8;
        bufor[rozmiar - 1] = bity & 255;
        h.set(stan);
        blok(h, bufor, 0);
        if (rozmiar > 64) blok(h, bufor, 64);
        if (h[0] < 2 ** 14) return n;
      }
    } while (performance.now() < koniec);
    await new Promise((r) => setTimeout(r));
  }
}
