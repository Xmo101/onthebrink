import * as THREE from 'three'

function pawGeometry() {
  const pad = new THREE.Shape()
  pad.moveTo(0,-.46)
  pad.bezierCurveTo(-.2,-.46,-.36,-.65,-.48,-.41)
  pad.bezierCurveTo(-.55,-.26,-.26,-.13,-.19,.02)
  pad.bezierCurveTo(-.11,.17,.11,.17,.19,.02)
  pad.bezierCurveTo(.26,-.13,.55,-.26,.48,-.41)
  pad.bezierCurveTo(.36,-.65,.2,-.46,0,-.46)
  const shapes = [pad]
  for (const side of [-1,1]) {
    for (const [x,y,w,h,tilt] of [[.2,.43,.125,.17,.16],[.55,.17,.11,.155,.5]]) {
      const toe = new THREE.Shape()
      toe.absellipse(side*x,y,w,h,0,Math.PI*2,false,-side*tilt)
      shapes.push(toe)
    }
  }
  const geo = new THREE.ExtrudeGeometry(shapes,{
    depth:.16, bevelSize:.043, bevelThickness:.034, bevelSegments:1, curveSegments:6
  }).translate(0,0,-.08)

  // A honey-coloured enamel face wrapped in a bright gold lip.
  const { normal,position } = geo.attributes
  const colors = new THREE.BufferAttribute(new Float32Array(position.count*3),3)
  const gold = new THREE.Color(0xf58108)
  const lemon = new THREE.Color(0xffec72)
  const color = new THREE.Color()
  for (let i=0; i<position.count; i++) {
    const z = Math.abs(normal.getZ(i))
    if (z > .99) color.lerpColors(gold,lemon,(position.getY(i)+.55)/1.15)
    else if (z > .01) color.setHex(normal.getY(i) > .1 ? 0xffd14e : 0x7e320d)
    else color.setHex(normal.getY(i) > .2 ? 0xffe796 : 0x943908)
    colors.setXYZ(i,color.r,color.g,color.b)
  }
  return geo.setAttribute('color',colors)
}

// The reflection slides over each pickup as the medallion spins. Do the
// work in view space so all five can still share a single instanced draw.
function enamel() {
  const material = new THREE.MeshBasicMaterial({ vertexColors:true, fog:false })
  material.onBeforeCompile = shader => {
    const varying = 'varying vec3 reflection; varying vec3 localPoint;\n'
    shader.vertexShader = varying + shader.vertexShader.replace('#include <project_vertex>', /* glsl */`
      #include <project_vertex>
      localPoint = position;
      vec3 n = normalize(normalMatrix * mat3(instanceMatrix) * normal);
      reflection = reflect(normalize(mvPosition.xyz), n);
    `)
    shader.fragmentShader = varying + shader.fragmentShader.replace('#include <opaque_fragment>', /* glsl */`
      float sweep = reflection.x * .8 + localPoint.x*.63 + localPoint.y*.23;
      float glint = 1. - smoothstep(0., .10, abs(sweep));
      float broad = 1. - smoothstep(0., .32, abs(sweep + .14));
      outgoingLight += vec3(1.,.91,.63) * (.74 * glint + .31 * broad);
      #include <opaque_fragment>
    `)
  }
  return material
}

export function createPaws(scene,run) {
  if (!run.paws?.length) return () => {}
  const paws = new THREE.InstancedMesh(pawGeometry(),enamel(),run.paws.length)
  // Billboard the halos in view space so they stay visible when the paw turns edge-on.
  const glow = new THREE.InstancedMesh(new THREE.PlaneGeometry(3.4,3.4),
    new THREE.ShaderMaterial({
      transparent:true, depthWrite:false, blending:THREE.AdditiveBlending,
      vertexShader:`
        varying vec2 offset;
        void main() {
          offset = uv * 2.0 - 1.0;
          vec4 center = modelViewMatrix * instanceMatrix * vec4(0.,0.,0.,1.);
          center.xy += position.xy;
          // Push the halo behind the whole paw without shifting it on screen.
          center.xyz *= 1. + .8 / max(.1, -center.z);
          gl_Position = projectionMatrix * center;
        }`,
      fragmentShader:`
        varying vec2 offset;
        void main() {
          float falloff = max(0., 1. - length(offset));
          gl_FragColor = vec4(1., .55, .09, .67 * falloff * falloff);
        }`
    }),run.paws.length)
  paws.frustumCulled = glow.frustumCulled = false
  scene.add(paws,glow)
  const pose = new THREE.Object3D()
  function update(time, current = run) {
    let count = 0
    for (let i=0; i<current.paws.length; i++) {
      const paw = current.paws[i]
      if (paw.used) continue
      const phase = time*2.5 + i*1.4
      pose.position.set(paw.x,1.68 + .14*Math.sin(phase),-paw.d)
      pose.rotation.set(0,phase*.85,.13*Math.cos(phase))
      pose.updateMatrix()
      paws.setMatrixAt(count,pose.matrix)
      glow.setMatrixAt(count,pose.matrix)
      count++
    }
    paws.count = glow.count = count
    paws.instanceMatrix.needsUpdate = glow.instanceMatrix.needsUpdate = true
  }
  update(0)
  return update
}
