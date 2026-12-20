import * as THREE from 'three'
import { coast } from './scenery.js'

// Land descends either side of the road, with a separate band of foothills.
// Relief is world-locked so the layers pass at different speeds in a carve.
const { sin, cos, max, min, abs } = Math
const palette = ['#a37360','#ce9b80','#b3a5a0','#e4b896','#ca8d78','#f1ceb0','#8494a5']
const roofs = ['#b56242','#bf8873','#c4a489','#968990','#b1877d']

function district(scene, course, bank, start, end) {
  const pts = [], colors = [], indices = []
  const { baseAt,stage } = course
  const tint = new THREE.Color(), haze = new THREE.Color(0xe3ada0)
  const school = stage.theme === 'school'
  let key = 8629 + start*53 + bank*23
  const rand = () => (key = Math.imul(1664525,key) + 1013904223 >>> 0)/4294967296
  const pick = list => list[Math.floor(rand()*list.length)]
  const color = (value,light,x) => tint.set(value).multiplyScalar(light)
    .lerp(haze, min(.8,.04 + abs(x)*.0017)).toArray()
  function quad(a,b,c,d,col) {
    const k = pts.length/3
    pts.push(...a,...b,...c,...d)
    colors.push(...col,...col,...col,...col)
    indices.push(k,k+1,k+2,k,k+2,k+3)
  }
  const level = (w,d) => {
    const rise = school ? .08 : .025
    const far = max(0,w-90)
    return baseAt(d) - .21 - min(8,(w-47)*.18) + far*rise +
      min(1,far*.02)*(8*sin(d*.026+w*.013)+8*sin(w*.035-d*.019)+3*cos(w*.12))
  }
  const at = (w,d) => [bank*w,level(w,d),-d]
  const strips = [47,58,77,110,160,225,310,430]
  for (let i=1; i<strips.length; i++) {
    const x0=strips[i-1], x1=strips[i]
    for (let d=start; d<end; d+=16) {
      const d1=min(d+16,end)
      quad(at(x0,d),at(x1,d),at(x1,d1),at(x0,d1),color(school?'#736952':'#766168',.83+rand()*.2,x1))
    }
  }
  // Distant stucco buildings use four visible faces per lot. Break up the
  // silhouette with terracotta roofs, sunlit parapets and taller blocks.
  for (let w=55; w<280; w+=13+w*.082) {
    for (let d=start; d<end; d+=11+rand()*13+w*.04) {
      const x=bank*(w+3*rand()), radius=4+rand()*3+w*.02
      const a=x-radius,b=x+radius,z=-d,f=z-2*radius
      const y=level(w,d)
      const height=(5+rand()**3*13)*(w>130 ? 1.6 : .8)
      const h=y+height, l=y-12
      const wall=pick(palette)
      quad([a,l,z],[b,l,z],[b,h,z],[a,h,z],color(wall,.57,w))
      quad([a,l,z],[a,l,f],[a,h,f],[a,h,z],color(wall,1.25,w))
      quad([b,l,z],[b,l,f],[b,h,f],[b,h,z],color(wall,.43,w))
      quad([a,h,z],[a,h,f],[b,h,f],[b,h,z],color(pick(roofs),1.3,w))
      if (w<125) {
        quad([a,h-.43,z+.06],[b,h-.43,z+.06],[b,h,z+.06],[a,h,z+.06],color('#fbdfb7',1.1,w))
        for (let row=h-1.5;row>y+1;row-=3.2) {
          quad([a+.84,row,z+.12],[b-.84,row,z+.12],[b-.84,row-1.35,z+.12],[a+.84,row-1.35,z+.12],
            color(rand()<.09?'#ffcc88':'#514658',.95,w))
        }
      }
    }
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position',new THREE.Float32BufferAttribute(pts,3))
  geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3))
  geo.setIndex(indices)
  const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide}))
  scene.add(mesh)
}

export function hillHorizon(scene,course,panorama) {
  const sky = coast(scene,false,panorama,true)
  const end=course.stage.length
  for (let start=-64; start<end; start+=128) {
    for (const bank of [-1,1]) district(scene,course,bank,start,min(end+10,start+128))
  }
  return (time,d) => sky(0,d,course.baseAt(d) + 1.5)
}
