import * as THREE from 'three'

/** Reflejos: un cuarto oscuro con una ventana fría y dos lámparas cálidas. */
export const roomReflections = (renderer: THREE.WebGLRenderer) => {
  const s = new THREE.Scene()
  s.background = new THREE.Color('#161a19')
  const panel = (color: string, power: number, w: number, h: number, at: [number, number, number]) => {
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(power), side: THREE.DoubleSide }),
    )
    m.position.set(...at)
    m.lookAt(0, 0, 0)
    s.add(m)
  }
  panel('#ffd9a8', 7, 2.2, 5, [-5, 2.6, 3.4])
  panel('#a9c8e0', 3.4, 1.5, 4.4, [5.4, 2, 2])
  panel('#ffb06a', 2.2, 7, 1, [0, 6, -1])
  panel('#6b3c26', 1, 12, 12, [0, -4, 0])
  const pmrem = new THREE.PMREMGenerator(renderer)
  const env = pmrem.fromScene(s, 0.03).texture
  pmrem.dispose()
  return env
}
