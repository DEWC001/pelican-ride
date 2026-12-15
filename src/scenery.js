import * as THREE from 'three'

export const noise = seed => THREE.MathUtils.euclideanModulo(Math.sin(seed * 273.15) * 7517.3, 1)

export function texture(width, height, draw) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  draw(canvas.getContext('2d'), width, height)
  const map = new THREE.CanvasTexture(canvas)
  map.colorSpace = THREE.SRGBColorSpace
  map.wrapS = map.wrapT = THREE.RepeatWrapping
  map.anisotropy = 4
  return map
}

export function ground(world, color, depth, width, elevation = 0, map = null) {
  const plane = new THREE.Mesh(new THREE.PlaneGeometry(520, width), new THREE.MeshBasicMaterial({ color, map }))
  plane.rotation.x = -Math.PI / 2
  plane.position.set(0, elevation, depth)
  world.add(plane)
  return plane
}

const shapes = {
  block: new THREE.BoxGeometry(),
  ball: new THREE.SphereGeometry(.5, 12, 8),
  leaf: new THREE.SphereGeometry(.5, 6, 4),
  pole: new THREE.CylinderGeometry(.5, .5, 1, 12),
  cone: new THREE.ConeGeometry(.5, 1, 12),
  rock: new THREE.DodecahedronGeometry(.5),
  tower: new THREE.CylinderGeometry(.405, .5, 1, 20)
}
const plaster = new THREE.MeshLambertMaterial()
export function scenery(material = plaster) {
  const batches = new Map()
  const transform = new THREE.Object3D()
  function add(type, color, position, size, rotation = [0, 0, 0]) {
    transform.position.set(...position)
    transform.scale.set(...size)
    transform.rotation.set(...rotation)
    transform.updateMatrix()
    if (!batches.has(type)) batches.set(type, [])
    batches.get(type).push({ matrix: transform.matrix.clone(), color: new THREE.Color(color) })
  }
  function build(parent) {
    for (const [type, pieces] of batches) {
      const batch = new THREE.InstancedMesh(shapes[type], material, pieces.length)
      pieces.forEach((piece, index) => {
        batch.setMatrixAt(index, piece.matrix)
        batch.setColorAt(index, piece.color)
      })
      parent.add(batch)
    }
    batches.clear()
  }
  return { add, build }
}
