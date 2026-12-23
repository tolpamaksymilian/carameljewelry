import OBRYSY from "@/config/kreator-3d.json";
import { ZAWIESZKA, ZWIS_MM } from "./koraliki";
import {
  BLAT_FS, CIEN_FS, CIEN_ZAWIESZKI_FS, DRUT_FS, DRUT_VS, KORALIK_FS, KORALIK_VS, OBIEKTYW_FS, PELNY_VS, ROZMYCIE_FS, WZOR_FS, ZAWIESZKA_FS, ZAWIESZKA_VS,
} from "./studio-shadery";
import { jednostka, krzyzowo, LICZB, METAL_ZAWIESZEK, plus, type Uklad3D, type V3 } from "./studio-uklad";

/** Silnik widoku „Studio 3D”: WebGL2 bez bibliotek. Rysuje na własnym płótnie, które studio.ts przenosi na ekran. */

export type Mat4 = Float32Array;
export type Nastroj = "dzien" | "zlota" | "wieczor";

export type Klatka = {
  w: number;
  h: number;
  oko: V3;
  cel: V3;
  /** pole widzenia w pionie (radiany) i przesunięcie środka kadru w górę (ułamek połowy wysokości) */
  pole: number;
  wGore: number;
  /** przesunięcie środka kadru w prawo (ułamek połowy szerokości) */
  wBok: number;
  model: Mat4;
  zawieszki: { model: Mat4; skala: number }[];
  nastroj: Nastroj;
  /** 0 - wszystko ostre */
  przeslona: number;
  czas: number;
  /** od kiedy widać nić i zapięcie */
  odKiedy: number;
  /** mniej pracy dla karty graficznej */
  oszczednie: boolean;
  /** zdjęcie do zapisania: bez oszczędzania */
  dokladnie: boolean;
};

const mnoz = (a: Mat4, b: Mat4): Mat4 => {
  const c = new Float32Array(16);
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) for (let k = 0; k < 4; k++) c[i * 4 + j] += b[i * 4 + k] * a[k * 4 + j];
  return c;
};
/** Osie x, y, z i początek układu. */
export const zOsi = (x: V3, y: V3, z: V3, p: V3): Mat4 => new Float32Array([...x, 0, ...y, 0, ...z, 0, ...p, 1]);
function widokZ(oko: V3, cel: V3, gora: V3): Mat4 {
  const z = jednostka(plus(oko, cel, -1));
  const x = jednostka(krzyzowo(gora, z));
  const y = krzyzowo(z, x);
  const il = (a: V3) => -(a[0] * oko[0] + a[1] * oko[1] + a[2] * oko[2]);
  return new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, il(x), il(y), il(z), 1]);
}
function odwroc(m: Mat4): Mat4 {
  // Gauss-Jordan; macierz kamery zawsze da się odwrócić
  const a = Array.from({ length: 4 }, (_, w) => [m[w], m[w + 4], m[w + 8], m[w + 12], ...[0, 1, 2, 3].map((k) => (k === w ? 1 : 0))]);
  for (let i = 0; i < 4; i++) {
    const p = a.slice(i).reduce((n, r, j) => (Math.abs(r[i]) > Math.abs(a[n][i]) ? i + j : n), i);
    [a[i], a[p]] = [a[p], a[i]];
    const d = a[i][i] || 1e-12;
    a[i] = a[i].map((v) => v / d);
    for (let w = 0; w < 4; w++) if (w !== i) a[w] = a[w].map((v, k) => v - a[w][i] * a[i][k]);
  }
  return new Float32Array([0, 1, 2, 3].flatMap((k) => a.map((r) => r[4 + k])));
}

/** Kamera klatki: macierz i jej odwrotność, wspólne dla rysowania i wskazywania koralików. */
export function kamera({ oko, cel, pole, w, h, wGore, wBok }: Pick<Klatka, "oko" | "cel" | "pole" | "w" | "h" | "wGore" | "wBok">) {
  const patrz = jednostka(plus(cel, oko, -1));
  // przy patrzeniu prosto z góry „góra” kadru to tył stołu
  const gora: V3 = Math.abs(patrz[2]) > 0.9995 ? [0, 1, 0] : [0, 0, 1];
  const f = 1 / Math.tan(pole / 2);
  const d = Math.hypot(...plus(cel, oko, -1));
  const [n, dal] = [Math.max(1, d * 0.04), d * 14 + 2000];
  const rzut = new Float32Array([(f * h) / w, 0, 0, 0, 0, f, 0, 0, -wBok, -wGore, (dal + n) / (n - dal), -1, 0, 0, (2 * dal * n) / (n - dal), 0]);
  return { patrz, macierz: mnoz(rzut, widokZ(oko, cel, gora)) };
}

const SWIATLA: Record<Nastroj, { slonce: V3; klucz: V3; niebo: V3; bok: V3; ziemia: V3; kontra: V3; ekspozycja: number; wzor: number; kafelek: number; polysk: number }> = {
  dzien: {
    slonce: [-0.5, 0.38, 0.78], klucz: [2.5, 2.38, 2.2], niebo: [0.62, 0.62, 0.62], bok: [0.4, 0.37, 0.34], ziemia: [0.34, 0.3, 0.26],
    kontra: [0.9, 0.82, 0.72], ekspozycja: 0.62, wzor: 0, kafelek: 330, polysk: 0.9,
  },
  zlota: {
    slonce: [-0.72, 0.42, 0.44], klucz: [4.6, 2.9, 1.45], niebo: [0.36, 0.38, 0.46], bok: [0.4, 0.3, 0.23], ziemia: [0.42, 0.28, 0.17],
    kontra: [0.55, 0.42, 0.34], ekspozycja: 0.62, wzor: 1, kafelek: 46, polysk: 0,
  },
  wieczor: {
    slonce: [-0.38, 0.5, 0.78], klucz: [3.1, 1.95, 1.05], niebo: [0.14, 0.09, 0.07], bok: [0.12, 0.07, 0.05], ziemia: [0.05, 0.026, 0.016],
    kontra: [1.6, 0.8, 0.42], ekspozycja: 0.95, wzor: 2, kafelek: 420, polysk: 0.75,
  },
};

const CIENI = 2048;
const STYK = 256;
const KAFELEK = 192;
const KOLUMN = 12;

type Program = { p: WebGLProgram; u: (nazwa: string) => WebGLUniformLocation | null };
type Bufor = { vao: WebGLVertexArrayObject; dane: WebGLBuffer; ile: number };
type Zdjecie = { kolor: WebGLTexture; wysokosc: WebGLTexture };

export class Silnik {
  readonly plotno: HTMLCanvasElement;
  private gl: WebGL2RenderingContext;
  private programy: Record<"koralik" | "koralikC" | "drut" | "drutC" | "zawieszka" | "zawieszkaC" | "blat" | "rozmycie" | "obiektyw" | "wzor", Program>;
  private siatki: { gesta: Siatka; rzadka: Siatka };
  private duze: Bufor;
  private male: Bufor;
  private druty: Bufor;
  private kolka = new Map<string, Bufor>();
  private blaszka: { vao: WebGLVertexArrayObject; ile: number };
  private pusty: WebGLVertexArrayObject;
  private obrysy: WebGLTexture;
  private warstw: number;
  private kamienie: WebGLTexture | null = null;
  private zdjecia = new Map<string, Zdjecie | "czeka">();
  private wzory = new Map<number, WebGLTexture>();
  private cien: { fbo: WebGLFramebuffer; tex: WebGLTexture };
  private styk: { fbo: WebGLFramebuffer; tex: WebGLTexture };
  private cele: Cele | null = null;
  private polowki: boolean;
  private uklad: Uklad3D | null = null;
  /** po utracie karty graficznej (np. po długim uśpieniu telefonu) silnik trzeba zbudować od nowa */
  zepsuty = false;

  constructor(private gdyWczyta: () => void) {
    this.plotno = document.createElement("canvas");
    const gl = this.plotno.getContext("webgl2", { alpha: false, antialias: false, depth: false, powerPreference: "high-performance" });
    if (!gl) throw new Error("brak WebGL2");
    this.gl = gl;
    this.plotno.addEventListener("webglcontextlost", () => {
      this.zepsuty = true;
      this.gdyWczyta();
    });
    // jasne punkty zostają jaśniejsze od bieli, więc rozmyte lampki naprawdę świecą
    this.polowki = !!gl.getExtension("EXT_color_buffer_float") || !!gl.getExtension("EXT_color_buffer_half_float");
    gl.getExtension("OES_texture_float_linear");
    this.programy = {
      koralik: this.program(KORALIK_VS, KORALIK_FS),
      koralikC: this.program(KORALIK_VS, CIEN_FS),
      drut: this.program(DRUT_VS, DRUT_FS),
      drutC: this.program(DRUT_VS, CIEN_FS),
      zawieszka: this.program(ZAWIESZKA_VS, ZAWIESZKA_FS),
      zawieszkaC: this.program(ZAWIESZKA_VS, CIEN_ZAWIESZKI_FS),
      blat: this.program(PELNY_VS, BLAT_FS),
      rozmycie: this.program(PELNY_VS, ROZMYCIE_FS),
      obiektyw: this.program(PELNY_VS, OBIEKTYW_FS),
      wzor: this.program(PELNY_VS, WZOR_FS),
    };
    const bledy = this.bledy();
    if (bledy.length) {
      console.error(bledy.join("\n"));
      throw new Error("shadery");
    }
    this.siatki = { gesta: this.siatka(44, 40), rzadka: this.siatka(14, 20) };
    this.duze = this.instancje(this.siatki.gesta);
    this.male = this.instancje(this.siatki.rzadka);
    this.druty = this.wierzcholki();
    this.blaszka = this.zrobBlaszke(112);
    this.pusty = gl.createVertexArray();

    const wiersze = Object.values(OBRYSY as Record<string, { od: number; obrys: string[] }>);
    this.warstw = Math.max(...wiersze.map((o) => o.od + Math.max(1, o.obrys.length))) + 16;
    const obrys = new Uint8Array(48 * this.warstw).fill(165);
    for (const { od, obrys: o } of wiersze)
      o.forEach((tekst, i) => {
        for (let k = 0; k < 48; k++) obrys[(od + i) * 48 + k] = Number(tekst.slice(k * 2, k * 2 + 2)) * 2.5;
      });
    this.obrysy = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, this.obrysy);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, 48, this.warstw, 0, gl.RED, gl.UNSIGNED_BYTE, obrys);
    this.parametry(gl.TEXTURE_2D, gl.LINEAR, gl.LINEAR, gl.REPEAT, gl.CLAMP_TO_EDGE);

    this.cien = this.nowyCien();
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texStorage2D(gl.TEXTURE_2D, 8, gl.RGBA8, STYK, STYK);
    this.parametry(gl.TEXTURE_2D, gl.LINEAR_MIPMAP_LINEAR, gl.LINEAR, gl.CLAMP_TO_EDGE);
    const fbo = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    this.styk = { fbo, tex };
    this.wczytajKamienie();
  }

  get gotowy() {
    return !!this.kamienie;
  }

  // ---------- zasoby ----------

  private program(vs: string, fs: string): Program {
    const { gl } = this;
    const p = gl.createProgram();
    for (const [typ, kod] of [
      [gl.VERTEX_SHADER, vs],
      [gl.FRAGMENT_SHADER, fs],
    ] as const) {
      const s = gl.createShader(typ)!;
      gl.shaderSource(s, kod);
      gl.compileShader(s);
      gl.attachShader(p, s);
    }
    gl.linkProgram(p);
    const adresy = new Map<string, WebGLUniformLocation | null>();
    return {
      p,
      u: (nazwa) => {
        if (!adresy.has(nazwa)) adresy.set(nazwa, gl.getUniformLocation(p, nazwa));
        return adresy.get(nazwa)!;
      },
    };
  }

  private parametry(cel: number, mniej: number, wiecej: number, s: number, t = s) {
    const { gl } = this;
    gl.texParameteri(cel, gl.TEXTURE_MIN_FILTER, mniej);
    gl.texParameteri(cel, gl.TEXTURE_MAG_FILTER, wiecej);
    gl.texParameteri(cel, gl.TEXTURE_WRAP_S, s);
    gl.texParameteri(cel, gl.TEXTURE_WRAP_T, t);
  }

  private siatka(n: number, m: number): Siatka {
    const { gl } = this;
    const p: number[] = [];
    const t: number[] = [];
    for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) p.push(i / n, j / m);
    for (let i = 0; i < n; i++)
      for (let j = 0; j < m; j++) {
        const a = i * (m + 1) + j;
        t.push(a, a + 1, a + m + 1, a + 1, a + m + 2, a + m + 1);
      }
    const [punkty, trojkaty] = [gl.createBuffer(), gl.createBuffer()];
    gl.bindVertexArray(null);
    gl.bindBuffer(gl.ARRAY_BUFFER, punkty);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(p), gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, trojkaty);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(t), gl.STATIC_DRAW);
    return { punkty, trojkaty, ile: t.length };
  }

  private instancje(s: Siatka): Bufor {
    const { gl } = this;
    const [vao, dane] = [gl.createVertexArray(), gl.createBuffer()];
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, s.punkty);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, dane);
    let od = 0;
    [3, 3, 3, 3, 4, 4, 4, 3].forEach((n, i) => {
      gl.enableVertexAttribArray(i + 1);
      gl.vertexAttribPointer(i + 1, n, gl.FLOAT, false, LICZB * 4, od * 4);
      gl.vertexAttribDivisor(i + 1, 1);
      od += n;
    });
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, s.trojkaty);
    gl.bindVertexArray(null);
    return { vao, dane, ile: 0 };
  }

  private wierzcholki(): Bufor {
    const { gl } = this;
    const [vao, dane] = [gl.createVertexArray(), gl.createBuffer()];
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, dane);
    let od = 0;
    [3, 3, 4].forEach((n, i) => {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, n, gl.FLOAT, false, 40, od * 4);
      od += n;
    });
    gl.bindVertexArray(null);
    return { vao, dane, ile: 0 };
  }

  private wgraj(b: Bufor, dane: Float32Array, naJeden: number) {
    const { gl } = this;
    gl.bindBuffer(gl.ARRAY_BUFFER, b.dane);
    gl.bufferData(gl.ARRAY_BUFFER, dane, gl.DYNAMIC_DRAW);
    b.ile = dane.length / naJeden;
  }

  /** Dwie strony zawieszki: siatka, którą shader wybrzusza według obrysu. */
  private zrobBlaszke(n: number) {
    const { gl } = this;
    const p: number[] = [];
    const t: number[] = [];
    for (const strona of [1, -1])
      for (let i = 0; i <= n; i++) for (let j = 0; j <= n; j++) p.push(i / n, j / n, strona);
    for (const od of [0, (n + 1) ** 2])
      for (let i = 0; i < n; i++)
        for (let j = 0; j < n; j++) {
          const a = od + i * (n + 1) + j;
          t.push(a, a + 1, a + n + 1, a + 1, a + n + 2, a + n + 1);
        }
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(p), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(t), gl.STATIC_DRAW);
    gl.bindVertexArray(null);
    return { vao, ile: t.length };
  }

  private nowyCien() {
    const { gl } = this;
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, CIENI, CIENI);
    this.parametry(gl.TEXTURE_2D, gl.NEAREST, gl.NEAREST, gl.CLAMP_TO_EDGE);
    const fbo = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, tex, 0);
    gl.drawBuffers([gl.NONE]);
    return { fbo, tex };
  }

  private async wczytajKamienie() {
    const img = new Image();
    img.src = "/kreator/3d/kamienie.webp";
    try {
      await img.decode();
    } catch {
      return; // bez zdjęć zostają inne widoki
    }
    if (this.zepsuty) return;
    const { gl } = this;
    const c = document.createElement("canvas");
    c.width = img.naturalWidth;
    c.height = KAFELEK;
    const g = c.getContext("2d", { willReadFrequently: true });
    if (!g) return;
    const tex = gl.createTexture();
    const wierszy = Math.round(img.naturalHeight / KAFELEK);
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, tex);
    gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 8, gl.SRGB8_ALPHA8, KAFELEK, KAFELEK, wierszy * KOLUMN);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
    gl.pixelStorei(gl.UNPACK_ROW_LENGTH, c.width);
    for (let w = 0; w < wierszy; w++) {
      g.drawImage(img, 0, -w * KAFELEK);
      const { data } = g.getImageData(0, 0, c.width, KAFELEK);
      const piksele = new Uint8Array(data.buffer);
      for (let k = 0; k < KOLUMN; k++) {
        gl.pixelStorei(gl.UNPACK_SKIP_PIXELS, k * KAFELEK);
        gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, w * KOLUMN + k, KAFELEK, KAFELEK, 1, gl.RGBA, gl.UNSIGNED_BYTE, piksele);
      }
    }
    gl.pixelStorei(gl.UNPACK_ROW_LENGTH, 0);
    gl.pixelStorei(gl.UNPACK_SKIP_PIXELS, 0);
    gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
    this.parametry(gl.TEXTURE_2D_ARRAY, gl.LINEAR_MIPMAP_LINEAR, gl.LINEAR, gl.CLAMP_TO_EDGE);
    const aniz = gl.getExtension("EXT_texture_filter_anisotropic");
    if (aniz) gl.texParameteri(gl.TEXTURE_2D_ARRAY, aniz.TEXTURE_MAX_ANISOTROPY_EXT, 4);
    this.kamienie = tex;
    this.gdyWczyta();
  }

  private zdjecieZawieszki(slug: string): Zdjecie | null {
    const jest = this.zdjecia.get(slug);
    if (jest) return jest === "czeka" ? null : jest;
    this.zdjecia.set(slug, "czeka");
    const img = new Image();
    img.src = ZAWIESZKA[slug].duze;
    img
      .decode()
      .then(() => {
        if (this.zepsuty) return;
        const { gl } = this;
        const kolor = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, kolor);
        gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.SRGB8_ALPHA8, gl.RGBA, gl.UNSIGNED_BYTE, img);
        gl.generateMipmap(gl.TEXTURE_2D);
        this.parametry(gl.TEXTURE_2D, gl.LINEAR_MIPMAP_LINEAR, gl.LINEAR, gl.CLAMP_TO_EDGE);
        const { w, h, dane } = wypuklosc(img, slug);
        const wysokosc = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, wysokosc);
        gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, w, h, 0, gl.RED, gl.UNSIGNED_BYTE, dane);
        this.parametry(gl.TEXTURE_2D, gl.LINEAR, gl.LINEAR, gl.CLAMP_TO_EDGE);
        this.zdjecia.set(slug, { kolor, wysokosc });
        this.gdyWczyta();
      })
      .catch(() => undefined);
    return null;
  }

  private wzor(rodzaj: number): WebGLTexture {
    let tex = this.wzory.get(rodzaj);
    if (tex) return tex;
    const { gl } = this;
    tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texStorage2D(gl.TEXTURE_2D, 11, gl.RGBA8, 1024, 1024);
    const fbo = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    gl.viewport(0, 0, 1024, 1024);
    gl.disable(gl.DEPTH_TEST);
    gl.useProgram(this.programy.wzor.p);
    gl.uniform1f(this.programy.wzor.u("uRodzaj"), rodzaj);
    gl.bindVertexArray(this.pusty);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.deleteFramebuffer(fbo);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.generateMipmap(gl.TEXTURE_2D);
    // odbicia lustrzane kafelka nie mają szwów
    this.parametry(gl.TEXTURE_2D, gl.LINEAR_MIPMAP_LINEAR, gl.LINEAR, gl.MIRRORED_REPEAT);
    const aniz = gl.getExtension("EXT_texture_filter_anisotropic");
    if (aniz) gl.texParameteri(gl.TEXTURE_2D, aniz.TEXTURE_MAX_ANISOTROPY_EXT, 8);
    this.wzory.set(rodzaj, tex);
    return tex;
  }

  private przygotujCele(w: number, h: number): Cele {
    const { gl } = this;
    if (this.cele && this.cele.w === w && this.cele.h === h) return this.cele;
    if (this.cele) {
      for (const f of this.cele.fbo) gl.deleteFramebuffer(f);
      for (const r of this.cele.rb) gl.deleteRenderbuffer(r);
      for (const t of [this.cele.obraz, this.cele.odbicie]) gl.deleteTexture(t);
    }
    const zbuduj = (format: number) => {
      const probek = Math.min(4, (gl.getInternalformatParameter(gl.RENDERBUFFER, format, gl.SAMPLES) as Int32Array | null)?.[0] ?? 0);
      const tekstura = (sz: number, wy: number) => {
        const t = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, t);
        gl.texStorage2D(gl.TEXTURE_2D, Math.floor(Math.log2(Math.max(sz, wy))) + 1, format, sz, wy);
        this.parametry(gl.TEXTURE_2D, gl.LINEAR_MIPMAP_LINEAR, gl.LINEAR, gl.CLAMP_TO_EDGE);
        return t;
      };
      const bufor = (f: number, sz: number, wy: number, ile: number) => {
        const r = gl.createRenderbuffer();
        gl.bindRenderbuffer(gl.RENDERBUFFER, r);
        gl.renderbufferStorageMultisample(gl.RENDERBUFFER, ile, f, sz, wy);
        return r;
      };
      const [pw, ph] = [Math.max(1, w >> 1), Math.max(1, h >> 1)];
      const [obraz, odbicie] = [tekstura(w, h), tekstura(pw, ph)];
      const rb = [bufor(format, w, h, probek), bufor(gl.DEPTH_COMPONENT24, w, h, probek), bufor(gl.DEPTH_COMPONENT24, pw, ph, 0)];
      const fbo = [gl.createFramebuffer(), gl.createFramebuffer(), gl.createFramebuffer()];
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo[0]);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, rb[0]);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, rb[1]);
      const dobrze = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo[1]);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, obraz, 0);
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo[2]);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, odbicie, 0);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, rb[2]);
      return { dobrze, cele: { w, h, pw, ph, fbo, rb, obraz, odbicie } };
    };
    let wynik = zbuduj(this.polowki ? gl.RGBA16F : gl.RGBA8);
    if (!wynik.dobrze && this.polowki) {
      this.polowki = false;
      wynik = zbuduj(gl.RGBA8);
    }
    return (this.cele = wynik.cele);
  }

  // ---------- dane ----------

  /** starty: kiedy pojawia się każdy koralik (sekundy zegara klatek). */
  ustawUklad(u: Uklad3D, starty: number[]) {
    this.uklad = u;
    for (const [klucz, dane] of [
      ["duze", u.duze],
      ["male", u.male],
    ] as const) {
      u.numery[klucz].forEach((nr, i) => (dane[i * LICZB + 15] = starty[nr] ?? -9));
      this.wgraj(this[klucz], dane, LICZB);
    }
    this.wgraj(this.druty, u.druty, 10);
    for (const z of u.zawieszki) {
      if (!this.kolka.has(z.slug)) {
        const b = this.wierzcholki();
        this.wgraj(b, z.kolko, 10);
        this.kolka.set(z.slug, b);
      }
      this.zdjecieZawieszki(z.slug);
    }
  }

  // ---------- klatka ----------

  /** Wszystkie bryły jednym przebiegiem. */
  private bryly(k: Klatka, rodzaj: "obraz" | "cien", macierz: Mat4, lustro: number, swiatlo: (p: Program) => void) {
    const { gl, uklad, programy } = this;
    if (!uklad || !this.kamienie) return;
    const c = rodzaj === "cien";
    const wspolne = (p: Program, model: Mat4) => {
      gl.useProgram(p.p);
      gl.uniformMatrix4fv(p.u("uKamera"), false, macierz);
      gl.uniformMatrix4fv(p.u("uModel"), false, model);
      gl.uniform1f(p.u("uLustro"), lustro);
      gl.uniform1f(p.u("uCzas"), k.czas);
      if (!c) swiatlo(p);
    };
    const kor = c ? programy.koralikC : programy.koralik;
    wspolne(kor, k.model);
    gl.uniform1f(kor.u("uWarstw"), this.warstw);
    this.tekstura(kor, "uObrysy", 0, gl.TEXTURE_2D, this.obrysy);
    if (!c) this.tekstura(kor, "uKamienie", 1, gl.TEXTURE_2D_ARRAY, this.kamienie);
    for (const [b, s] of [
      [this.duze, this.siatki.gesta],
      [this.male, this.siatki.rzadka],
    ] as const) {
      if (!b.ile) continue;
      gl.bindVertexArray(b.vao);
      gl.drawElementsInstanced(gl.TRIANGLES, s.ile, gl.UNSIGNED_SHORT, 0, b.ile);
    }
    const dr = c ? programy.drutC : programy.drut;
    wspolne(dr, k.model);
    gl.uniform1f(dr.u("uOd"), k.odKiedy);
    gl.bindVertexArray(this.druty.vao);
    gl.drawArrays(gl.TRIANGLES, 0, this.druty.ile);
    uklad.zawieszki.forEach(({ slug }, i) => {
      const ust = k.zawieszki[i];
      if (!ust || ust.skala <= 0) return;
      const b = this.kolka.get(slug);
      if (b) {
        gl.uniformMatrix4fv(dr.u("uModel"), false, ust.model);
        gl.bindVertexArray(b.vao);
        gl.drawArrays(gl.TRIANGLES, 0, b.ile);
      }
    });
    const za = c ? programy.zawieszkaC : programy.zawieszka;
    uklad.zawieszki.forEach(({ slug }, i) => {
      const [ust, z] = [k.zawieszki[i], this.zdjecieZawieszki(slug)];
      if (!ust || ust.skala <= 0 || !z) return;
      const { mm, proporcje, kolko, metal, grubosc } = ZAWIESZKA[slug];
      wspolne(za, ust.model);
      this.tekstura(za, "uWysokosc", 0, gl.TEXTURE_2D, z.wysokosc);
      this.tekstura(za, "uZdjecie", 1, gl.TEXTURE_2D, z.kolor);
      gl.uniform4f(za.u("uKolko"), kolko[0], kolko[1], ZWIS_MM, ust.skala);
      gl.uniform3f(za.u("uWym"), mm * proporcje, mm, Math.min((grubosc * mm * proporcje) / 2, 7));
      if (!c) gl.uniform4f(za.u("uBarwa"), ...METAL_ZAWIESZEK[metal], CALE_Z_METALU.has(slug) || grubosc <= 0.1 ? 0.8 : 0);
      gl.bindVertexArray(this.blaszka.vao);
      gl.drawElements(gl.TRIANGLES, this.blaszka.ile, gl.UNSIGNED_SHORT, 0);
    });
  }

  private tekstura(p: Program, nazwa: string, nr: number, cel: number, tex: WebGLTexture | null) {
    const { gl } = this;
    gl.activeTexture(gl.TEXTURE0 + nr);
    gl.bindTexture(cel, tex);
    gl.uniform1i(p.u(nazwa), nr);
  }

  rysuj(k: Klatka): HTMLCanvasElement {
    const { gl, uklad, programy } = this;
    const [w, h] = [Math.max(2, Math.round(k.w)), Math.max(2, Math.round(k.h))];
    if (this.plotno.width !== w || this.plotno.height !== h) Object.assign(this.plotno, { width: w, height: h });
    const cele = this.przygotujCele(w, h);
    const s = SWIATLA[k.nastroj];
    const slonce = jednostka(s.slonce);
    const wzor = this.wzor(s.wzor);
    const promien = (uklad?.promien ?? 80) * 1.12;
    const { patrz, macierz } = kamera(k);

    // światło widzi całą biżuterię z jednej strony, więc wystarczy mu płaska kamera
    const wysoko = k.model[14];
    const srodek: V3 = [0, 0, wysoko * 0.5];
    const R = promien + wysoko * 0.75;
    const widok = widokZ(plus(srodek, slonce, R * 3), srodek, [0, 1, 0]);
    const rzut = new Float32Array([1 / R, 0, 0, 0, 0, 1 / R, 0, 0, 0, 0, -1 / (R * 2.4), 0, 0, 0, -1.25, 1]);
    const swiatlo = mnoz(rzut, widok);
    const zGory = new Float32Array([1 / promien, 0, 0, 0, 0, 1 / promien, 0, 0, 0, 0, 1 / 300, 0, 0, 0, 0, 1]);

    const oswietlenie = (p: Program, lustro = 1) => {
      gl.uniform3f(p.u("uSlonce"), ...slonce);
      gl.uniform3f(p.u("uKlucz"), ...s.klucz);
      gl.uniform3f(p.u("uNiebo"), ...s.niebo);
      gl.uniform3f(p.u("uBok"), ...s.bok);
      gl.uniform3f(p.u("uZiemia"), ...s.ziemia);
      gl.uniform3f(p.u("uKontra"), ...s.kontra);
      gl.uniform1f(p.u("uNastroj"), s.wzor);
      gl.uniformMatrix4fv(p.u("uSwiatlo"), false, swiatlo);
      this.tekstura(p, "uCien", 5, gl.TEXTURE_2D, this.cien.tex);
      gl.uniform1f(p.u("uProbek"), k.oszczednie || lustro < 0 ? 6 : 16);
      gl.uniform1f(p.u("uZiarno"), 0);
      gl.uniform3f(p.u("uOko"), k.oko[0], k.oko[1], k.oko[2] * lustro);
      gl.uniform3f(p.u("uPatrz"), patrz[0], patrz[1], patrz[2] * lustro);
      gl.uniform2f(p.u("uOstrosc"), Math.hypot(...plus(k.cel, k.oko, -1)), k.przeslona);
    };

    gl.disable(gl.BLEND);
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.clearDepth(1);

    // 1. cień
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.cien.fbo);
    gl.viewport(0, 0, CIENI, CIENI);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.POLYGON_OFFSET_FILL);
    gl.polygonOffset(1.5, 3);
    this.bryly(k, "cien", swiatlo, 1, () => undefined);
    gl.disable(gl.POLYGON_OFFSET_FILL);

    // 2. co jest blisko stołu
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.styk.fbo);
    gl.viewport(0, 0, STYK, STYK);
    gl.clearColor(0, 0, 0, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.disable(gl.DEPTH_TEST);
    gl.enable(gl.BLEND);
    gl.blendEquation(gl.MAX);
    this.bryly(k, "cien", zGory, 1, () => undefined);
    gl.blendEquation(gl.FUNC_ADD);
    gl.disable(gl.BLEND);
    gl.enable(gl.DEPTH_TEST);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.styk.tex);
    gl.generateMipmap(gl.TEXTURE_2D);

    // 3. odbicie w blacie
    if (s.polysk > 0) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, cele.fbo[2]);
      gl.viewport(0, 0, cele.pw, cele.ph);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      this.bryly(k, "obraz", macierz, -1, (p) => oswietlenie(p, -1));
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, cele.odbicie);
      gl.generateMipmap(gl.TEXTURE_2D);
    }

    // 4. obraz
    gl.bindFramebuffer(gl.FRAMEBUFFER, cele.fbo[0]);
    gl.viewport(0, 0, w, h);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.disable(gl.DEPTH_TEST);
    const { blat } = programy;
    gl.useProgram(blat.p);
    oswietlenie(blat);
    this.tekstura(blat, "uWzor", 0, gl.TEXTURE_2D, wzor);
    this.tekstura(blat, "uStyk", 1, gl.TEXTURE_2D, this.styk.tex);
    this.tekstura(blat, "uOdbicie", 2, gl.TEXTURE_2D, cele.odbicie);
    gl.uniformMatrix4fv(blat.u("uOdwrotna"), false, odwroc(macierz));
    gl.uniform2f(blat.u("uZasieg"), promien, s.kafelek);
    gl.uniform1f(blat.u("uPromienStyku"), promien);
    gl.uniform1f(blat.u("uPolysk"), s.polysk);
    gl.bindVertexArray(this.pusty);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.enable(gl.DEPTH_TEST);
    this.bryly(k, "obraz", macierz, 1, (p) => oswietlenie(p));
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, cele.fbo[0]);
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, cele.fbo[1]);
    gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, cele.obraz);
    gl.generateMipmap(gl.TEXTURE_2D);

    // 5. rozmycie poza ostrością: w połowie rozdzielczości, na teksturze po odbiciu, które już nie jest potrzebne.
    // Próbek jest tyle samo przy każdej wielkości obrazu, a rzadsze biorą go z mniejszej kopii.
    gl.disable(gl.DEPTH_TEST);
    gl.bindVertexArray(this.pusty);
    const promienR = k.przeslona > 0 ? Math.min(w, h) * (k.oszczednie ? 0.022 : 0.026) : 0;
    if (promienR > 0.5) {
      const krok = Math.max(1.5, promienR ** 2 / (k.dokladnie ? 400 : k.oszczednie ? 80 : 130));
      const { rozmycie } = programy;
      gl.bindFramebuffer(gl.FRAMEBUFFER, cele.fbo[2]);
      gl.viewport(0, 0, cele.pw, cele.ph);
      gl.useProgram(rozmycie.p);
      this.tekstura(rozmycie, "uObraz", 0, gl.TEXTURE_2D, cele.obraz);
      gl.uniform2f(rozmycie.u("uPiksel"), 1 / w, 1 / h);
      gl.uniform1f(rozmycie.u("uPromien"), promienR);
      gl.uniform1f(rozmycie.u("uKrok"), krok);
      gl.uniform1f(rozmycie.u("uPoziom"), Math.max(0, Math.log2(krok) - 0.4));
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }

    // 6. obiektyw
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, w, h);
    const { obiektyw } = programy;
    gl.useProgram(obiektyw.p);
    this.tekstura(obiektyw, "uObraz", 0, gl.TEXTURE_2D, cele.obraz);
    this.tekstura(obiektyw, "uRozmyte", 1, gl.TEXTURE_2D, cele.odbicie);
    gl.uniform1f(obiektyw.u("uPromien"), promienR);
    gl.uniform1f(obiektyw.u("uEkspozycja"), s.ekspozycja);
    gl.uniform1f(obiektyw.u("uWieczor"), k.nastroj === "wieczor" ? 1 : 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    return this.plotno;
  }

  /** Shadery, których karta graficzna nie przyjęła. */
  private bledy(): string[] {
    const { gl } = this;
    return Object.entries(this.programy).flatMap(([n, { p }]) =>
      gl.getProgramParameter(p, gl.LINK_STATUS)
        ? []
        : [`${n}: ${gl.getProgramInfoLog(p)} ${(gl.getAttachedShaders(p) ?? []).map((s) => gl.getShaderInfoLog(s)).join("\n")}`],
    );
  }
}

type Siatka = { punkty: WebGLBuffer; trojkaty: WebGLBuffer; ile: number };
type Cele = { w: number; h: number; pw: number; ph: number; fbo: WebGLFramebuffer[]; rb: WebGLRenderbuffer[]; obraz: WebGLTexture; odbicie: WebGLTexture };

/** Zawieszki całe z metalu biorą kolor ze sceny; emalia, szkło i perła - ze zdjęcia. */
const CALE_Z_METALU = new Set([
  "ksiezyc", "ksiezyc-cienki", "czarny-polksiezyc", "gwiazda", "slonce", "serduszko", "serce-dlugie", "kwiat", "tulipan", "krzyzyk", "medalik",
]);

/** Wypukłość zawieszki z jej obrysu: owoce są pękate jak kule, a blaszki płaskie z zaokrąglonym brzegiem. */
function wypuklosc(img: HTMLImageElement, slug: string): { w: number; h: number; dane: Uint8Array } {
  const { mm, grubosc, proporcje } = ZAWIESZKA[slug];
  const skala = 200 / Math.max(img.naturalWidth, img.naturalHeight);
  const [w, h] = [Math.round(img.naturalWidth * skala), Math.round(img.naturalHeight * skala)];
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const g = c.getContext("2d", { willReadFrequently: true });
  const dane = new Uint8Array(w * h);
  if (!g) return { w, h, dane };
  g.imageSmoothingQuality = "high";
  g.drawImage(img, 0, 0, w, h);
  const px = g.getImageData(0, 0, w, h).data;
  // odległość od brzegu w dwóch przejściach
  const d = new Float32Array(w * h);
  const wez = (x: number, y: number) => (x < 0 || y < 0 || x >= w || y >= h ? 0 : d[y * w + x]);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++)
      d[y * w + x] = px[(y * w + x) * 4 + 3] < 128 ? 0 : Math.min(wez(x - 1, y) + 1, wez(x, y - 1) + 1, wez(x - 1, y - 1) + 1.414, wez(x + 1, y - 1) + 1.414);
  let max = 1;
  for (let y = h - 1; y >= 0; y--)
    for (let x = w - 1; x >= 0; x--) {
      const i = y * w + x;
      d[i] = Math.min(d[i], wez(x + 1, y) + 1, wez(x, y + 1) + 1, wez(x + 1, y + 1) + 1.414, wez(x - 1, y + 1) + 1.414);
      max = Math.max(max, d[i]);
    }
  const pxNaMm = h / mm;
  const pol = Math.min((grubosc * mm * proporcje) / 2, 7) * pxNaMm;
  const wynik = new Float32Array(w * h);
  if (grubosc < 0.3) {
    const brzeg = Math.min(max, Math.max(0.5, grubosc * 3) * pxNaMm);
    for (let i = 0; i < d.length; i++) wynik[i] = Math.sqrt(Math.max(0, 1 - (1 - Math.min(1, d[i] / brzeg)) ** 2));
  } else {
    // grubość ogonka i listka zależy od ich własnej szerokości, a nie od szerokości owocu
    const r = Math.max(1, Math.round(max * 0.7));
    const poziomo = new Float32Array(w * h);
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) for (let k = -r; k <= r; k += 2) poziomo[y * w + x] = Math.max(poziomo[y * w + x], wez(x + k, y));
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const i = y * w + x;
        if (!d[i]) continue;
        let m = d[i];
        for (let k = -r; k <= r; k += 2) if (y + k >= 0 && y + k < h) m = Math.max(m, poziomo[(y + k) * w + x]);
        wynik[i] = Math.min(1, (Math.sqrt(d[i] * (2 * m - d[i])) / max) * Math.min(1, pol / max) * (max / pol));
      }
  }
  // dwa delikatne wygładzenia
  for (let n = 0; n < 2; n++) {
    const kopia = wynik.slice();
    for (let y = 1; y < h - 1; y++)
      for (let x = 1; x < w - 1; x++) {
        const i = y * w + x;
        if (d[i]) wynik[i] = (kopia[i] * 2 + kopia[i - 1] + kopia[i + 1] + kopia[i - w] + kopia[i + w]) / 6;
      }
  }
  for (let i = 0; i < dane.length; i++) dane[i] = Math.round(Math.min(1, wynik[i]) * 255);
  return { w, h, dane };
}

let SILNIK: Silnik | null = null;
let nieDziala = false;
/** ile razy karta graficzna przerwała pracę: raz się zdarza, za drugim razem już nie próbuję */
let utraty = 0;
const sluchacze = new Set<() => void>();

/** Jeden silnik na całą stronę; null, gdy przeglądarka nie ma WebGL2. */
export function silnik(gdyWczyta: () => void): { silnik: Silnik; odczep: () => void } | null {
  if (nieDziala) return null;
  if (SILNIK?.zepsuty) {
    SILNIK = null;
    if (++utraty > 1) nieDziala = true;
    if (nieDziala) return null;
  }
  if (!SILNIK) {
    try {
      SILNIK = new Silnik(() => sluchacze.forEach((f) => f()));
    } catch {
      nieDziala = true;
      return null;
    }
  }
  sluchacze.add(gdyWczyta);
  return { silnik: SILNIK, odczep: () => sluchacze.delete(gdyWczyta) };
}
