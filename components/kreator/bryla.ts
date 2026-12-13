import type { Typ } from "@/lib/kreator";
import { MANEKIN, siatka, TYL } from "@/lib/manekin";

/**
 * Manekin jako bryła: WebGL rysuje zdjęcie nałożone na głębokość, więc można go obejrzeć także z boków.
 *
 * Dla każdego piksela wysyłam promień w głąb sceny i szukam miejsca, w którym wchodzi w ciało. Na wprost wychodzi
 * dokładnie oryginalne zdjęcie, a po obróceniu światło zmienia się razem z ustawieniem powierzchni.
 * Bez WebGL 2 zostaje samo zdjęcie z przodu.
 */

const WIERZCHOLKI = `#version 300 es
in vec2 p;
void main() { gl_Position = vec4(p, 0.0, 1.0); }`;

const PIKSELE = `#version 300 es
precision highp float;
precision highp sampler2D;
uniform sampler2D zdjecie;
uniform sampler2D glebia;
uniform vec2 ekran;     // px
uniform vec3 kamera;    // środek kadru w mm, px na mm
uniform vec2 rozmiar;   // zdjęcie w mm
uniform vec2 siatka;    // zasięg siatki głębokości w mm (do środka ostatniego oczka)
uniform vec2 oczka;
uniform vec2 kat;       // sin, cos
uniform float os;
out vec4 kolor;

float q(vec2 m) {
  vec2 u = clamp(m / siatka, 0.0, 1.0) * (oczka - 1.0) + 0.5;
  return texture(glebia, u / oczka).r + 22.0; // minimalnie szerzej niż obrys, dokładny kształt daje maska
}
float f(vec3 p) { // < 0 w środku ciała
  float z = p.z < 0.0 ? p.z / ${TYL.toFixed(2)} : p.z;
  return z * z - q(p.xy);
}
float los(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
float szum(vec2 p) {
  vec2 i = floor(p), t = fract(p);
  t = t * t * (3.0 - 2.0 * t);
  return mix(mix(los(i), los(i + vec2(1, 0)), t.x), mix(los(i + vec2(0, 1)), los(i + vec2(1, 1)), t.x), t.y);
}

void main() {
  vec2 px = vec2(gl_FragCoord.x, ekran.y - gl_FragCoord.y);
  vec2 m = kamera.xy + (px - ekran * 0.5) / kamera.z;
  float s = kat.x, c = kat.y, dx = m.x - os;
  // oś obrotu jest pionowa, więc promień zostaje na tej samej wysokości
  vec3 od = vec3(os + dx * c, m.y, dx * s);
  vec3 kier = vec3(-s, 0.0, c);
  const float ZASIEG = 96.0;
  const int KROKOW = 60;
  float krok = 2.0 * ZASIEG / float(KROKOW), t = ZASIEG, najblizej = 1e6, poprz = ZASIEG;
  bool traf = false;
  for (int i = 0; i < KROKOW; i++) {
    float v = f(od + kier * t);
    if (v < 0.0) { traf = true; break; }
    najblizej = min(najblizej, v);
    poprz = t;
    t -= krok;
  }
  float krycie = 1.0;
  if (traf) {
    float a = poprz, b = t;
    for (int i = 0; i < 7; i++) {
      float sr = 0.5 * (a + b);
      if (f(od + kier * sr) < 0.0) b = sr; else a = sr;
    }
    t = b;
  } else {
    krycie = 1.0 - clamp(najblizej / (70.0 / kamera.z), 0.0, 1.0);
    if (krycie <= 0.0) { kolor = vec4(0.0); return; }
    t = 0.0;
  }
  vec3 p = od + kier * t;
  vec2 uv = p.xy / rozmiar;
  if (uv.y > 1.0 || uv.y < 0.0) { kolor = vec4(0.0); return; }
  vec2 st = vec2(clamp(uv.x, 0.0, 1.0), uv.y * 0.5);
  vec3 barwa = texture(zdjecie, vec2(st.x, min(st.y, 0.4993))).rgb;
  float maska = texture(zdjecie, vec2(st.x, max(st.y + 0.5, 0.5007))).r;
  if (uv.x < 0.0 || uv.x > 1.0) maska = 0.0;
  // na wprost kształt wycina maska ze zdjęcia, z boku - sama bryła
  float bok = smoothstep(0.0, 0.12, abs(s));
  krycie *= mix(smoothstep(0.08, 0.92, maska), 1.0, bok);

  // zmiana oświetlenia względem zdjęcia: ile światła dostaje ta powierzchnia po obrocie, a ile na wprost
  float e = 3.0;
  vec2 g = vec2(q(p.xy + vec2(e, 0)) - q(p.xy - vec2(e, 0)), q(p.xy + vec2(0, e)) - q(p.xy - vec2(0, e))) / (2.0 * e);
  vec3 n = normalize(vec3(-g, 2.0 * p.z));
  vec3 nw = vec3(n.x * c + n.z * s, n.y, -n.x * s + n.z * c);
  vec3 L = normalize(vec3(-0.45, -0.5, 0.74));
  vec3 n0 = vec3(n.xy, abs(n.z));
  float swiatlo = 0.3 * (dot(nw, L) - dot(n0, L));
  swiatlo = swiatlo > 0.0 ? 0.09 * (1.0 - exp(-swiatlo / 0.09)) : -0.2 * (1.0 - exp(swiatlo / 0.2));
  // krawędź odwrócona od widza lekko ciemnieje, jak na prawdziwej bryle
  float brzeg = pow(1.0 - clamp(nw.z, 0.0, 1.0), 3.0) * 0.16 * bok;
  // cień jest ciepły, bo światło odbija się od beżowego tła
  barwa *= pow(vec3(1.0 + swiatlo - brzeg), vec3(0.82, 1.0, 1.16));
  // drobne ziarno gipsu, żeby zbliżenie nie było rozmyte
  float ziarno = (szum(p.xy * 5.5) + szum(p.xy * 11.0 + 7.0) - 1.0) * smoothstep(2.5, 7.0, kamera.z);
  barwa *= 1.0 + 0.022 * ziarno;
  kolor = vec4(barwa * krycie, krycie);
}`;

type Wczytane = { img: HTMLImageElement; plaskie: HTMLCanvasElement | null; tekstury: [WebGLTexture, WebGLTexture] | null };

/** Jedna na całą stronę - zmiana widoku nie wczytuje niczego od nowa. */
let wspolna: Bryla | null = null;
export const bryla = () => (wspolna ??= new Bryla());

class Bryla {
  private canvas = document.createElement("canvas");
  private gl: WebGL2RenderingContext | null;
  private program: WebGLProgram | null = null;
  private miejsca: Record<string, WebGLUniformLocation | null> = {};
  private wczytane = new Map<Typ, Wczytane>();
  private ostatnio = "";
  private sluchacze = new Set<() => void>();

  constructor() {
    this.gl = this.canvas.getContext("webgl2", { alpha: true, premultipliedAlpha: true, preserveDrawingBuffer: true });
    this.przygotuj();
    // telefon potrafi zabrać kartę graficzną aplikacji w tle - po powrocie trzeba wszystko wgrać ponownie
    this.canvas.addEventListener("webglcontextlost", (e) => e.preventDefault());
    this.canvas.addEventListener("webglcontextrestored", () => {
      this.przygotuj();
      this.ostatnio = "";
      for (const w of this.wczytane.values()) w.tekstury = null;
      this.sluchacze.forEach((f) => f());
    });
    for (const typ of Object.keys(MANEKIN) as Typ[]) {
      const img = new Image();
      img.src = MANEKIN[typ].zdjecie;
      img
        .decode()
        .then(() => {
          this.wczytane.set(typ, { img, plaskie: null, tekstury: null });
          this.sluchacze.forEach((f) => f());
        })
        .catch(() => undefined);
    }
  }

  /** Powiadamia, gdy dojdzie zdjęcie; zwraca funkcję, która to odwołuje. */
  sluchaj(f: () => void) {
    this.sluchacze.add(f);
    return () => {
      this.sluchacze.delete(f);
    };
  }

  /** Bez WebGL nie ma z czego pokazać boków. */
  get obracalna() {
    return Boolean(this.gl && this.program);
  }

  private przygotuj() {
    const { gl } = this;
    if (!gl) return;
    const program = gl.createProgram();
    for (const [rodzaj, kod] of [
      [gl.VERTEX_SHADER, WIERZCHOLKI],
      [gl.FRAGMENT_SHADER, PIKSELE],
    ] as const) {
      const sh = gl.createShader(rodzaj);
      if (!sh) return;
      gl.shaderSource(sh, kod);
      gl.compileShader(sh);
      gl.attachShader(program, sh);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      this.program = null;
      return;
    }
    this.program = program;
    gl.useProgram(program);
    for (const n of ["zdjecie", "glebia", "ekran", "kamera", "rozmiar", "siatka", "oczka", "kat", "os"])
      this.miejsca[n] = gl.getUniformLocation(program, n);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const p = gl.getAttribLocation(program, "p");
    gl.enableVertexAttribArray(p);
    gl.vertexAttribPointer(p, 2, gl.FLOAT, false, 0, 0);
  }

  private tekstury(typ: Typ, w: Wczytane): [WebGLTexture, WebGLTexture] {
    if (w.tekstury) return w.tekstury;
    const gl = this.gl!;
    const nowa = () => {
      const t = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      return t;
    };
    const zdjecie = nowa();
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB8, gl.RGB, gl.UNSIGNED_BYTE, w.img);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    const glebia = nowa();
    const s = siatka(typ);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R16F, s.w, s.h, 0, gl.RED, gl.FLOAT, s.dane);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    w.tekstury = [zdjecie, glebia];
    return w.tekstury;
  }

  /** Samo zdjęcie z przodu, wycięte maską - gdy nie ma WebGL. */
  private plaskie(w: Wczytane): HTMLCanvasElement {
    if (w.plaskie) return w.plaskie;
    const { naturalWidth: sz, naturalHeight } = w.img;
    const wys = naturalHeight / 2;
    const c = document.createElement("canvas");
    c.width = sz;
    c.height = naturalHeight;
    const g = c.getContext("2d");
    if (g) {
      g.drawImage(w.img, 0, 0);
      const obraz = g.getImageData(0, 0, sz, wys);
      const maska = g.getImageData(0, wys, sz, wys);
      for (let i = 0; i < obraz.data.length; i += 4) obraz.data[i + 3] = maska.data[i];
      c.height = wys;
      g.putImageData(obraz, 0, 0);
    }
    w.plaskie = c;
    return c;
  }

  /**
   * Rysuje manekina na płótnie 2D. x, y - środek kadru w mm, s - px na mm, srodekY - gdzie na ekranie wypada y.
   * Zwraca false, gdy zdjęcia jeszcze nie ma.
   */
  rysuj(
    ctx: CanvasRenderingContext2D,
    typ: Typ,
    { x, y, s, kat, w, h, dpr, srodekY }: Record<"x" | "y" | "s" | "kat" | "w" | "h" | "dpr" | "srodekY", number>,
  ): boolean {
    const wczytane = this.wczytane.get(typ);
    if (!wczytane) return false;
    const { w: pw, h: ph, skala, os } = MANEKIN[typ];
    const { gl, program, canvas } = this;
    if (!gl || !program || gl.isContextLost()) {
      ctx.drawImage(this.plaskie(wczytane), w / 2 - x * s, srodekY - y * s, (pw / skala) * s, (ph / skala) * s);
      return true;
    }
    const [cw, ch] = [Math.round(w * dpr), Math.round(h * dpr)];
    const srodek = y + (h / 2 - srodekY) / s;
    const stan = [typ, cw, ch, x.toFixed(3), srodek.toFixed(3), s.toFixed(4), kat.toFixed(4)].join();
    if (stan !== this.ostatnio) {
      this.ostatnio = stan;
      if (canvas.width !== cw || canvas.height !== ch) {
        canvas.width = cw;
        canvas.height = ch;
      }
      const [zdjecie, glebia] = this.tekstury(typ, wczytane);
      gl.viewport(0, 0, cw, ch);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, zdjecie);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, glebia);
      gl.activeTexture(gl.TEXTURE0);
      const m = this.miejsca;
      const g = siatka(typ);
      gl.uniform1i(m.zdjecie, 0);
      gl.uniform1i(m.glebia, 1);
      gl.uniform2f(m.ekran, cw, ch);
      gl.uniform3f(m.kamera, x, srodek, s * dpr);
      gl.uniform2f(m.rozmiar, pw / skala, ph / skala);
      gl.uniform2f(m.siatka, (g.w - 1) * g.krok, (g.h - 1) * g.krok);
      gl.uniform2f(m.oczka, g.w, g.h);
      gl.uniform2f(m.kat, Math.sin(kat), Math.cos(kat));
      gl.uniform1f(m.os, os);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    ctx.drawImage(canvas, 0, 0, w, h);
    return true;
  }
}
