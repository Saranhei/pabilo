import * as THREE from 'three'
import type { WaxStyle } from '../domain/catalog'

const NOISE = /* glsl */ `
float hash(vec3 p){ p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float noise(vec3 x){ vec3 i = floor(x), f = fract(x); f = f*f*(3.-2.*f);
  return mix(mix(mix(hash(i), hash(i+vec3(1,0,0)), f.x), mix(hash(i+vec3(0,1,0)), hash(i+vec3(1,1,0)), f.x), f.y),
             mix(mix(hash(i+vec3(0,0,1)), hash(i+vec3(1,0,1)), f.x), mix(hash(i+vec3(0,1,1)), hash(i+vec3(1,1,1)), f.x), f.y), f.z); }
`
/** Relieve hecho con ruido: inclina la luz según la pendiente, sin sumar triángulos. */
const BUMP = /* glsl */ `
vec3 bumped(vec3 n, float h, float k){
  vec3 sx = dFdx(vViewPosition), sy = dFdy(vViewPosition);
  vec3 r1 = cross(sy, n), r2 = cross(n, sx);
  float det = dot(sx, r1);
  return normalize(abs(det) * n + k * sign(det) * (dFdx(h) * r1 + dFdy(h) * r2));
}
float grain(vec3 p){ return noise(p) * .6 + noise(p * 2.3 + 5.) * .4; }
`

/** Suma textura a un material: cuánto relieve tiene, y cuánto cambia el tono de un punto a otro. */
const addGrain = (s: THREE.WebGLProgramParametersWithUniforms, scale: string, relief: number, tone: number) => {
  s.vertexShader = s.vertexShader
    .replace('#include <common>', '#include <common>\nvarying vec3 vGrain;')
    .replace('#include <begin_vertex>', '#include <begin_vertex>\nvGrain = position;')
  s.fragmentShader = s.fragmentShader
    .replace('#include <common>', `#include <common>\nvarying vec3 vGrain;\n${NOISE}${BUMP}`)
    .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      float gr = grain(vGrain * ${scale});
      normal = bumped(normal, gr, ${relief.toFixed(4)});`)
    .replace('#include <roughnessmap_fragment>', `diffuseColor.rgb *= ${(1 - tone / 2).toFixed(3)} + grain(vGrain * ${scale} * .6) * ${tone.toFixed(3)};
      #include <roughnessmap_fragment>`)
}

const STYLE_INDEX: Record<WaxStyle, number> = { lisa: 0, degrade: 1, capas: 2, marmolada: 3 }

export type WaxUniforms = {
  uA: { value: THREE.Color }
  uB: { value: THREE.Color }
  uStyle: { value: number }
  uGlitter: { value: number }
  uBase: { value: number }
  uFill: { value: number }
  uLevel: { value: number }
  uFlame: { value: THREE.Vector3 }
  uGlow: { value: number } // 0 apagada, 1 encendida: la cera se trasluce cerca de la llama
  uPool: { value: number } // radio de la cera derretida
}

export const waxUniforms = (): WaxUniforms => ({
  uA: { value: new THREE.Color() }, uB: { value: new THREE.Color() }, uStyle: { value: 0 }, uGlitter: { value: 0 },
  uBase: { value: 0 }, uFill: { value: 1 }, uLevel: { value: 1 }, uFlame: { value: new THREE.Vector3() },
  uGlow: { value: 0 }, uPool: { value: 0 },
})

export const setWax = (u: WaxUniforms, wax: { style: WaxStyle; a: string; b: string; glitter: boolean }) => {
  u.uA.value.set(wax.a)
  u.uB.value.set(wax.b)
  u.uStyle.value = STYLE_INDEX[wax.style]
  u.uGlitter.value = wax.glitter ? 1 : 0
}

export const waxMaterial = (u: WaxUniforms) => {
  const m = new THREE.MeshPhysicalMaterial({ roughness: 0.55, clearcoat: 0.25, clearcoatRoughness: 0.45 })
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u)
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vLocal;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvLocal = position;')
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', /* glsl */ `#include <common>
        varying vec3 vLocal;
        uniform vec3 uA, uB, uFlame;
        uniform float uStyle, uGlitter, uBase, uFill, uLevel, uGlow, uPool;
        ${NOISE}
        ${BUMP}
        vec3 waxColor(vec3 p){
          float h = clamp((p.y - uBase) / (uFill - uBase), 0., 1.);
          float w = noise(p * 2.3) - .5;
          if (uStyle < .5) return uA * (1. + w * .07);
          if (uStyle < 1.5) return mix(uB, uA, smoothstep(.08, .92, h + w * .1));
          if (uStyle < 2.5) { float k = (h + w * .035) * 5.; float e = abs(fract(k) - .5) * 2.;
            float odd = mod(floor(k), 2.); return mix(uA, uB, mix(.5, odd, smoothstep(0., .05, 1. - e))); }
          vec3 q = p * 1.9 + 2.4 * vec3(noise(p * 1.5), noise(p * 1.5 + 7.), noise(p * 1.5 + 13.));
          float v = noise(q * 1.3) * .65 + noise(q * 3.1) * .35;
          return mix(uA, uB, smoothstep(.38, .6, v));
        }
        float waxMelt(vec3 p){ return uPool <= 0. ? 0. :
          smoothstep(uPool, uPool * .88, length(p.xz) + (noise(p * 5.) - .5) * .05) * smoothstep(.07, .03, uLevel - p.y); }`)
      .replace('#include <color_fragment>', /* glsl */ `#include <color_fragment>
        float melt = waxMelt(vLocal);
        diffuseColor.rgb = waxColor(vLocal) * (1. - .22 * melt);
        vec3 cell = vLocal * 62.;
        float spark = step(.98, hash(floor(cell))) * smoothstep(.5, .28, length(fract(cell) - .5)) * uGlitter;`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor = mix(roughnessFactor, .06, melt);
        roughnessFactor = mix(roughnessFactor, .2, spark);`)
      .replace('#include <normal_fragment_maps>', /* glsl */ `#include <normal_fragment_maps>
        normal = bumped(normal, grain(vLocal * vec3(9., 15., 9.)) + noise(vLocal * 46.) * .22, .0045 * (1. - melt));`)
      .replace('#include <emissivemap_fragment>', /* glsl */ `#include <emissivemap_fragment>
        float dF = distance(vLocal, uFlame);
        vec3 warm = mix(diffuseColor.rgb, vec3(1., .5, .16), .35);
        totalEmissiveRadiance += warm * uGlow * (1.1 * exp(-dF * 2.7) + .12 * exp(-dF * .9));
        float tw = hash(floor(vLocal * 62.) + floor(cameraPosition * 9.));
        totalEmissiveRadiance += vec3(1., .86, .55) * spark * (.12 + tw * tw * .9);`)
  }
  return m
}

/** Vidrio liviano: más opaco en los bordes, como el de verdad, sin el costo de la refracción. */
export const glassMaterial = (tint: THREE.ColorRepresentation, clear: boolean, side: THREE.Side) => {
  const m = new THREE.MeshPhysicalMaterial({
    color: tint, roughness: 0.04, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 1.5,
    transparent: true, depthWrite: false, side, opacity: clear ? 0.05 : 0.34,
  })
  const edge = clear ? 0.42 : 0.5
  m.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', /* glsl */ `
      float facing = abs(dot(normalize(vViewPosition), normal));
      float rim = pow(1. - facing, 2.6);
      float shine = clamp(min(outgoingLight.r, min(outgoingLight.g, outgoingLight.b)) - .2, 0., 1.);
      diffuseColor.a = clamp(opacity + rim * ${edge.toFixed(2)} + shine * .55, 0., .93);
      #include <opaque_fragment>`)
  }
  m.customProgramCacheKey = () => `vidrio-${clear}`
  return m
}

export const flameMaterial = () =>
  new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    uniforms: { uTime: { value: 0 }, uLife: { value: 0 }, uCalm: { value: 1 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: /* glsl */ `
      varying vec2 vUv; uniform float uTime, uLife, uCalm;
      ${NOISE}
      void main(){
        float y = vUv.y / max(.02, uLife * (.93 + uCalm * .07 * sin(uTime * 5.3) * noise(vec3(uTime * 2., 0., 0.))));
        if (y > 1.) discard;
        float sway = (noise(vec3(uTime * 1.5, y * 1.3, 2.)) - .5) * y * y * .75 * uCalm;
        float x = (vUv.x - .5) * 2. + sway;
        float w = 1.28 * pow(y + .015, .62) * pow(1. - y, .82);
        float d = abs(x) / max(w, .001);
        float body = smoothstep(1., .45, d);
        float core = smoothstep(.72, .05, d) * smoothstep(.03, .3, y);
        vec3 c = mix(vec3(1., .33, .05), vec3(1., .72, .28), smoothstep(1., .3, d));
        c = mix(c, vec3(1., .95, .76), core);
        float blue = smoothstep(.2, .0, y) * smoothstep(1.1, .4, d);
        c = mix(c, vec3(.16, .3, 1.), blue * .8);
        float dark = smoothstep(.2, .02, abs(x)) * smoothstep(.2, .05, y) * .55;
        float a = body * smoothstep(1., .72, y) * (1. - dark) * mix(1., .55, blue);
        gl_FragColor = vec4(c * 1.35, a * smoothstep(0., .15, uLife));
      }`,
  })

/** Cuánta llama hay. La cera deja pasar luz: sin esto, el lado que no mira a la llama queda negro. */
export const moldGlow = { value: 0 }

/** Cera de los moldecitos: tiñe solo las partes blancas del modelo, así los ojos y las manchas no cambian. */
export const moldMaterial = (color = '#ffffff') => {
  const m = new THREE.MeshPhysicalMaterial({
    vertexColors: true, color, roughness: 0.48, clearcoat: 0.25, clearcoatRoughness: 0.4, side: THREE.DoubleSide,
  })
  m.onBeforeCompile = (s) => {
    addGrain(s, '26.', 0.0035, 0.16)
    s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>',
      'diffuseColor.rgb = mix(vColor.rgb, diffuseColor.rgb, step(.995, min(vColor.r, min(vColor.g, vColor.b))));')
      .replace('#include <common>', '#include <common>\nuniform float uMoldGlow;')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += diffuseColor.rgb * vec3(.42, .27, .16) * uMoldGlow;')
    s.uniforms.uMoldGlow = moldGlow
  }
  m.customProgramCacheKey = () => 'molde'
  return m
}

/** Flores y frutas secas: arrugadas y con el color disparejo. */
export const driedMaterial = () => {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, side: THREE.DoubleSide })
  m.onBeforeCompile = (s) => addGrain(s, 'vec3(44., 30., 44.)', 0.006, 0.55)
  m.customProgramCacheKey = () => 'seco'
  return m
}
