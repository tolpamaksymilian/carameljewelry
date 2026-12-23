/**
 * Shadery widoku „Studio 3D” (studio-gl.ts). Świat jest w milimetrach, z w górę, a stół leży na z = 0.
 *
 * Trzy rodzaje brył: koraliki (jedna siatka powielana dla każdego koralika), zawieszki (zdjęcie z grubością
 * policzoną z obrysu) i metalowe druty. Każda ma ten sam zestaw przebiegów: obraz, odbicie w stole, cień i styk ze stołem.
 */

const NAGLOWEK = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2DArray;
`;

/** Światło: okno z lewej, kontra z prawej, a wieczorem dziesiątki lampek. */
const SWIATLO = `
uniform vec3 uSlonce, uKlucz, uNiebo, uBok, uZiemia, uKontra;
uniform float uNastroj; // 0 dzień, 1 złota godzina, 2 wieczór
float los(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }

/** Lampki w tle: krążki światła rozrzucone po kierunkach, ile - miejsc na nie dookoła. */
vec3 lampki(vec3 d, float ile, float rozmiar, float miekko) {
  vec2 p = vec2(atan(d.y, d.x) / 6.2831853, asin(clamp(d.z, -1., 1.)) * .207) * ile;
  vec3 suma = vec3(0.);
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
    vec2 k = floor(p) + vec2(i, j);
    vec2 kk = vec2(mod(k.x + ile * .5, ile), k.y);
    float a = los(kk), b = los(kk + 17.3), c = los(kk + 41.7);
    if (c < .5 || k.y < -1.) continue;
    float o = length(p - k - .2 - .6 * vec2(a, b));
    float r = rozmiar * (.55 + .75 * a);
    float krazek = smoothstep(r, r * (1. - miekko), o) * (.72 + .5 * smoothstep(r * .55, r, o));
    vec3 barwa = c > .9 ? vec3(1., .42, .3) : mix(vec3(1., .46, .13), vec3(1., .68, .34), b);
    suma += barwa * krazek * (.35 + b) * smoothstep(-.12, .05, d.z);
  }
  return suma;
}

/** Ile światła przychodzi z kierunku d; m - szorstkość powierzchni, która je odbija (0 lustro, 1 mat). */
vec3 studio(vec3 d, float m) {
  vec3 c = mix(uZiemia, uBok, smoothstep(-.3 - m * .5, .08 + m * .5, d.z));
  c = mix(c, uNiebo, smoothstep(-m * .3, .95, d.z));
  vec3 X = normalize(cross(vec3(0., 0., 1.), uSlonce)), Y = cross(uSlonce, X);
  float dz = dot(d, uSlonce);
  vec2 p = vec2(dot(d, X), dot(d, Y)) / max(dz, .04);
  float s = .025 + m * .5;
  vec2 b = smoothstep(vec2(.4 + s, .5 + s), vec2(.4 - s, .5 - s), abs(p));
  vec2 szpros = smoothstep(vec2(.045), vec2(.02), abs(p - vec2(0., .06)));
  float okno = b.x * b.y * smoothstep(0., .1, dz) * (1. - .85 * (1. - smoothstep(0., .3, m)) * max(szpros.x, szpros.y));
  c += uKlucz * okno * mix(1.5, .75, m);
  float kontra = smoothstep(.93 - m * .5, .985, dot(d, normalize(vec3(.86, -.28, .42))));
  float tyl = smoothstep(.9 - m * .5, .97, dot(d, normalize(vec3(.25, .9, .3))));
  c += uKontra * (kontra + tyl * .7);
  if (uNastroj > 1.5) c += m < .4 ? lampki(d, 22., .24 + m * .4, .45 + m * .5) * mix(2.6, .5, sqrt(m)) : vec3(.16, .085, .04);
  return c;
}

/** Tło za stołem. */
vec3 tlo(vec3 d) {
  if (uNastroj > 1.5) {
    vec3 c = mix(vec3(.05, .024, .014), vec3(.016, .008, .006), smoothstep(-.05, .6, d.z));
    return c + lampki(d, 58., .36, .16) * .27;
  }
  vec3 dol = uNastroj > .5 ? vec3(.93, .66, .42) : vec3(.86, .77, .67);
  vec3 gora = uNastroj > .5 ? vec3(.78, .47, .27) : vec3(.97, .93, .87);
  vec3 c = mix(dol, gora, smoothstep(-.02, .5, d.z));
  c += uKlucz * .09 * exp(-3. * acos(clamp(dot(normalize(d.xy + 1e-4), normalize(uSlonce.xy)), -1., 1.)));
  return c;
}

/** Światło wpadające przez okno: szpros i firanka rzucają miękki cień (złota godzina). */
float okienko(vec3 p) {
  if (uNastroj < .5 || uNastroj > 1.5) return 1.;
  vec3 X = normalize(cross(vec3(0., 0., 1.), uSlonce)), Y = cross(uSlonce, X);
  vec2 q = vec2(dot(p, X), dot(p, Y)) / 74. + vec2(.5, .3);
  q.x += q.y * .12;
  vec2 f = abs(fract(q) - .5);
  vec2 szyba = smoothstep(vec2(.465), vec2(.415), f);
  float liscie = 0.;
  for (int i = 0; i < 6; i++) {
    float a = float(i);
    vec2 c = vec2(-1.1 + .42 * a, .35 + .3 * sin(a * 2.4));
    float kat = .6 + a * 1.3;
    vec2 l = mat2(cos(kat), sin(kat), -sin(kat), cos(kat)) * (q - c);
    liscie = max(liscie, smoothstep(1.15, .75, length(l * vec2(4.2, 10.))));
  }
  return mix(.1, 1., szyba.x * szyba.y) * (1. - .72 * liscie);
}

uniform highp sampler2D uCien;
uniform mat4 uSwiatlo;
uniform float uProbek, uZiarno;
/** Miękki cień: im dalej od tego, co go rzuca, tym bardziej rozmyty. */
float cien(vec3 p, vec3 n) {
  vec4 q = uSwiatlo * vec4(p + n * .35 + uSlonce * .25, 1.);
  vec3 s = q.xyz * .5 + .5;
  if (any(lessThan(s.xy, vec2(.003))) || any(greaterThan(s.xy, vec2(.997)))) return 1.;
  float obrot = 6.2832 * fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))) + uZiarno);
  float zas = 0., ile = 0., N = floor(uProbek * .75);
  for (float i = 0.; i < N; i++) {
    float a = i * 2.39996 + obrot, r = sqrt((i + .5) / N) * .012;
    float z = textureLod(uCien, s.xy + r * vec2(cos(a), sin(a)), 0.).r;
    if (z < s.z - .0006) { zas += z; ile += 1.; }
  }
  if (ile < .5) return step(s.z - .0004, textureLod(uCien, s.xy, 0.).r);
  float r0 = clamp((s.z - zas / ile) * .16, .0009, .02), jasne = 0.;
  for (float i = 0.; i < uProbek; i++) {
    float a = i * 2.39996 + obrot, r = sqrt((i + .5) / uProbek) * r0;
    jasne += step(s.z - .0004, textureLod(uCien, s.xy + r * vec2(cos(a), sin(a)), 0.).r);
  }
  return jasne / uProbek;
}

uniform vec3 uOko, uPatrz;
uniform vec2 uOstrosc; // odległość ostrości, przysłona
/** Rozmycie zależne od odległości: 0,5 ostre, 0 blisko, 1 daleko. */
float rozmycie(vec3 p) {
  float d = max(dot(p - uOko, uPatrz), 1.);
  return .5 + .5 * clamp((d - uOstrosc.x) / d * uOstrosc.y, -1., 1.);
}
`;

/** Wspólne dla wszystkich brył: położenie na ekranie w każdym przebiegu. */
const RZUT = `
uniform mat4 uModel, uKamera;
uniform float uLustro; // -1: odbicie w stole
out vec3 vP, vN;
void ustaw(vec3 p, vec3 n) {
  vP = p;
  vN = n;
  gl_Position = uKamera * vec4(p.xy, p.z * uLustro, 1.);
}
`;

export const KORALIK_VS = `${NAGLOWEK}
layout(location=0) in vec2 aSiatka;
layout(location=1) in vec3 aPoz;
layout(location=2) in vec3 aOs;
layout(location=3) in vec3 aGora;
layout(location=4) in vec3 aWym;
layout(location=5) in vec4 aUklad; // odbicia x i y, skos, kiedy się pojawia
layout(location=6) in vec4 aBryla; // warstwa zdjęcia (-1: brak), 1 = toczona, wykładnik, fasety
layout(location=7) in vec4 aMaterial; // szorstkość, przejrzystość, wypukłości, rodzaj (1 metal, 2 perła, 3 tygrysie oko)
layout(location=8) in vec3 aKolor;
uniform sampler2D uObrysy;
uniform float uCzas, uWarstw;
${RZUT}
out vec2 vUv;
out vec3 vKolor, vOs, vGora;
out vec3 vLok;
flat out vec4 vBryla, vMat;
const float PI = 3.14159265;

vec3 dysk(float fi, float th) {
  float r = textureLod(uObrysy, vec2(th / (2. * PI) + .5 / 48., (aBryla.x + .5) / uWarstw), 0.).r * 255. / 165.;
  float s = pow(max(sin(fi), 0.), .86), c = cos(fi);
  return vec3(r * s * cos(th) * aWym.x, r * s * sin(th) * aWym.y, (c < 0. ? -1. : 1.) * pow(abs(c), .92) * aWym.z);
}

void main() {
  vec3 p, n;
  if (aBryla.y > .5) {
    float X = -cos(aSiatka.x * PI), a = aSiatka.y * 2. * PI;
    float ro = sqrt(max(0., 1. - pow(abs(X), aBryla.z)));
    vec3 q = vec3(X, ro * sin(a), ro * cos(a));
    p = q * aWym;
    n = normalize(vec3(aBryla.z * pow(abs(X), aBryla.z - 1.) * (X < 0. ? -1. : 1.), 2. * q.y, 2. * q.z) / aWym + vec3(X * .001, 0., 0.));
    vUv = vec2(X, asin(clamp(sin(a), -1., 1.)) / (PI * .5));
    vLok = vec3(X, ro * aWym.y, 1.);
  } else {
    float fi = aSiatka.x * PI, th = aSiatka.y * 2. * PI;
    p = dysk(fi, th);
    vec3 a = dysk(min(fi + .03, PI), th) - dysk(max(fi - .03, 0.), th), b = dysk(fi, th + .05) - dysk(fi, th - .05);
    n = cross(a, b);
    n = dot(n, n) < 1e-9 || sin(fi) < .04 ? vec3(0., 0., cos(fi) < 0. ? -1. : 1.) : normalize(n);
    if (dot(n, p) < 0.) n = -n;
    float t = 1. - abs(1. - fi / (PI * .5));
    float ro = mix(sin(fi), t, .6);
    vUv = ro * vec2(cos(th), sin(th));
    vLok = vec3(p.x / aWym.x, length(p.yz), 0.);
  }
  vUv = vUv * .5 + .5;
  p.xy *= aUklad.xy;
  n.xy *= aUklad.xy;
  float c = cos(aUklad.z), s = sin(aUklad.z);
  mat2 skos = mat2(c, s, -s, c);
  p.xy = skos * p.xy;
  n.xy = skos * n.xy;

  float e = clamp((uCzas - aUklad.w) / .42, 0., 1.);
  float ku = 1. - pow(1. - e, 3.);
  mat3 osie = mat3(aOs, cross(aOs, aGora), aGora);
  vec3 lok = aPoz + osie * p * (e < 1. ? ku * (1. + .25 * sin(e * PI)) : 1.);
  vec3 sw = (uModel * vec4(lok, 1.)).xyz;
  sw.z += (1. - ku) * 26.;
  vOs = mat3(uModel) * aOs;
  vGora = mat3(uModel) * aGora;
  vKolor = aKolor;
  vBryla = aBryla;
  vMat = aMaterial;
  ustaw(sw, normalize(mat3(uModel) * (osie * n)));
  if (e <= 0.) gl_Position = vec4(0., 0., -9., 1.);
}`;

export const DRUT_VS = `${NAGLOWEK}
layout(location=0) in vec3 aP;
layout(location=1) in vec3 aN;
layout(location=2) in vec4 aKolorMat; // kolor i czy metal
${RZUT}
uniform float uCzas, uOd;
out vec4 vKolor;
void main() {
  float e = clamp((uCzas - uOd) / .5, 0., 1.);
  vKolor = aKolorMat;
  vec4 p = uModel * vec4(aP, 1.);
  ustaw(p.xyz, normalize(mat3(uModel) * aN));
  if (e <= 0.) gl_Position = vec4(0., 0., -9., 1.);
}`;

export const ZAWIESZKA_VS = `${NAGLOWEK}
layout(location=0) in vec3 aSiatka; // u, v, strona
uniform sampler2D uWysokosc;
uniform vec4 uKolko; // uszko (u, v), odsunięcie od nici, skala pojawiania
uniform vec3 uWym; // szerokość, wysokość, połowa grubości
${RZUT}
out vec2 vUv;
out float vStrona;
void main() {
  vUv = aSiatka.xy;
  vStrona = aSiatka.z;
  float h = textureLod(uWysokosc, vUv, 0.).r;
  vec2 k = .5 / vec2(textureSize(uWysokosc, 0));
  vec2 d = vec2(textureLod(uWysokosc, vUv + vec2(k.x * 2., 0.), 0.).r - textureLod(uWysokosc, vUv - vec2(k.x * 2., 0.), 0.).r,
                textureLod(uWysokosc, vUv + vec2(0., k.y * 2.), 0.).r - textureLod(uWysokosc, vUv - vec2(0., k.y * 2.), 0.).r);
  d *= uWym.z / (4. * k * uWym.xy);
  vec3 p = vec3((vUv - uKolko.xy) * uWym.xy + vec2(0., uKolko.z), aSiatka.z * h * uWym.z) * uKolko.w;
  vec4 sw = uModel * vec4(p, 1.);
  ustaw(sw.xyz, normalize(mat3(uModel) * vec3(-d * aSiatka.z * aSiatka.z, aSiatka.z)));
}`;

/** Cień i styk ze stołem: sama bryła, a w czerwonym kanale to, jak blisko jest stołu. */
const PUSTE = `${NAGLOWEK}
in vec3 vP;
out vec4 o;
void main() { o = vec4(exp(-max(vP.z, 0.) / 4.), 0, 0, 1); }`;
export const CIEN_FS = PUSTE;
export const CIEN_ZAWIESZKI_FS = `${NAGLOWEK}
in vec3 vP;
in vec2 vUv;
uniform sampler2D uZdjecie;
out vec4 o;
void main() {
  if (texture(uZdjecie, vUv).a < .5) discard;
  o = vec4(exp(-max(vP.z, 0.) / 4.), 0, 0, 1);
}`;

/** Oświetlenie wspólne dla koralików, drutów i zawieszek. */
const OSWIETLENIE = `
struct Material { vec3 barwa; float szorstkosc, przejrzystosc, metal, perla; };
vec3 oswietl(vec3 P, vec3 N, vec3 V, Material m, float zaslona) {
  float nv = clamp(dot(N, V), 0., 1.), nl = dot(N, uSlonce);
  float swiatlo = cien(P, N) * okienko(P);
  // stół zasłania dół bryły i oddaje jej trochę swojego koloru
  float przyStole = exp(-max(P.z, 0.) / 7.);
  float odStolu = mix(1., .3 + .7 * smoothstep(-.9, .5, N.z), przyStole) * zaslona;
  vec3 rozproszone = mix(uZiemia, mix(uBok, uNiebo, .5 + .5 * N.z), smoothstep(-.9, .5, N.z)) * odStolu;
  rozproszone += uKlucz * .92 * max(nl * .88 + .12, 0.) * swiatlo;
  rozproszone += uKontra * .3 * max(dot(N, normalize(vec3(.86, -.28, .42))), 0.) * zaslona;
  vec3 R = reflect(-V, N);
  float lustroWCieniu = mix(1., .35 + .65 * swiatlo, smoothstep(.0, .6, dot(R, uSlonce)));
  vec3 odbicie = studio(R, m.szorstkosc) * mix(zaslona, 1., .35) * lustroWCieniu;
  float brzeg = pow(1. - nv, 5.);
  if (m.metal > .5) {
    // ciemne plansze po bokach, jak przy fotografowaniu biżuterii: bez nich srebro wygląda jak szary plastik
    float plansza = smoothstep(.0, .42, abs(R.z - .22 - .18 * R.x + .1 * R.y));
    vec3 f = m.barwa + (1. - m.barwa) * brzeg * .7;
    return f * mix(m.barwa, vec3(1.), .55) * (odbicie * mix(.2, 1.35, plansza) + rozproszone * .07);
  }
  vec3 c = m.barwa * rozproszone;
  if (m.przejrzystosc > 0.) {
    // światło wchodzi z drugiej strony i zbiera się naprzeciw okna; w środku kamienia kolor jest głębszy
    vec3 w = normalize(-V - N * .85);
    vec3 przez = studio(w, .55) * .55 + uKlucz * .55 * pow(max(dot(w, uSlonce), 0.), 2.);
    vec3 glab = pow(max(m.barwa, .002), vec3(mix(1.25, .8, 1. - nv)));
    c = mix(c, glab * (przez * 1.5 * mix(.6, 1., zaslona) + rozproszone * .4), m.przejrzystosc);
  }
  if (m.perla > .5) {
    // masa perłowa: szeroki, miękki połysk i różowo-zielona poświata przy brzegu
    vec3 mieni = mix(vec3(1.02, .86, .9), vec3(.86, .98, .95), smoothstep(.15, .75, nv + .25 * N.x));
    c = c * mix(vec3(1.), mieni, .55) + studio(R, .5) * .16 * mieni + brzeg * .14 * uBok * mieni;
    return c + odbicie * .11;
  }
  float f = .045 + .955 * brzeg * (1. - m.szorstkosc);
  return c * (1. - f) + odbicie * f * (1. - .75 * m.szorstkosc) * 1.35;
}
/** Wypukłości z jasności zdjęcia. */
vec3 wypukle(vec3 N, vec3 dx, vec3 dy, float h, float hx, float hy) {
  vec3 r1 = cross(dy, N), r2 = cross(N, dx);
  float det = dot(dx, r1);
  vec3 g = (det < 0. ? -1. : 1.) * ((hx - h) * r1 + (hy - h) * r2);
  return normalize(abs(det) * N - g + 1e-9);
}
out vec4 o;
`;

export const KORALIK_FS = `${NAGLOWEK}
${SWIATLO}
in vec3 vP, vN;
in vec2 vUv;
in vec3 vKolor, vOs, vGora, vLok;
flat in vec4 vBryla, vMat;
uniform sampler2DArray uKamienie;
${OSWIETLENIE}
const vec3 LUM = vec3(.3, .59, .11);
void main() {
  vec3 N = normalize(vN), V = normalize(uOko - vP);
  vec3 barwa = vKolor;
  // pochodne liczę zawsze, poza warunkami - inaczej część kart graficznych odrzuca shader
  vec2 a = dFdx(vUv), b = dFdy(vUv);
  vec3 dx = dFdx(vP), dy = dFdy(vP);
  float jest = step(-.5, vBryla.x);
  vec3 uv = vec3(vUv, max(vBryla.x, 0.));
  vec3 z = textureGrad(uKamienie, uv, a, b).rgb;
  barwa *= mix(vec3(1.), z, jest);
  float sila = jest * vMat.z * smoothstep(1.2, .1, length(abs(dx) + abs(dy)));
  N = wypukle(N, dx, dy, dot(z, LUM) * sila, dot(textureGrad(uKamienie, uv + vec3(a, 0.), a, b).rgb, LUM) * sila,
              dot(textureGrad(uKamienie, uv + vec3(b, 0.), a, b).rgb, LUM) * sila);
  vec3 gladka = N;
  if (vBryla.w > 0.) {
    // szlif: ścianki w rzędach wokół nici, mijające się co drugi rząd
    vec3 os = normalize(vOs), bok = normalize(vGora - os * dot(vGora, os)), bok2 = cross(os, bok);
    float szer = asin(clamp(dot(N, os), -1., 1.)), rzad = floor(szer / .52 + .5);
    float krok = 6.28318 / vBryla.w, prz = mod(rzad, 2.) * .5;
    float ka = (floor(atan(dot(N, bok2), dot(N, bok)) / krok + prz + .5) - prz) * krok, t = rzad * .52;
    N = normalize(mix(N, cos(t) * (cos(ka) * bok + sin(ka) * bok2) + sin(t) * os, .86));
  }
  float koniec = abs(vLok.x);
  // styk z sąsiednim koralikiem i otwór na nić
  float zaslona = 1. - .62 * smoothstep(.5, 1.02, koniec) * smoothstep(3.4, .6, vLok.y);
  float otwor = smoothstep(.36, .5, vLok.y);
  if (koniec > .8) zaslona *= mix(.12, 1., otwor);
  Material m = Material(barwa, vMat.x, vMat.y, vMat.w == 1. ? 1. : 0., vMat.w == 2. ? 1. : 0.);
  vec3 c = oswietl(vP, N, V, m, zaslona);
  if (vMat.w == 3.) {
    // wędrujący pasek światła tygrysiego oka
    vec3 H = normalize(V + uSlonce);
    float s = dot(normalize(cross(vOs, vGora) + vGora * .25), H);
    c += barwa * uKlucz * 2.6 * exp(-s * s * 26.) * zaslona;
  }
  if (vBryla.w > 0.) {
    // iskierki na krawędziach szlifu
    vec3 R = reflect(-V, N);
    c += uKlucz * pow(max(dot(R, uSlonce), 0.), 90.) * .9 * zaslona;
  }
  o = vec4(min(c, vec3(9.)), rozmycie(vP));
}`;

export const DRUT_FS = `${NAGLOWEK}
${SWIATLO}
in vec3 vP, vN;
in vec4 vKolor;
${OSWIETLENIE}
void main() {
  vec3 N = normalize(vN), V = normalize(uOko - vP);
  Material m = Material(vKolor.rgb, vKolor.a > .5 ? .16 : .8, 0., vKolor.a, 0.);
  o = vec4(min(oswietl(vP, N, V, m, 1.), vec3(9.)), rozmycie(vP));
}`;

export const ZAWIESZKA_FS = `${NAGLOWEK}
${SWIATLO}
in vec3 vP, vN;
in vec2 vUv;
in float vStrona;
uniform sampler2D uZdjecie;
uniform vec4 uBarwa; // kolor metalu i ile go jest w całości
${OSWIETLENIE}
const vec3 LUM = vec3(.3, .59, .11);
void main() {
  vec4 z = texture(uZdjecie, vUv);
  vec3 V = normalize(uOko - vP), N = normalize(vN);
  // na styku przodu i tyłu powierzchnia ucieka od patrzącego - bez tego powstaje tam świecąca obwódka
  N = normalize(N + V * max(.42 - dot(N, V), 0.));
  vec3 dx = dFdx(vP), dy = dFdy(vP);
  float sila = .13 * smoothstep(.7, .08, length(abs(dx) + abs(dy))) * vStrona;
  vec2 a = dFdx(vUv), b = dFdy(vUv);
  vec3 W = wypukle(N, dx, dy, dot(z.rgb, LUM) * sila, dot(textureGrad(uZdjecie, vUv + a, a, b).rgb, LUM) * sila, dot(textureGrad(uZdjecie, vUv + b, a, b).rgb, LUM) * sila);
  if (z.a < .5) discard;
  // metal bierze światło ze sceny, a ze zdjęcia zostaje rysunek
  float j = dot(z.rgb, LUM);
  vec3 metal = oswietl(vP, W, V, Material(uBarwa.rgb * mix(.45, 1.25, smoothstep(.02, .75, j)), .22, 0., 1., 0.), 1.);
  vec3 emalia = oswietl(vP, N, V, Material(z.rgb * .95, .16, 0., 0., 0.), 1.);
  o = vec4(min(mix(emalia, metal, uBarwa.a), vec3(9.)), rozmycie(vP));
}`;

export const PELNY_VS = `${NAGLOWEK}
out vec2 vUv;
void main() {
  vec2 p = vec2(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1.);
  vUv = p * .5 + .5;
  gl_Position = vec4(p, 1., 1.);
}`;

/** Blat rysowany raz do tekstury: marmur, len i lakier. */
export const WZOR_FS = `${NAGLOWEK}
in vec2 vUv;
uniform float uRodzaj;
out vec4 o;
float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float szum(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3. - 2. * f);
  return mix(mix(h(i), h(i + vec2(1., 0.)), f.x), mix(h(i + vec2(0., 1.)), h(i + 1.), f.x), f.y);
}
float fbm(vec2 p) { float s = 0., a = .5; for (int i = 0; i < 6; i++) { s += a * szum(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p + 3.7; a *= .5; } return s; }
void main() {
  vec2 p = vUv;
  if (uRodzaj < .5) {
    vec2 q = p * 3. + 1.3 * vec2(fbm(p * 3.), fbm(p * 3. + 9.));
    float w1 = 1. - abs(2. * fbm(q * 1.1) - 1.), w2 = 1. - abs(2. * fbm(q * 2.4 + 4.) - 1.);
    // żyła: cienka, ostra linia w miękkiej smudze, miejscami zanikająca
    float gdzie = smoothstep(.34, .66, fbm(p * 5. + 31.));
    float z1 = (pow(w1, 70.) * .8 + pow(w1, 14.) * .22) * gdzie, z2 = pow(w2, 60.) * .5 * (1. - gdzie * .5);
    float chmury = fbm(p * 4. + 20.);
    vec3 c = mix(vec3(.95, .925, .89), vec3(.875, .84, .8), smoothstep(.35, .75, chmury));
    c = mix(c, vec3(.6, .53, .47), clamp(z1 * .8 + z2 * .5, 0., .8));
    c = mix(c, vec3(.8, .62, .4), pow(w1, 9.) * smoothstep(.5, .7, chmury) * .22);
    o = vec4(c * c, 1.);
  } else if (uRodzaj < 1.5) {
    const float N = 44.;
    vec2 q = p * N + .22 * vec2(szum(p * vec2(N, 6.)), szum(p * vec2(6., N) + 7.)), i = floor(q), f = fract(q) - .5;
    bool gora = mod(i.x + i.y, 2.) < 1.;
    vec2 g = gora ? f : f.yx;
    float grub = mix(.82, 1.05, gora ? h(vec2(i.y, 3.)) : h(vec2(i.x, 8.)));
    float wal = sqrt(max(0., 1. - pow(g.y / (.52 * grub), 2.))) * (1. - .55 * pow(abs(g.x) * 2., 3.));
    float nitki = .9 + .2 * szum(vec2(g.x * 3. + i.x * 7., g.y * 22. + i.y * 3.));
    float s = mix(.34, 1., wal) * nitki * mix(.9, 1.06, fbm(p * 5.));
    o = vec4(vec3(.86, .76, .63) * s, 1);
  } else {
    float s = fbm(vec2(p.x * 3., p.y * 34.)) * .6 + fbm(p * vec2(9., 90.)) * .4;
    o = vec4(mix(vec3(.03, .013, .008), vec3(.075, .032, .018), smoothstep(.3, .7, s)), 1);
  }
}`;

export const BLAT_FS = `${NAGLOWEK}
${SWIATLO}
in vec2 vUv;
uniform sampler2D uWzor, uStyk, uOdbicie;
uniform mat4 uOdwrotna; // z ekranu do świata
uniform vec2 uZasieg; // promień sceny (mm), wielkość kafelka
uniform float uPromienStyku, uPolysk;
out vec4 o;
void main() {
  vec4 a = uOdwrotna * vec4(vUv * 2. - 1., 1., 1.);
  vec3 d = normalize(a.xyz / a.w - uOko);
  float t = -uOko.z / min(d.z, -.002);
  vec3 P = uOko + d * t;
  float daleko = max(smoothstep(uZasieg.x * 1.5, uZasieg.x * 4.6, length(P.xy)), step(-.002, d.z));
  vec3 dal = daleko > 0. ? tlo(d) : vec3(0.);
  o = vec4(dal, 1.);
  vec3 N = vec3(0., 0., 1.);
  vec2 q = P.xy / uZasieg.y;
  vec3 barwa = textureGrad(uWzor, q, dFdx(q), dFdy(q)).rgb;
  if (daleko >= 1.) return;
  float swiatlo = cien(P, N) * okienko(P);
  vec2 s = P.xy / uPromienStyku * .5 + .5;
  float ob = 6.28 * los(gl_FragCoord.xy), blisko = 0., szeroko = 0.;
  for (int i = 0; i < 4; i++) {
    vec2 k = vec2(cos(ob + 1.5708 * float(i)), sin(ob + 1.5708 * float(i))) / uPromienStyku;
    blisko += textureLod(uStyk, s + k * .55, 1.).r * .25;
    szeroko += textureLod(uStyk, s + k * 3., 3.4).r * .25;
  }
  float zasl = (1. - .62 * blisko) * (1. - .8 * min(szeroko, 1.));
  vec3 rozproszone = mix(uBok, uNiebo, .82) * zasl + uKlucz * .92 * uSlonce.z * swiatlo * mix(1., zasl, .35);
  vec3 c = barwa * rozproszone;
  if (uPolysk > 0.) {
    float nv = -d.z, f = uPolysk * (.05 + .95 * pow(1. - nv, 5.));
    vec3 R = reflect(d, N);
    vec2 e = vUv;
    vec4 l = vec4(0.);
    for (int i = 0; i < 4; i++) l += .25 * textureLod(uOdbicie, e + .0035 * vec2(cos(ob + 1.5708 * float(i)), sin(ob + 1.5708 * float(i))), .8);
    vec3 pokoj = uNastroj > 1.5 ? tlo(R) * .8 : studio(R, .25);
    c = c * (1. - f) + (mix(pokoj * mix(1., zasl, .6), l.rgb, l.a)) * f;
  }
  o = vec4(mix(c, dal, daleko), rozmycie(P));
}`;

/** Głębia ostrości w połowie rozdzielczości; w kanale alfa zostaje, ile rozmytego pierwszego planu zachodzi na piksel. */
export const ROZMYCIE_FS = `${NAGLOWEK}
in vec2 vUv;
uniform sampler2D uObraz;
uniform vec2 uPiksel;
uniform float uPromien, uKrok, uPoziom;
out vec4 o;
void main() {
  vec4 s = textureLod(uObraz, vUv, 0.);
  float c0 = (s.a * 2. - 1.) * uPromien, r0 = abs(c0);
  vec3 suma = s.rgb;
  float waga = 1., blisko = 0.;
  float r = uKrok;
  for (float kat = 6.2832 * fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))); r < uPromien; kat += 2.39996323) {
    vec4 p = textureLod(uObraz, vUv + vec2(cos(kat), sin(kat)) * uPiksel * r, uPoziom * smoothstep(1., 6., r));
    float c = (p.a * 2. - 1.) * uPromien, rp = abs(c);
    if (c > c0) rp = min(rp, r0 * 2.);
    float m = smoothstep(r - .7, r + .7, rp);
    suma += mix(suma / waga, p.rgb, m);
    if (c < c0 - 1.5) blisko += m;
    waga += 1.;
    r += uKrok / r;
  }
  o = vec4(suma / waga, blisko / waga);
}`;

/** Obiektyw: składa ostry obraz z rozmytym, dodaje poświatę najjaśniejszych punktów i kontrast jak na zdjęciu. */
export const OBIEKTYW_FS = `${NAGLOWEK}
in vec2 vUv;
uniform sampler2D uObraz, uRozmyte;
uniform float uPromien, uEkspozycja, uWieczor;
out vec4 o;
void main() {
  vec4 s = textureLod(uObraz, vUv, 0.);
  vec3 c = s.rgb;
  if (uPromien > .5) {
    vec4 b = textureLod(uRozmyte, vUv, 0.);
    c = mix(c, b.rgb, max(smoothstep(.5, 2.4, abs(s.a * 2. - 1.) * uPromien), smoothstep(.02, .4, b.a)));
  }
  vec3 blask = textureLod(uObraz, vUv, 3.).rgb * .3 + textureLod(uObraz, vUv, 4.5).rgb * .35 + textureLod(uObraz, vUv, 6.).rgb * .35;
  c = mix(c, blask, .05 + .05 * uWieczor);
  c *= uEkspozycja;
  vec2 v = vUv - .5;
  c *= 1. - dot(v, v) * .42;
  // krzywa ACES
  c = clamp((c * (2.51 * c + .03)) / (c * (2.43 * c + .59) + .14), 0., 1.);
  c = pow(c, vec3(1. / 2.2));
  o = vec4(c + (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - .5) / 255., 1.);
}`;
