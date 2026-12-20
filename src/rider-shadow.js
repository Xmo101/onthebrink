import * as THREE from 'three'
import { parkRamps, halfWidth, halfLength, radius } from './park-layout.js'
import { halfWidth as roadEdge } from './hill-layout.js'

// Low afternoon sunlight. Parallel rays through a point (x,y,z) reach the
// horizontal plane at (x + y*dx, z + y*dz). Project both the caster and
// the receiving triangles this way: the shadow then bends around transitions.
const dx = .9/.76, dz = .72/.76
const span = 4.6, center = .8

// Each vertex of a skate, limb or piece of clothing belongs to one rigid
// joint. Keep the outermost points in a set of directions once at load time.
// This follows the actual model without another pass over its skin per frame.
function contours(body) {
  const { position, skinIndex } = body.geometry.attributes
  const bones = body.skeleton.bones
  const groups = bones.map(() => new Set())
  const support = new Int32Array(bones.length)
  const distance = new Float32Array(bones.length)
  for (let i = 0; i < 64; i++) {
    const y = (i+.5)/32-1, r = Math.sqrt(1-y*y)
    const x = Math.cos(2.39996*i)*r, z = Math.sin(2.39996*i)*r
    distance.fill(-Infinity)
    for (let j=0; j<position.count; j++) {
      const k = skinIndex.getX(j)
      const d = position.getX(j)*x + position.getY(j)*y + position.getZ(j)*z
      if (d > distance[k]) {
        distance[k] = d
        support[k] = j
      }
    }
    groups.forEach((group,k) => group.add(support[k]))
  }
  return groups.map((indices,k) => ({
    bone:bones[k],
    points:Array.from(indices, i => ({ v:new THREE.Vector3().fromBufferAttribute(position,i), x:0, y:0 }))
  }))
}

const compare = (a,b) => a.x-b.x || a.y-b.y
const convex = (a,b,c) => (b.x-a.x)*(c.y-a.y) > (b.y-a.y)*(c.x-a.x)
function silhouette(body) {
  const pieces = contours(body)
  // A single upload per pose, without synchronizing two graphics contexts.
  // The projected pieces are convex, so each scanline has just two edges.
  const size = 128, scale = size/span
  const pixels = new Uint8Array(size*size)
  const map = new THREE.DataTexture(pixels,size,size,THREE.RedFormat)
  map.magFilter=THREE.LinearFilter
  map.minFilter=THREE.LinearMipmapLinearFilter
  map.generateMipmaps=true
  const left=new Float32Array(size), right=new Float32Array(size)
  function fillHull(n) {
    let lo=size,hi=0
    for (let i=0;i<n;i++) {
      let a=hull[i], b=hull[(i+1)%n]
      const side=a.y>b.y ? left : right
      if (a.y>b.y) { const temp=a; a=b; b=temp }
      const start=Math.max(0,Math.ceil(a.y-.5)), end=Math.min(size,Math.ceil(b.y-.5))
      if (end<=start) continue
      lo=Math.min(lo,start)
      hi=Math.max(hi,end)
      const slope=(b.x-a.x)/(b.y-a.y)
      let x=a.x+(start+.5-a.y)*slope
      for (let y=start;y<end;y++,x+=slope) side[y]=x
    }
    for (let y=lo;y<hi;y++) {
      const a=Math.max(0,Math.round(Math.min(left[y],right[y])))
      const b=Math.min(size,Math.round(Math.max(left[y],right[y])))
      if (b>a) pixels.fill(255,y*size+a,y*size+b)
    }
  }
  const point = new THREE.Vector3(), hull = []
  function update(origin) {
    pixels.fill(0)
    for (const { bone, points } of pieces) {
      for (const p of points) {
        point.copy(p.v).applyMatrix4(bone.matrixWorld).sub(origin)
        p.x = (point.x + dx*(point.y-center))*scale + size/2
        p.y = (point.z + dz*(point.y-center))*scale + size/2
      }
      // Trace the two sides of the projected convex hull. Using a single
      // winding keeps the overlap at the elbow as dark as the forearm.
      points.sort(compare)
      let n=0
      for (const p of points) {
        while (n>1 && !convex(hull[n-2],hull[n-1],p)) n--
        hull[n++] = p
      }
      const end=n
      for (let i=points.length-2; i>=0; i--) {
        const p=points[i]
        while (n>end && !convex(hull[n-2],hull[n-1],p)) n--
        hull[n++] = p
      }
      if (n>=3) fillHull(n)
    }
    map.needsUpdate = true
  }
  return { map, update }
}

// A local receiver overlays only the parts of the course near the skater.
// Matching its rideable faces exactly prevents the shadow from climbing
// the rider, floating over the slope or bridging open air at a kicker.
function receiver(geometry) {
  const vertices = new THREE.BufferAttribute(new Float32Array(2048*3),3).setUsage(THREE.DynamicDrawUsage)
  geometry.setAttribute('position',vertices)
  let count, x0, x1, d0, d1
  const face = (a,b,c,d) => {
    const points = d ? [a,b,c,a,c,d] : [a,b,c]
    for (const p of points) vertices.setXYZ(count++,p[0],p[1],-p[2])
  }
  function strip(l,r,a,b,h0,h1) {
    if (a>=b || b<=d0 || a>=d1 || r<=x0 || l>=x1) return
    l=Math.max(x0,l)
    r=Math.min(x1,r)
    face([l,h0,a],[r,h0,a],[r,h1,b],[l,h1,b])
  }
  function hill(course) {
    const { pads,pits,baseAt,breaks } = course
    function layer(p) {
      const l = Math.max(x0,p.x0), r = Math.min(x1,p.x1)
      const start = Math.max(d0,p.d0), end = Math.min(d1,p.d1)
      if (l>=r || start>=end) return
      const point = (x,d) => {
        let h = p.top
        if (p.rise) {
          const t = p.across ? (x-p.x0)/(p.x1-p.x0) : (d-p.d0)/(p.d1-p.d0)
          h = THREE.MathUtils.lerp(p.rise[0],p.rise[1],t)
        }
        return [x,baseAt(d)+h+.034,d]
      }
      let a=start
      for (const b of breaks) {
        if (b<=a || b>=end) continue
        face(point(l,a),point(r,a),point(r,b),point(l,b))
        a=b
      }
      face(point(l,a),point(r,a),point(r,end),point(l,end))
    }
    // Water is lower than the road. Only the bridge stays at street level.
    const road = (d0,d1,top=0) => layer({x0:-roadEdge,x1:roadEdge,d0,d1,top})
    let start=d0
    for (const pit of pits) {
      if (pit.d1<=d0 || pit.d0>=d1) continue
      road(start,pit.d0)
      road(pit.d0,pit.d1,-pit.depth)
      start=pit.d1
    }
    road(start,d1)
    for (const p of pads) if (p.kind!=='wall') layer(p)
  }

  function park() {
    const w=halfWidth-radius, l=halfLength-radius
    strip(-w,w,Math.max(d0,-l),Math.min(d1,l),.01,.01)
    for (const f of parkRamps) {
      if (f.x+8<x0 || f.x-8>x1 || f.d+8<d0 || f.d-8>d1) continue
      const point=(u,v,h) => [f.x+u*f.cos+v*f.sin,h+.012,f.d-u*f.sin+v*f.cos]
      for (const s of [-1,1]) {
        const a=point(-s*f.base,-s*f.length/2,0), b=point(s*f.base,-s*f.length/2,0)
        const p=point(-s*f.ridge,0,f.height), q=point(s*f.ridge,0,f.height)
        face(a,b,q,p)
        face(b,point(s*f.base,s*f.length/2,0),q)
      }
    }
    // Mirror the nested rectangular strips along the bowl's curved lip.
    for (let side=0; side<4; side++) {
      const s=side<2 ? 1 : -1
      const alongX=side%2===1
      if (alongX ? Math.max(s*d0,s*d1)<l : Math.max(s*x0,s*x1)<w) continue
      const lo=alongX ? x0 : d0, hi=alongX ? x1 : d1
      const point=(i,t) => {
        const r=radius*Math.sin(i*Math.PI/32)
        const y=radius*(1-Math.cos(i*Math.PI/32))+.016
        return alongX ? [THREE.MathUtils.clamp(t,-w-r,w+r),y,s*(l+r)]
          : [s*(w+r),y,THREE.MathUtils.clamp(t,-l-r,l+r)]
      }
      for (let i=0;i<16;i++) face(point(i,lo),point(i,hi),point(i+1,hi),point(i+1,lo))
    }
  }

  function vert() {
    x0=Math.max(-10,x0)
    x1=Math.min(10,x1)
    strip(-10,10,-6,6,.008,.008)
    for (const s of [-1,1]) {
      if (Math.max(s*d0,s*d1)<6) continue
      const p=(i,x) => [x,4.5*(1-Math.cos(i*Math.PI/80))+.008,s*(6+4.5*Math.sin(i*Math.PI/80))]
      for (let i=0;i<40;i++) face(p(i,x0),p(i,x1),p(i+1,x1),p(i+1,x0))
      strip(-10,10,s===1?10.5:-15.5,s===1?15.5:-10.5,4.51,4.51)
    }
  }

  return (run,actor,pos) => {
    count=0
    const base = run.hill ? run.course.baseAt(-pos.z) : 0
    const height = Math.max(0,pos.y-base)
    const bend = run.index===2 ? .004*Math.sin(run.d/46) : 0
    const x=pos.x-bend*THREE.MathUtils.clamp(actor.d-run.d,0,60)**2
    x0=x-1.6
    x1=x+3.5+dx*height
    d0=-pos.z-3.3-dz*height
    d1=-pos.z+1.7
    if (run.hill) {
      for (const pit of run.course.pits) {
        if (pit.d1<d0-dz*pit.depth || pit.d0>d1) continue
        x1+=dx*pit.depth
        d0-=dz*pit.depth
      }
      hill(run.course)
    } else if (run.park) park()
    else if (run.vert) vert()
    else {
      for (let a=d0; a<d1; a+=2) strip(-7,7,a,Math.min(a+2,d1),.018,.018)
      for (const f of run.features) {
        if (f.type==='ramp') strip(f.x-f.width/2,f.x+f.width/2,f.d,f.d+f.length,.02,f.height+.02)
      }
      if (run.index===2) {
        for (let i=0;i<count;i++) {
          const ahead = THREE.MathUtils.clamp(-vertices.getZ(i)-run.d,0,60)
          vertices.setX(i,vertices.getX(i)+bend*ahead*ahead)
          vertices.setY(i,vertices.getY(i)-.0012*ahead*ahead)
        }
      }
    }
    vertices.clearUpdateRanges()
    vertices.addUpdateRange(0,count*3)
    vertices.needsUpdate=true
    geometry.setDrawRange(0,count)
  }
}

export function createRiderShadow(scene,rider) {
  const caster=silhouette(rider.root.children.find(node => node.isSkinnedMesh))
  const geometry=new THREE.BufferGeometry()
  const drape=receiver(geometry)
  const origin=new THREE.Vector3(), feet=[new THREE.Vector3(),new THREE.Vector3()]
  const boots=[-1,1].map(side=>rider.root.getObjectByName('Boot'+side))
  const material=new THREE.ShaderMaterial({
    transparent:true, depthWrite:false, side:THREE.DoubleSide, forceSinglePass:true,
    polygonOffset:true, polygonOffsetFactor:-1, polygonOffsetUnits:-1,
    uniforms:{
      mask:{value:caster.map}, origin:{value:origin}, feet:{value:feet}, fade:{value:1},
      lightSlope:{value:new THREE.Vector2(dx,dz)}, offset:{value:center}, span:{value:span}
    },
    vertexShader:`
      uniform vec3 origin;
      uniform vec2 lightSlope;
      uniform float offset, span;
      varying vec2 vUv;
      varying vec3 vPos;
      void main(){
        vPos = position;
        vec3 delta = position-origin;
        vUv = (delta.xz+lightSlope*(delta.y-offset))/span+.5;
        gl_Position = projectionMatrix*viewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      uniform sampler2D mask;
      uniform vec3 feet[2], origin;
      uniform float fade;
      varying vec2 vUv;
      varying vec3 vPos;
      void main(){
        if(any(greaterThan(abs(vUv-.5),vec2(.499)))) discard;
        float gap = max(0.,origin.y-vPos.y);
        float penumbra = .2 + .95*log2(1.+gap);
        float shade = textureLod(mask,vUv,penumbra).r*(.59-.036*min(7.,gap));
        shade *= smoothstep(-.95,-.05,origin.y-vPos.y);
        for(int i=0;i<2;i++){
          vec3 d = (vPos-origin)-feet[i];
          d.y *= 1.6;
          shade = max(shade,.74*exp(-39.*dot(d,d)));
        }
        gl_FragColor=vec4(.009,.006,.036,shade*fade);
        #include <colorspace_fragment>
      }`,
  })
  // Expose the dynamic texture to the scene's existing disposal routine.
  material.map=caster.map
  const mesh=new THREE.Mesh(geometry,material)
  mesh.frustumCulled=false
  mesh.renderOrder=5
  scene.add(mesh)
  let elapsed=Infinity
  function update(run,actor,dt=0) {
    const distance=Math.abs(actor.d-run.d)
    mesh.visible=rider.mount.visible && distance<45
    if (!mesh.visible) return
    material.uniforms.fade.value=1-THREE.MathUtils.smoothstep(distance,31,45)
    origin.copy(rider.mount.position)
    // Far rivals need fewer texture uploads. Keep their projection moving
    // every frame, only reducing how often the pose itself is sampled.
    elapsed+=dt
    if (distance<12 || elapsed>=1/24 || !dt) {
      rider.root.updateWorldMatrix(true,true)
      boots.forEach((boot,i)=>feet[i].set(0,-.14,-.065).applyMatrix4(boot.matrixWorld).sub(origin))
      caster.update(origin)
      elapsed=0
    }
    drape(run,actor,origin)
  }
  update.mesh=mesh
  return update
}
