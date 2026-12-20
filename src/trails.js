import * as THREE from 'three'

// Rear wheels leave short scuffs during slides and hard carves. Each sample
// stores world coordinates so they follow the old line as the camera turns.
export function createScuffs(scene, rider) {
  const wheels = [-1,1].map(side => rider.getObjectByName('Boot'+side))
  const capacity = 48, life = 1.05
  const marks = Array.from({length:capacity}, () => ({
    left:new THREE.Vector3(), right:new THREE.Vector3(), time:-Infinity
  }))
  const geometry = new THREE.BufferGeometry()
  const position = new THREE.Float32BufferAttribute(capacity*4*3,3)
  const color = new THREE.Float32BufferAttribute(capacity*4*4,4)
  geometry.setAttribute('position',position.setUsage(THREE.DynamicDrawUsage))
  geometry.setAttribute('color',color.setUsage(THREE.DynamicDrawUsage))
  const indices = []
  for (let i=0; i<capacity-1; i++) {
    for (const j of [i*4,i*4+2]) indices.push(j,j+1,j+4,j+1,j+5,j+4)
  }
  const mesh = new THREE.Mesh(geometry,new THREE.MeshBasicMaterial({
    vertexColors:true, transparent:true, depthWrite:false, side:THREE.DoubleSide,
    forceSinglePass:true, polygonOffset:true, polygonOffsetFactor:-1, polygonOffsetUnits:-1
  }))
  mesh.frustumCulled = mesh.visible = false
  scene.add(mesh)
  let head=0, count=0, lastSpeed=0, line=false
  return (r,dt,heading) => {
    if (r.vert || !r.time || r.turn) {
      count = 0
      line = mesh.visible = false
      lastSpeed = r.speed
      return
    }
    const braking = r.brake || (dt>0 && lastSpeed-r.speed>6*dt)
    lastSpeed = r.speed
    const grip = braking ? 1 : Math.abs(r.steer)*Math.min(1,r.speed/16)
    const touch = !r.playerAir && !r.onRamp && !r.grind && !r.hit && r.y<.035 && r.speed>4
    if (touch && grip>.31 && dt>0 && r.time-marks[head].time>.018) {
      if (!line) count=0
      count=Math.min(capacity,count+1)
      const prev=marks[head]
      head=(head+1)%capacity
      const s=marks[head]
      s.time=r.time
      s.opacity=count===1 ? 0 : grip*.32
      const w=.015+.023*grip
      s.dx=Math.cos(heading)*w
      s.dz=-Math.sin(heading)*w
      for (let i=0;i<2;i++) {
        const p=i ? s.right : s.left
        wheels[i].localToWorld(p.set(0,-.14,.098))
        if (p.y-(r.base||0)>.22) s.opacity*=.65
        p.y=.014+(r.hill ? r.course.baseAt(-p.z) : 0)
      }
      if (count>1 && s.left.distanceToSquared(prev.left)>10) count=1
      line=true
    } else if (!touch || grip<=.31) line=false
    mesh.visible=count>1 && r.time-marks[head].time<life
    if (!mesh.visible) return
    let vertex=0
    for (let i=0;i<count;i++) {
      const s=marks[(head-i+capacity)%capacity]
      const fade=Math.max(0,1-(r.time-s.time)/life)
      for (const p of [s.left,s.right]) {
        position.setXYZ(vertex,p.x+s.dx,p.y,p.z+s.dz)
        position.setXYZ(vertex+1,p.x-s.dx,p.y,p.z-s.dz)
        for (let j=0;j<2;j++) color.setXYZW(vertex++,.012,.008,.026,s.opacity*fade)
      }
    }
    geometry.setDrawRange(0,(count-1)*12)
    position.needsUpdate=color.needsUpdate=true
  }
}
