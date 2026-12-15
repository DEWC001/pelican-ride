import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

export const tau = Math.PI * 2
export const vec = value => new THREE.Vector3(...value)
export const paint = (color, roughness = .57, metalness = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness })
export const flat = color => new THREE.MeshBasicMaterial({ color })
const materials = new Map()
const sphere = new THREE.SphereGeometry(1, 48, 32)
const cylinder = new THREE.CylinderGeometry(1, 1, 1, 24)

export function group(parent, position = [0, 0, 0]) {
  const node = new THREE.Group()
  parent.add(node)
  node.position.set(...position)
  return node
}

export function mesh(parent, geometry, material, position = [0, 0, 0]) {
  if (!material.isMaterial) {
    if (!materials.has(material)) materials.set(material, paint(material))
    material = materials.get(material)
  }
  const node = new THREE.Mesh(geometry, material)
  node.position.set(...position)
  node.castShadow = node.receiveShadow = true
  parent.add(node)
  return node
}

export function oval(parent, material, position, size, angle = 0) {
  const node = mesh(parent, sphere, material, position)
  node.scale.set(...size)
  node.rotation.z = angle
  return node
}

export function box(parent, material, position, size, radius) {
  return mesh(parent, new RoundedBoxGeometry(...size, 4, radius), material, position)
}

const up = new THREE.Vector3(0, 1, 0)
export function connect(node, from, to, radius) {
  const direction = vec(to).sub(vec(from))
  node.position.copy(vec(from).addScaledVector(direction, .5))
  node.scale.set(radius, direction.length(), radius)
  node.quaternion.setFromUnitVectors(up, direction.normalize())
  return node
}

export function rod(parent, material, from, to, radius) {
  return connect(mesh(parent, cylinder, material), from, to, radius)
}

export function tube(parent, material, points, radius, steps = 32) {
  const curve = new THREE.CatmullRomCurve3(points.map(vec))
  return mesh(parent, new THREE.TubeGeometry(curve, steps, radius, 12), material)
}

export function ring(parent, material, position, radius, thickness, arc = tau) {
  return mesh(parent, new THREE.TorusGeometry(radius, thickness, 16, Math.ceil(112 * arc / tau), arc), material, position)
}

export function surface(parent, material, rows, columns, sample) {
  const positions = [], indices = []
  for (let row = 0; row <= rows; row++) {
    for (let column = 0; column <= columns; column++) {
      positions.push(...sample(row / rows, column / columns))
      if (row && column) {
        const end = row * (columns + 1) + column
        indices.push(end - columns - 2, end - columns - 1, end, end - columns - 2, end, end - 1)
      }
    }
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  const node = mesh(parent, geometry, material)
  node.material.side = THREE.DoubleSide
  return node
}

export function loft(parent, material, sections, vertical = false) {
  const curves = sections[0].map((_, index) => new THREE.CatmullRomCurve3(
    sections.map((section, step) => new THREE.Vector3(step, section[index], 0)), false, 'catmullrom', .45))
  let values
  return surface(parent, material, sections.length * 5, 48, (along, around) => {
    if (!around) values = curves.map(curve => curve.getPoint(along).y)
    const [axis, offset, width, depth, lateral = 0] = values
    const cross = offset + width * Math.cos(around * tau)
    const side = lateral + depth * Math.sin(around * tau)
    return vertical ? [cross, axis, side] : [axis, cross, side]
  })
}
