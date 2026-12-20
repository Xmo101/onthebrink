import test from 'node:test'
import assert from 'node:assert/strict'
import * as THREE from 'three'
import { createRiderShadow } from '../src/rider-shadow.js'
import { Run } from '../src/run.js'

test('the airborne shadow follows the pose, lands on the grade and hides with its skater', () => {
  const scene = new THREE.Scene()
  const mount = new THREE.Group()
  const root = new THREE.Group()
  const box = new THREE.BoxGeometry(.5,1,.5).translate(0,.5,0)
  box.setAttribute('skinIndex',new THREE.Uint16BufferAttribute(box.attributes.position.count*4,4))
  const body = new THREE.SkinnedMesh(box)
  const bone = new THREE.Bone()
  body.add(bone)
  body.bind(new THREE.Skeleton([bone]))
  root.add(body)
  for (const name of ['Boot-1','Boot1']) {
    const foot = new THREE.Bone()
    foot.name = name
    root.add(foot)
  }
  scene.add(mount)
  mount.add(root)
  const shadow = createRiderShadow(scene,{mount,root})
  const r = new Run(5)
  r.d = 330 // exactly on a change of grade
  r.y = 2
  r.base = r.course.baseAt(r.d)
  mount.position.set(0,r.base+r.y,-r.d)
  shadow(r,r,1/60)
  const { material,geometry } = shadow.mesh
  const first = material.map.image.data.slice()
  assert.ok(first.includes(255) && first.includes(0))
  assert.ok(geometry.drawRange.count>0)
  const p = geometry.attributes.position
  // The receiver spans the base road and the kicker at the plaza entrance.
  let onRamp = false
  for (let i=0;i<geometry.drawRange.count;i++) {
    const x = p.getX(i), d = -p.getZ(i)
    const height = p.getY(i)-r.course.baseAt(d)
    const pad = r.course.surface(x,d).h
    const gap = height - (height>.05 ? pad : 0)
    assert.ok(gap>=0 && gap<.05)
    if (height>.05) onRamp = true
  }
  assert.ok(onRamp)
  bone.rotation.z = Math.PI/3
  shadow(r,r,1/60)
  assert.notDeepEqual(material.map.image.data,first)
  mount.visible = false
  shadow(r,r,1/60)
  assert.equal(shadow.mesh.visible,false)
})
