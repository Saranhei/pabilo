/** El cielo de la ventana: luna, nubes y sorpresas. Un solo dibujo en la placa de video, con el paisaje pintado encima. */
import * as THREE from 'three'
import { nextAct, randomMoon, type Act, type SkyEvent } from '../domain/sky'
import { landscapeCanvas } from './landscape'

const FRAGMENT = /* glsl */ `
varying vec2 vUv;
uniform sampler2D uLand;
uniform float uTime, uRain, uStars, uAurora, uLanterns, uFlies, uPhase, uGlow;
uniform vec3 uMoon, uMoonColor;
const float ASPECT = .8;
const float LAKE = .292;

float h1(float n){ return fract(sin(n * 127.1) * 43758.5453); }
float h2(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
  return mix(mix(h2(i), h2(i+vec2(1,0)), f.x), mix(h2(i+vec2(0,1)), h2(i+vec2(1,1)), f.x), f.y); }
float fbm(vec2 p){ float a = .5, s = 0.; for (int i = 0; i < 4; i++) { s += a * noise(p); p = p * 2.03 + 17.; a *= .5; } return s; }

vec3 sky(vec2 uv){
  vec2 q = vec2(uv.x * ASPECT, uv.y);
  vec2 m = vec2(uMoon.x * ASPECT, uMoon.y);
  float y = clamp((uv.y - .3) / .7, 0., 1.);
  // Pinceladas largas: el cielo no es un degradé liso.
  float brush = fbm(vec2(q.x * 3. + q.y * 2., q.y * 15.) + fbm(q * 4.) * 1.6);
  vec3 c = mix(vec3(.25, .29, .47), vec3(.035, .065, .17), pow(y, .75));
  c *= .78 + brush * .46;
  float clear = 1. - uRain * .96;
  float lightOfMoon = .25 + .75 * (.5 + .5 * cos(uPhase * 3.14159));

  // Vía láctea y estrellas.
  float band = exp(-pow((q.x * .75 + q.y - 1.12) * 4.2, 2.));
  c += vec3(.2, .19, .3) * band * fbm(q * 9.) * .75 * clear * y;
  for (int L = 0; L < 2; L++) {
    float s = L == 0 ? 38. : 74.;
    vec2 g = q * s; vec2 id = floor(g);
    float r = h2(id + float(L) * 31.);
    vec2 o = vec2(h2(id + 3.1), h2(id + 7.7)) * .7 + .15;
    float big = L == 0 ? .17 : .22;
    float tw = .6 + .4 * sin(uTime * (1. + r * 3.) + r * 60.);
    c += mix(vec3(.75, .85, 1.), vec3(1., .88, .7), h2(id + 1.3)) * smoothstep(big, 0., length(fract(g) - o)) * step(.9 - band * .12, r) * tw * clear * smoothstep(.0, .25, y);
  }

  if (uAurora > .01) {
    for (int i = 0; i < 3; i++) {
      float f = float(i);
      float w = fbm(vec2(q.x * 2.3 + f * 9. + uTime * .035, uTime * .05 + f)) - .5;
      float y0 = .5 + f * .1 + w * .32 + .035 * sin(q.x * 9. + uTime * .25 + f * 2.);
      float d = q.y - y0;
      float ray = .35 + .65 * noise(vec2(q.x * 46. + w * 26., uTime * .32 + f * 5.));
      float veil = smoothstep(-.016, .012, d) * exp(-max(d, 0.) * (5.2 + f * 1.6)) * ray * (.35 + fbm(vec2(q.x * 4. - uTime * .06, f * 3.)) * 1.1);
      vec3 col = mix(vec3(.18, .95, .52), vec3(.52, .28, .9), smoothstep(.0, .26, d));
      c += col * veil * uAurora * .72;
    }
  }

  // La luna es una bola iluminada de costado: de ahí salen todas las fases.
  vec2 p = (q - m) / uMoon.z;
  float r = length(p);
  if (r < 1.03) {
    vec3 n = vec3(p, sqrt(max(0., 1. - r * r)));
    float a = uPhase * 3.14159;
    float lit = smoothstep(-.04, .2, dot(n, vec3(sin(a), .1, cos(a))));
    vec2 sp = p / (1. + n.z * .55);
    float seas = smoothstep(.42, .66, fbm(sp * 2.6 + 4.));
    float pits = 0.;
    for (int i = 0; i < 7; i++) { float fi = float(i); vec2 o = vec2(h1(fi + 2.), h1(fi + 9.)) * 1.5 - .75; float s = .07 + .13 * h1(fi + 5.);
      float e = length(sp - o * .8) / s; pits += smoothstep(1.15, .95, e) * smoothstep(.6, 1., e) * .07 - smoothstep(.95, .4, e) * .09; }
    vec3 face = uMoonColor * (1. - seas * .3 + pits + (fbm(sp * 11.) - .5) * .2);
    c = mix(c, mix(vec3(.085, .105, .19) + uMoonColor * .02, face, lit), smoothstep(1.03, .97, r) * (1. - uRain * .9));
  }
  c += uMoonColor * (.34 * exp(-max(r - 1., 0.) * 1.5) + .1 * exp(-max(r - 1., 0.) * .32)) * step(1., r) * lightOfMoon * (1. - uRain * .75);

  // Nubes: pocas con cielo despejado, todo cubierto cuando llueve.
  float cl = fbm(vec2(q.x * 2.4 - uTime * .012, q.y * 6.5) + fbm(q * 3. + uTime * .01));
  float cover = mix(smoothstep(.56, .86, cl) * .5, .55 + .45 * smoothstep(.25, .75, cl), uRain);
  vec3 cloud = mix(vec3(.17, .2, .31), vec3(.5, .54, .66), smoothstep(.4, .95, cl) * mix(lightOfMoon * .8, .35, uRain));
  cloud += uMoonColor * .22 * exp(-r * .5) * (1. - uRain);
  c = mix(c, cloud, cover * smoothstep(.02, .3, y));

  if (uStars > .01) {
    for (int i = 0; i < 9; i++) {
      float fi = float(i);
      float k = uTime * (.16 + .05 * h1(fi)) + h1(fi + 4.) * 7.;
      float n = floor(k), t = fract(k) / .24;
      if (t > 1.) continue;
      vec2 from = vec2(.15 + h1(n * 3.1 + fi) * .95, .68 + h1(n * 5.7 + fi * 2.) * .34);
      vec2 dir = normalize(vec2(-.8, -.42 - .15 * h1(n + fi)));
      vec2 head = from + dir * t * .62;
      vec2 v = q - head;
      float along = clamp(dot(v, -dir), 0., .2 * sin(t * 3.14));
      float d = length(v + dir * along);
      float tail = 1. - along / .2;
      c += vec3(.85, .93, 1.) * (smoothstep(.0042 * tail + .0006, 0., d) * tail * 1.5 + .00006 / (dot(v, v) + .00006)) * sin(t * 3.14) * uStars;
    }
  }

  if (uLanterns > .01) {
    for (int i = 0; i < 18; i++) {
      float fi = float(i), z = h1(fi + 1.);
      float t = fract(h1(fi + 12.) + uTime * (.008 + .009 * z));
      vec2 o = vec2((h1(fi + 30.) + .035 * sin(uTime * .3 + fi)) * ASPECT, mix(.27, 1.06, t));
      float s = mix(.0065, .017, z);
      vec2 v = (q - o) / s;
      v.x *= 1.12 - .16 * v.y;
      float body = smoothstep(1.12, .88, pow(pow(abs(v.x), 3.) + pow(abs(v.y) * .78, 3.), .333));
      float fire = exp(-pow(v.y + .75, 2.) * 1.1);
      float ribs = .9 + .1 * sin(v.x * 9.);
      float fl = (.86 + .14 * sin(uTime * 5. + fi * 9.)) * uLanterns * smoothstep(0., .07, t);
      c = mix(c, mix(vec3(.86, .34, .1), vec3(1., .87, .48), fire) * ribs, body * fl);
      c += vec3(1., .5, .16) * .34 * exp(-dot(v, v) * .22) * fl;
    }
  }
  return c;
}

void main(){
  vec2 uv = vUv;
  float paper = h2(floor(uv * vec2(820., 1020.))) - .5;
  vec3 c;
  vec4 land = texture2D(uLand, uv);
  if (land.a > .995) c = vec3(0.);
  else if (uv.y > LAKE) c = sky(uv);
  else {
    // El lago refleja el mismo cielo, con ondas que se agrandan hacia la orilla de acá.
    float depth = (LAKE - uv.y) / .17;
    float wave = noise(vec2(uv.x * 9., uv.y * 190. - uTime * .55)) - .5 + (noise(vec2(uv.x * 26., uv.y * 420. + uTime * .8)) - .5) * .5;
    vec2 mirror = vec2(uv.x + wave * .035 * (.4 + depth), LAKE + depth * .66 + .05 + wave * .03);
    c = sky(mirror) * vec3(.6, .68, .78) + wave * .05;
    // Camino de luz debajo de la luna.
    float path = exp(-pow((uv.x - uMoon.x) * (13. - depth * 5.), 2.));
    c += uMoonColor * path * smoothstep(.12, .5, wave + .12) * .5 * (1. - uRain * .9) * (.35 + .65 * cos(uPhase * 1.5));
    c *= .9 + .22 * smoothstep(.0, .2, depth);
  }
  vec3 ground = land.rgb / max(land.a, .01);
  ground *= .82 + uMoonColor * .36 * (.5 + .5 * cos(uPhase * 3.14159)) * (1. - uRain * .5);
  ground += vec3(.05, .3, .17) * uAurora * .28 * (.3 + ground * 3.);
  ground = mix(ground, ground * vec3(.66, .74, .86), uRain);
  c = mix(c, ground, land.a);

  if (uFlies > .01) {
    vec2 q = vec2(uv.x * ASPECT, uv.y);
    for (int i = 0; i < 24; i++) {
      float fi = float(i), a = h1(fi + 3.) * 6.28, z = h1(fi + 8.);
      vec2 o = vec2(h1(fi + 21.) * ASPECT, .05 + h1(fi + 17.) * .33);
      o += vec2(sin(uTime * (.22 + z * .2) + a) * .07 + sin(uTime * .9 + a * 3.) * .012, sin(uTime * (.3 + z * .2) + a * 2.) * .045);
      float on = pow(max(0., sin(uTime * (.8 + z) + a * 5.)), 1.6) * uFlies;
      float d = length(q - o) / mix(.0035, .0075, z);
      c += vec3(.86, 1., .36) * on * (smoothstep(1., .2, d) + .32 * exp(-d * d * .05));
    }
  }

  if (uRain > .01) {
    for (int i = 0; i < 3; i++) {
      float f = float(i), s = 46. + f * 34.;
      vec2 g = vec2(uv.x * s + uv.y * (5. - f), uv.y * (2.6 + f * .7));
      float col = floor(g.x), r = h1(col + f * 57.);
      float fall = fract(g.y + uTime * (2.3 + r * .9) + r * 9.);
      c += vec3(.6, .7, .86) * step(.55, r) * smoothstep(.5, .1, abs(fract(g.x) - .5)) * smoothstep(0., .03, fall) * smoothstep(.26, .03, fall) * (.3 - f * .07) * uRain;
    }
    // Gotas apoyadas en el vidrio; algunas resbalan.
    for (int i = 0; i < 2; i++) {
      float s = i == 0 ? 17. : 34.;
      vec2 g = uv * vec2(s * ASPECT, s); g.y += step(.72, h1(floor(g.x) + float(i) * 9.)) * uTime * .35;
      vec2 id = floor(g); float r = h2(id + float(i) * 13.);
      vec2 v = fract(g) - .5 - (vec2(h2(id + 5.), h2(id + 9.)) - .5) * .5;
      v.y *= .8; float rad = .05 + .13 * h2(id + 2.); float d = length(v) / rad;
      float drop = smoothstep(1., .8, d) * step(.62, r) * uRain;
      c = mix(c, c * .6 + vec3(.3, .36, .46) * smoothstep(.1, -1., v.y / rad), drop * .75);
      c += vec3(.95) * smoothstep(.34, .1, length(v / rad - vec2(-.3, .4))) * drop * .6;
    }
  }
  // Grano de papel y el reflejo tibio de las velas en el vidrio.
  c *= 1. + paper * .07;
  c += vec3(.3, .14, .05) * uGlow * .32 * exp(-length((uv - vec2(.5, .06)) * vec2(1.5, 2.6)) * 2.2);
  gl_FragColor = vec4(c, 1.);
}`

const UNIFORM: Record<SkyEvent, string> = { lluvia: 'uRain', estrellas: 'uStars', aurora: 'uAurora', linternas: 'uLanterns', luciernagas: 'uFlies' }
const EASE = 7 // segundos que tarda cada cosa en llegar y en irse

export class Night {
  readonly mesh: THREE.Mesh
  /** Cuánto hay de cada cosa ahora, de 0 a 1. La habitación también lo usa. */
  readonly level: Record<SkyEvent, number> = { lluvia: 0, estrellas: 0, aurora: 0, linternas: 0, luciernagas: 0 }
  private material: THREE.ShaderMaterial
  private act: Act | null = null
  private last: SkyEvent | null = null
  private forced: SkyEvent | null = null

  constructor(w: number, h: number) {
    const land = new THREE.CanvasTexture(landscapeCanvas())
    land.anisotropy = 4
    const u = Object.fromEntries(['uTime', 'uPhase', 'uGlow', ...Object.values(UNIFORM)].map((k) => [k, { value: 0 }]))
    this.material = new THREE.ShaderMaterial({
      uniforms: { ...u, uLand: { value: land }, uMoon: { value: new THREE.Vector3() }, uMoonColor: { value: new THREE.Color() } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: FRAGMENT,
    })
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), this.material)
  }

  /** Otra noche: otra luna, y la primera sorpresa llega enseguida. `forced` deja una fija, para mirarla. */
  begin(now: number, forced: SkyEvent | null) {
    const moon = randomMoon(Math.random)
    const u = this.material.uniforms
    u.uMoon.value.set(moon.x, moon.y, moon.size)
    u.uPhase.value = moon.phase
    // Los colores de este dibujo ya están listos para la pantalla: no se convierten.
    u.uMoonColor.value.setStyle(moon.color, THREE.LinearSRGBColorSpace)
    this.forced = forced
    this.last = null
    this.act = nextAct(Math.random, now, null, [6, 16])
    for (const e of Object.keys(this.level) as SkyEvent[]) this.level[e] = e === forced ? 1 : 0
  }

  animate(now: number, dt: number, glow: number, calm: boolean) {
    if (!this.act) return
    if (now > this.act.end + EASE) {
      this.last = this.act.events[0]
      this.act = nextAct(Math.random, now, this.last)
    }
    const u = this.material.uniforms
    u.uTime.value = calm ? 40 : now
    u.uGlow.value = glow
    for (const e of Object.keys(this.level) as SkyEvent[]) {
      // Con «reducir movimiento» activado quedan la luna y la aurora, quietas.
      const allowed = !calm || e === 'aurora'
      const on = allowed && (this.forced ? e === this.forced : now > this.act.start && now < this.act.end && this.act.events.includes(e))
      this.level[e] = THREE.MathUtils.clamp(this.level[e] + (on ? dt : -dt) / EASE, 0, 1)
      u[UNIFORM[e]].value = THREE.MathUtils.smoothstep(this.level[e], 0, 1)
    }
  }
}
