import * as THREE from 'three'
import sunsetURL from './art/pacific.webp'

// The UV follows the actual arc length. That keeps the plywood, markings and
// sponsor art the same scale through the transition as on the flat.
const radius = 4.5, flat = 6, lip = flat + radius, halfLength = flat + radius * Math.PI / 2
const ink = '#15203c', lemon = '#ffe247', coral = '#ff5044', ice = '#42efdc', cream = '#ffefd1'

function texture(w, h, paint) {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  paint(canvas.getContext('2d'))
  const map = new THREE.CanvasTexture(canvas)
  map.colorSpace = THREE.SRGBColorSpace
  map.anisotropy = 4
  return map
}

function polygon(ctx, color, ...points) {
  ctx.fillStyle = color
  ctx.beginPath()
  for (let i = 0; i < points.length; i += 2) ctx.lineTo(points[i], points[i+1])
  ctx.closePath()
  ctx.fill()
}

function label(ctx, text, x, y, w, h, color) {
  ctx.save()
  ctx.translate(x, y)
  ctx.font = '900 100px "Arial Black", Arial, sans-serif'
  const m = ctx.measureText(text)
  ctx.transform(w / m.width, 0, -h / 360, h / 70, 0, 0)
  ctx.fillStyle = ctx.strokeStyle = color
  ctx.lineWidth = 2.8
  ctx.strokeText(text, -m.width / 2, 35)
  ctx.fillText(text, -m.width / 2, 35)
  ctx.restore()
}

function xBladz(ctx, x, y, s) {
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(s, s)
  polygon(ctx, ink, -480,65,-417,-65,480,-65,418,65)
  polygon(ctx, ink, -374,-103,-259,-103,-141,99,-252,99)
  polygon(ctx, ink, -462,101,-348,101,-52,-109,-192,-109)
  polygon(ctx, coral, -354,-93,-266,-92,-160,89,-245,89)
  polygon(ctx, coral, -430,91,-355,91,-86,-99,-185,-99)
  polygon(ctx, lemon, -425,109,-257,12,-174,-9)
  polygon(ctx, cream, -148,9,-139,-10,-85,-10,-94,9)
  label(ctx, 'BLADZ', 154, 0, 442, 94, cream)
  ctx.restore()
}

function paw(ctx, x, y, size, color) {
  ctx.fillStyle=color
  for (const [u,v,r] of [[0,.14,.31],[-.32,-.14,.12],[-.1,-.35,.13],[.16,-.32,.12],[.35,-.08,.11]]) {
    ctx.beginPath()
    ctx.arc(x+u*size,y+v*size,r*size,0,Math.PI*2)
    ctx.fill()
  }
}

// One tile feeds several scales of grain. Soft-light preserves the difference
// between printed ink and bare timber while giving both a worn surface.
function patina(ctx, random, timber = false) {
  const grain=document.createElement('canvas')
  grain.width=grain.height=256
  const g=grain.getContext('2d')
  const data=g.createImageData(256,256)
  for(let i=0; i<data.data.length; i+=4) {
    const n=(random()+random())*128
    data.data[i]=data.data[i+1]=data.data[i+2]=n
    data.data[i+3]=255
  }
  g.putImageData(data,0,0)
  const pattern=ctx.createPattern(grain,'repeat')
  const {width,height}=ctx.canvas
  ctx.save()
  ctx.globalCompositeOperation='soft-light'
  ctx.fillStyle=pattern
  for(const [u,v,a] of [[26,26,.22],[4,4,.22],[1,1,.53],[24,1.25,timber ? .47 : .1]]) {
    ctx.setTransform(u,0,0,v,0,0)
    ctx.globalAlpha=a
    ctx.fillRect(0,0,width/u,height/v)
  }
  ctx.restore()
}

function brush(ctx, random, width, h, color) {
  ctx.save()
  ctx.fillStyle=color
  ctx.transform(1,0,-.23,1,0,0)
  ctx.fillRect(-width*.46,-h*.49,width*.92,h*.98)
  for (let i=0;i<115;i++) {
    const y=(random()-.5)*h
    ctx.fillRect(-width*(.42+random()*.11),y,width*(.87+random()*.16),h*random()*.052)
  }
  ctx.restore()
}

function soul(ctx, random) {
  ctx.save()
  ctx.rotate(-.09)
  brush(ctx,random,628,168,'#151629')
  polygon(ctx,coral,-298,72,304,58,-283,86)
  ctx.font='100px "Permanent Marker", "Comic Sans MS", Arial, sans-serif'
  ctx.fillStyle=cream
  ctx.strokeStyle=cream
  ctx.lineWidth=3.2
  const text='SOUL SKATERS'
  ctx.scale(547/ctx.measureText(text).width,1.18)
  ctx.textAlign='center'
  ctx.transform(1,0,-.22,1,0,0)
  ctx.strokeText(text,0,26)
  ctx.fillText(text,0,26)
  ctx.restore()
}

function sponsors(random) {
  return texture(2048, 128, ctx => {
    ctx.fillStyle = '#23202b'
    ctx.fillRect(0,0,2048,128)
    for (let x of [0,1353]) {
      ctx.save()
      ctx.translate(x+348,64)
      if (x===0) {
        ctx.fillStyle='#008991'
        ctx.fillRect(-348,-64,696,128)
        paw(ctx,-246,-1,107,lemon)
        label(ctx,"PUP ’N’ SUDS",59,0,455,72,cream)
      } else {
        ctx.fillStyle='#a7241d'
        ctx.fillRect(-348,-64,696,128)
        ctx.scale(1,.83)
        xBladz(ctx,0,0,.62)
      }
      ctx.restore()
    }
    ctx.save()
    ctx.translate(1024,64)
    ctx.scale(.99,.69)
    soul(ctx,random)
    ctx.restore()
    const v=ctx.createLinearGradient(0,0,0,128)
    v.addColorStop(0,'#ffd8839e')
    v.addColorStop(.09,'#ffc18840')
    v.addColorStop(.41,'#ffb17718')
    v.addColorStop(1,'#342447a6')
    ctx.fillStyle=v
    ctx.fillRect(0,0,2048,128)
    ctx.fillStyle='#fff7d9c4'
    for(let x=10; x<2048; x+=130) for(let y of [5,120]) ctx.fillRect(x,y,4,4)
    patina(ctx,random)
  })
}

function boards(ctx,random,x0,y0,width,height) {
  ctx.save()
  ctx.fillStyle = '#56312f'
  ctx.fillRect(x0,y0,width,height)
  const colors=['#c0804d','#c38756','#b47849','#c88952','#c88c58','#d19364','#bd8551']
  for(let row=0;row<=height/98;row++) {
    for(let col=-1; col<width/318; col++) {
      const x=x0+col*318+159*(row%2), y=y0+row*98
      ctx.fillStyle=colors[Math.floor(random()*colors.length)]
      ctx.fillRect(x,y,316.8,96.3)
      ctx.fillStyle='#ffdf9a9e'
      ctx.fillRect(x,y,316.8,1.2)
      ctx.fillRect(x,y,.92,96)
      // Tight, continuous grain with the occasional knot.
      const knot=random()<.31
      const cx=x+45+random()*210,cy=y+22+random()*48
      if(knot) {
        ctx.fillStyle='#5a312344'
        ctx.beginPath()
        ctx.ellipse(cx,cy,13,3,0,0,Math.PI*2)
        ctx.fill()
      }
      for(let line=0;line<29;line++) {
        const v=y+random()*94
        const b=Math.sign(v-cy)*Math.max(0,15-Math.abs(v-cy))*.54
        ctx.beginPath()
        ctx.moveTo(x,v)
        ctx.bezierCurveTo(x+75,v+random()*4,cx-16,v,cx,v+(knot?b:0))
        ctx.bezierCurveTo(cx+28,v+(knot?b:0),x+271,v+random()*5,x+317,v)
        ctx.lineWidth=.35+random()*1.5
        ctx.strokeStyle=random()<.42?'#592a181f':'#ffdf9726'
        ctx.stroke()
      }
      for (let u=5; u<=312; u+=61) for(let v of [5,91]) {
        ctx.fillStyle='#ffd8a0'
        ctx.fillRect(x+u,y+v,2.9,3.7)
        ctx.fillStyle='#4e3234'
        ctx.fillRect(x+u,y+v,2.8,2.8)
      }
    }
  }
  ctx.restore()
}

function graffiti(ctx,random,x,y,w,text,paint) {
  ctx.save()
  ctx.translate(x,y)
  ctx.rotate(-.14)
  for(let i=0;i<75;i++) {
    ctx.fillStyle=i%3 ? ink:paint
    ctx.beginPath()
    ctx.arc((random()-.5)*w*1.1,(random()-.5)*w*.47,random()**3*8,0,Math.PI*2)
    ctx.fill()
  }
  for(let i=0;i<22;i++) {
    ctx.fillStyle=ink
    ctx.fillRect((random()-.5)*w*.92,0,random()*3+1,random()*.34*w)
  }
  ctx.transform(1,0,-.24,1,0,0)
  ctx.font='900 100px "Permanent Marker", Arial, sans-serif'
  const m=ctx.measureText(text)
  ctx.scale(w/m.width,w/394)
  ctx.lineJoin='round'
  ctx.textAlign='center'
  ctx.lineWidth=24
  ctx.strokeStyle='#ffe5b0'
  ctx.strokeText(text,0,34)
  ctx.lineWidth=16
  ctx.strokeStyle=ink
  ctx.strokeText(text,0,34)
  ctx.fillStyle=paint
  ctx.fillText(text,0,34)
  ctx.restore()
}

function plywood(random) {
  return texture(2048,2048,ctx=>{
    ctx.scale(2048/2000,2048/(200*halfLength))
    ctx.translate(1000,100*halfLength)
    const edge=100*halfLength
    boards(ctx,random,-1000,-edge,2000,2*edge)

    // The centre crest and brush lettering face the grandstand camera.
    ctx.save()
    ctx.rotate(-Math.PI/2)
    ctx.globalAlpha=.81
    for (let [r,color] of [[306,ink],[296,lemon],[288,ink],[221,lemon],[210,ink]]) {
      ctx.fillStyle=color
      ctx.beginPath()
      ctx.arc(0,0,r,0,2*Math.PI)
      ctx.fill()
    }
    for(let i=0;i<32;i++) {
      ctx.rotate(Math.PI/16)
      ctx.fillStyle=i%4===0?ice:cream
      ctx.fillRect(241,-6,i%4===0?35:22,12)
    }
    for (let i=0; i<2; i++) {
      polygon(ctx,ink,191,-72,576,-72,514,0,190,0)
      polygon(ctx,ink,192,12,493,12,451,62,192,62)
      polygon(ctx,ink,177,73,428,73,386,113,177,113)
      polygon(ctx,lemon,210,0,-115,0,127,-186,68,-48,210,-48)
      ctx.rotate(Math.PI)
    }
    soul(ctx,random)
    ctx.restore()

    for(let i=0;i<2;i++) {
      ctx.globalAlpha=.7
      ctx.fillStyle=ink
      ctx.fillRect(-1000,-edge,70,2*edge)
      ctx.fillRect(-1000,-edge,2000,52)
      ctx.fillStyle=i ? coral : ice
      ctx.fillRect(-935,-edge,8,2*edge)
      ctx.fillRect(-1000,-edge+58,2000,12)
      ctx.fillStyle=cream
      ctx.fillRect(-912,-edge,4,2*edge)
      for(let x=-951;x<926;x+=88) {
        polygon(ctx,lemon,x,-edge+42,x+28,-edge+12,x+68,-edge+12,x+42,-edge+42)
      }
      ctx.save()
      ctx.translate(0,-904)
      ctx.rotate(-.051)
      ctx.globalAlpha=.82
      brush(ctx,random,961,218,i?'#085d61':'#8e2525')
      if(i) {
        paw(ctx,-343,-16,201,lemon)
        label(ctx,"PUP ’N’ SUDS",64,0,596,104,cream)
      } else xBladz(ctx,0,0,.98)
      label(ctx,'V E R T     S E R I E S     •     9 8',0,156,465,32,ink)
      ctx.restore()
      ctx.globalAlpha=.71
      graffiti(ctx,random,-676,-1030,305,i?'ROLL':'X!98',i?lemon:'#f86f43')
      graffiti(ctx,random,682,-909,335,i?'SOUL':'VERT',i?ice:'#f8d855')
      for(let s of [-1,1]) {
        ctx.save()
        ctx.translate(s*712,-569)
        ctx.scale(s,1)
        for(let y=0;y<280;y+=92) {
          polygon(ctx,ink,-83,y,0,y-46,83,y,83,y+33,0,y-13,-83,y+33)
          polygon(ctx,cream,-83,y-8,0,y-54,83,y-8,83,y+25,0,y-21,-83,y+25)
        }
        ctx.restore()
      }
      ctx.rotate(Math.PI)
    }
    ctx.globalAlpha=1
    // Faded paths and curved polyurethane wheel scuffs across the paint.
    for(let i=0;i<1550;i++) {
      const x=random()*1850-925, y=random()*edge*2-edge
      ctx.strokeStyle=i%4?'#3c1b2538':'#ffeac952'
      ctx.lineWidth=random()*2.3+.42
      ctx.beginPath()
      ctx.moveTo(x,y)
      const run=random()**2*225
      ctx.quadraticCurveTo(x+random()*24-12,y+run*.63,x+random()*80-40,y+run)
      ctx.stroke()
    }
    for(let i=0;i<8300;i++) {
      ctx.fillStyle=i%3===0?'#ffc6829e':'#632c222b'
      ctx.fillRect(random()*2000-1000,(2*random()-1)*edge,random()*5,random()**4*17+1)
    }
    patina(ctx,random,true)
    const shade=ctx.createLinearGradient(-800,-edge,400,edge)
    shade.addColorStop(0,'#ffcc7936')
    shade.addColorStop(.23,'#372b4c8f')
    shade.addColorStop(.5,'#f49b460f')
    shade.addColorStop(.79,'#46224436')
    shade.addColorStop(1,'#ffba6f96')
    ctx.fillStyle=shade
    ctx.fillRect(-1000,-edge,2000,2*edge)
    const side=ctx.createLinearGradient(-1000,0,1000,0)
    side.addColorStop(0,'#301932ad')
    side.addColorStop(.31,'#2d183860')
    side.addColorStop(.51,'#ffcb7966')
    side.addColorStop(.86,'#47224628')
    side.addColorStop(1,'#4025459f')
    ctx.fillStyle=side
    ctx.fillRect(-1000,-edge,2000,2*edge)
    // Long evening shadows from the gantries and stands.
    polygon(ctx,'#26194150',-1000,-edge,-878,-edge,422,-480,-1000,-858)
    polygon(ctx,'#241b3e6a',-1000,-520,341,-44,-1000,-151)
    polygon(ctx,'#30224373',-1000,93,-153,380,-1000,275)
    polygon(ctx,'#2e1b4480',-1000,513,830,1226,830,1306,-1000,749)
  })
}
function addRamp(scene, random) {
  const positions=[], uvs=[], indices=[]
  function strip(s) {
    const a=Math.max(0,Math.abs(s)-flat)/radius
    const y=radius*(1-Math.cos(a))
    const z=Math.sign(s)*(Math.min(Math.abs(s),flat)+radius*Math.sin(a))
    const i=positions.length/3
    positions.push(-10,y,z, 10,y,z)
    const v=.5-s/(2*halfLength)
    uvs.push(0,v,1,v)
    if(i) indices.push(i-2,i,i+1,i-2,i+1,i-1)
  }
  for(let i=0; i<=40; i++) strip(-halfLength + (halfLength-flat)*i/40)
  for(let i=0; i<=40; i++) strip(flat + (halfLength-flat)*i/40)
  const ramp=new THREE.BufferGeometry()
  ramp.setAttribute('position',new THREE.Float32BufferAttribute(positions,3))
  ramp.setAttribute('uv',new THREE.Float32BufferAttribute(uvs,2))
  ramp.setIndex(indices)
  // The plywood catches broad reflections along the grain. Use the pipe's
  // true normal so that the highlight rolls up the transition on a push.
  const lacquer = new THREE.MeshBasicMaterial({map:plywood(random), side:THREE.DoubleSide})
  lacquer.onBeforeCompile = shader => {
    const varying = 'varying vec3 pipeNormal, rampPosition;\n'
    shader.vertexShader = varying + shader.vertexShader.replace('#include <begin_vertex>', `
      #include <begin_vertex>
      rampPosition = position;
      float curve = max(0., abs(position.z) - 6.) / 4.5;
      pipeNormal = vec3(0., 1. - position.y / 4.5, -sign(position.z)*curve);
    `)
    shader.fragmentShader = varying + shader.fragmentShader.replace('#include <map_fragment>', `
      #include <map_fragment>
      vec3 view = normalize(cameraPosition - rampPosition);
      vec3 ray = reflect(-view,normalize(pipeNormal));
      vec3 sun = normalize(vec3(-1.,.14,.32));
      vec3 lamp = normalize(vec3(-12.4,11.3,sign(ray.z)*18.4) - rampPosition);
      float glow = pow(max(0.,dot(ray,sun)),16.);
      float light = pow(max(0.,dot(ray,lamp)),24.);
      float grain = clamp(diffuseColor.r*2.,.24,1.5);
      diffuseColor.rgb += vec3(.39,.21,.076) * glow * grain;
      diffuseColor.rgb += vec3(.3,.28,.24) * light * grain;
      diffuseColor.rgb += vec3(.008,.016,.03) * max(ray.y,0.);
    `)
  }
  scene.add(new THREE.Mesh(ramp,lacquer))
}

// Bake flat shading into the static pieces. Each batch costs a single draw.
function batch() {
  const positions=[], colors=[], indices=[]
  const palette=new Map()
  function face(points, color, shade=1) {
    if (!palette.has(color)) palette.set(color, new THREE.Color(color))
    const {r,g,b}=palette.get(color)
    const base=positions.length/3
    for (let pt of points) {
      positions.push(...pt)
      colors.push(r*shade,g*shade,b*shade)
    }
    indices.push(base,base+1,base+2)
    if(points.length===4) indices.push(base,base+2,base+3)
  }
  function box(x,y,z,w,h,d,c,angle=0) {
    const x0=x-w/2, x1=x+w/2, y0=y-h/2, y1=y+h/2, z0=z-d/2, z1=z+d/2
    const a=[x0,y0,z0], b=[x1,y0,z0], p=[x1,y0,z1], q=[x0,y0,z1]
    const A=[x0,y1,z0], B=[x1,y1,z0], P=[x1,y1,z1], Q=[x0,y1,z1]
    if(angle) {
      const cs=Math.cos(angle), sn=Math.sin(angle)
      for (const pt of [a,b,p,q,A,B,P,Q]) {
        const dx=pt[0]-x, dz=pt[2]-z
        pt[0]=x+dx*cs+dz*sn
        pt[2]=z+dz*cs-dx*sn
      }
    }
    face([A,B,P,Q],c,1.23)
    face([a,b,B,A],c)
    face([q,p,P,Q],c,.67)
    face([a,q,Q,A],c,.88)
    face([b,p,P,B],c,.52)
    face([a,b,p,q],c,.35)
  }
  function pole(a,b,r,c,n=5,r2=r) {
    const axis=new THREE.Vector3().fromArray(b).sub(new THREE.Vector3(...a)).normalize()
    const u=new THREE.Vector3(Math.abs(axis.y)>.95?1:0,Math.abs(axis.y)>.95?0:1,0).cross(axis).normalize()
    const v=new THREE.Vector3().crossVectors(u,axis)
    let p,q
    for(let i=0; i<=n; i++) {
      const angle=i*2*Math.PI/n
      const normal=u.clone().multiplyScalar(Math.sin(angle)).addScaledVector(v,Math.cos(angle))
      const A=new THREE.Vector3(...a).addScaledVector(normal,r).toArray()
      const B=new THREE.Vector3(...b).addScaledVector(normal,r2).toArray()
      if (i) face([p,q,B,A],c, .75+.4*normal.y-.18*normal.x-.18*normal.z)
      p=A
      q=B
    }
  }
  function addTo(scene) {
    const geometry=new THREE.BufferGeometry()
    geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3))
    geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3))
    geometry.setIndex(indices)
    const mesh=new THREE.Mesh(geometry,new THREE.MeshBasicMaterial({vertexColors:true, side:THREE.DoubleSide}))
    scene.add(mesh)
    return mesh
  }
  return {face, box, pole, addTo}
}

function addSky(scene) {
  // The broadcast camera looks west from +X. Wrap the panorama through its
  // full field of view, keeping the sun a little left of the centre line.
  const map=new THREE.TextureLoader().load(sunsetURL)
  map.colorSpace=THREE.SRGBColorSpace
  const positions=[], uv=[], indices=[]
  for(let i=0;i<=64;i++) {
    const u=i/64, a=(u-.397)*2.84
    for(let [v,y] of [[0,-172],[0,-33],[1,92],[1,217]]) {
      positions.push(-130*Math.cos(a),y,-130*Math.sin(a))
      uv.push(u,v)
    }
    for(let j=0;j<3 && i>0;j++) {
      const k=i*4+j
      indices.push(k-4,k-3,k,k,k-3,k+1)
    }
  }
  const wall=new THREE.BufferGeometry()
  wall.setAttribute('position',new THREE.Float32BufferAttribute(positions,3))
  wall.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2))
  wall.setIndex(indices)
  const sky=new THREE.Mesh(wall,new THREE.MeshBasicMaterial({
    map, fog:false, side:THREE.DoubleSide, depthWrite:false
  }))
  sky.renderOrder=-10
  scene.add(sky)
  scene.background=new THREE.Color('#f6a384')
  scene.fog=new THREE.Fog('#cf8a74',10,70)
}

function palm({pole,face},x,z,h,random) {
  const lean=random()*5-2.5
  const trunk=t=>[x+lean*t*t,-3+(h+3)*t,z]
  for(let j=0;j<30;j++) {
    const t=j/30,r=.324-.166*t
    pole(trunk(t),trunk(t+1/30),r,j%3?'#4e3141':'#3e2a34',7,r+.013)
    const pt=trunk(t),next=trunk(t+1/30)
    face([[pt[0],pt[1],z+r],[pt[0]+.09,pt[1],z+r*.9],
      [next[0]+.05,next[1],z+r],[next[0],next[1],z+r+.01]],'#995239')
  }
  for(let j=0;j<17;j++) {
    const a=j*2.399, dx=Math.cos(a), dz=Math.sin(a)
    const length=2.3+random()*1.6
    const lift=1.35+(j%5)*1.16, drop=3.8+random()*.7
    const color=['#292432','#292638','#534328','#393539'][j%4]
    function frond(t,s) {
      return [x+lean+dx*length*t+dz*s,h+t*lift-t*t*drop-Math.abs(s)*.66,z+dz*length*t-dx*s]
    }
    for(let k=0;k<11;k++) {
      const t=k/11, u=(k+1)/11
      for(let sign of [-1,1]) {
        const s=sign*(.49+.31*Math.sin(t*Math.PI))*(1-t*t)*(.8+random()*.4)
        face([frond(t,0),frond(u,0),frond(u+.03,s*.54),frond(t+.05,s*.61)],color,sign===1?1.6:1)
        face([frond(t+.018,0),frond(u,0),frond(t+.146,s)],k%4 ? color : '#50323d')
      }
    }
  }
}

function landscape(world, random) {
  // Pier perimeter and low boardwalk keep the sea visible above the crowd.
  world.box(0,-.58,0,72,.85,64,'#8c6559')
  for(let i=-16;i<=16;i++) {
    const p=[-34,-.15,i*1.96]
    world.pole(p,[-34,.81,p[2]],.073,ink)
    world.box(-34,.86,p[2],.16,.18,.16,'#ffd882')
    for (const sign of [-1,1]) {
      world.pole([p[2],-.15,sign*30],[p[2],.81,sign*30],.073,ink)
      world.box(p[2],.86,sign*30,.16,.18,.16,'#ffd882')
    }
  }
  for (let y of [.38,.72]) {
    world.pole([-34,y,-31],[-34,y,31],.047,ink)
    for (const sign of [-1,1]) world.pole([-34,y,sign*30],[34,y,sign*30],.047,ink)
  }
  for(const [x,z,h] of [[-29,-29,16],[-24,-20,17.5],[-28,-15,13],[-28,-6,14],
    [-32,4,19],[-25,13,12.5],[-29,20.5,18],[-29,29,15],[3,-27,13]]) {
    palm(world,x,z,h,random)
  }
}

function deckWood(random) {
  return texture(1024,256,ctx=>{
    ctx.scale(.512,.512)
    boards(ctx,random,0,0,2000,500)
    ctx.fillStyle='#3524505d'
    ctx.fillRect(0,0,2000,500)
    polygon(ctx,'#20133072',0,0,850,500,0,500)
    polygon(ctx,'#4a204985',0,0,2000,0,2000,126,670,126)
    for(let i=0;i<8;i++) {
      polygon(ctx,'#44203d56',260*i,0,260*i+14,0,260*i+314,500,260*i+300,500)
    }
    patina(ctx,random,true)
  })
}
function arena(scene,world,random) {
  const timber=deckWood(random)
  const deck=new THREE.MeshBasicMaterial({map:timber})
  const planks=timber.clone()
  planks.wrapS=planks.wrapT=THREE.RepeatWrapping
  planks.repeat.set(3,10)
  const pier=new THREE.Mesh(new THREE.PlaneGeometry(71,63),new THREE.MeshBasicMaterial({map:planks}))
  pier.rotation.x=-Math.PI/2
  pier.position.y=-.129
  scene.add(pier)
  const {box,pole,face}=world
  const signs=new THREE.MeshBasicMaterial({map:sponsors(random)})
  function sign(x,y,z,turn,w) {
    const board=new THREE.Mesh(new THREE.PlaneGeometry(w,1.25),signs)
    board.position.set(x,y,z)
    board.rotation.y=turn
    scene.add(board)
  }
  box(0,-1.21,0,21,2.4,21,ink)
  for(let s of [-1,1]) {
    // Deck, coping and edge rails.
    box(0,1.18,13*s,20,6.43,5,ink)
    const podium=new THREE.Mesh(new THREE.PlaneGeometry(20,5),deck)
    podium.rotation.x=-Math.PI/2
    podium.rotation.z=s===1?Math.PI:0
    podium.position.set(0,4.5,13*s)
    scene.add(podium)
    pole([-10,4.485,lip*s],[10,4.485,lip*s],.116,'#473444',10)
    pole([-10,4.5,lip*s],[10,4.5,lip*s],.1,'#c1cbea',10)
    pole([-10,4.55,(lip-.075)*s],[10,4.55,(lip-.075)*s],.027,cream)
    box(0,5.12,15.4*s,20.05,1.38,.14,ink)
    sign(0,5.13,s*15.316,s>0?Math.PI:0,20)
    pole([-10,5.8,s*15.4],[10,5.8,s*15.4],.047,'#adb1d0')
    box(10.7*s,-.65,0,.9,1.2,21,ink)
    if (s===-1) {
      box(10.95*s,.64,0,.18,1.49,21,ink)
      sign(10.846*s,.68,0,-s*Math.PI/2,20.99)
    }
    for(let t of [-1,1]) {
      for(let i=0; i<40; i++) {
        const edge=(step,ground=false)=>{
          const a=step*Math.PI/80
          return [s*10,ground?-.05:radius*(1-Math.cos(a)),t*(flat+radius*Math.sin(a))]
        }
        face([edge(i),edge(i+1),edge(i+1,true),edge(i,true)],ink)
        pole(edge(i),edge(i+1),.04,coral,4)
        if(i>10 && i%4===0) pole(edge(i),edge(i,true),.044,'#413152',4)
      }
      if (s===1) continue
      for(let n=0; n<=6; n++) {
        const p=[s*10.0,4.5,t*(10.5+n*.8)]
        pole(p,[p[0],5.72,p[2]],.04,ink)
      }
      for(let y of [5.06,5.72])pole([s*10,y,t*10.5],[s*10,y,t*15.4],.051,ink)
    }

  }
}

function floodlights(scene,world) {
  const {pole,box}=world
  const flare=new THREE.SpriteMaterial({
    map:texture(128,128,ctx=>{
      const grad=ctx.createRadialGradient(64,64,1,64,64,64)
      grad.addColorStop(0,'#ffffd6')
      grad.addColorStop(.18,'#ffda8cc2')
      grad.addColorStop(1,'#ff823200')
      ctx.fillStyle=grad
      ctx.fillRect(0,0,128,128)
    }),
    transparent:true, blending:THREE.AdditiveBlending, opacity:.72, depthWrite:false
  })
  for(let z of [-18.4,18.4]) {
    const x=-12.4
    const metal='#3b2c57'
    for(let d of [-.48,.48]) {
      pole([x+d,-2,z],[x+d,11.5,z],.079,metal,6)
      for(let i=0;i<10;i++) pole([x-d,i+1,z],[x+d,i+2,z],.048,metal,4)
    }
    const angle=Math.atan2(-x,-z)
    const lamp=(u,y,w)=>[x+Math.cos(angle)*u+Math.sin(angle)*w,y,z-Math.sin(angle)*u+Math.cos(angle)*w]
    box(x,11.3,z,4,1.97,.39,metal,angle)
    box(x,10.25,z,4.3,.16,.53,coral,angle)
    for(let i=-2;i<=2;i++) for(let j=0;j<2;j++) {
      box(...lamp(i*.78,10.87+j*.85,.22),.67,.69,.16,'#e89766',angle)
      box(...lamp(i*.78,10.87+j*.85,.326),.54,.59,.09,'#fffdda',angle)
      const sprite=new THREE.Sprite(flare)
      sprite.scale.set(2.14,2.14,1)
      sprite.position.set(...lamp(i*.78,10.87+j*.85,.53))
      scene.add(sprite)
    }
  }
}

function flagArt(random) {
  return texture(1024,512,ctx=>{
    for(let i=0;i<4;i++) {
      const home=i<2
      ctx.save()
      ctx.translate(i%2*512+256,Math.floor(i/2)*256+128)
      ctx.fillStyle=['#006c73','#d69c21','#8e1d22','#221829'][i]
      ctx.fillRect(-256,-128,512,256)
      const c=home?lemon:coral
      for(let dir of [-1,1]) {
        ctx.fillStyle=c
        ctx.fillRect(-256,dir*112-6,512,12)
        ctx.fillStyle=cream
        ctx.fillRect(-256,dir*100-2,512,4)
      }
      if(i===0) {
        paw(ctx,-156,4,124,lemon)
        label(ctx,"PUP ’N’",70,-36,255,53,cream)
        label(ctx,"SUDS",70,38,254,62,lemon)
      } else if(i===1) {
        paw(ctx,0,0,197,ink)
        for(let sign of [-1,1]) {
          ctx.rotate(Math.PI)
          polygon(ctx,'#085e69',94,-18,264,-53,264,-10,94,12)
          polygon(ctx,'#085e69',94,25,264,6,264,32,94,43)
        }
      } else if(i===2) {
        xBladz(ctx,0,0,.49)
      } else {
        polygon(ctx,coral,-128,-96,-28,-96,108,96,6,96)
        polygon(ctx,coral,-191,96,-87,96,186,-96,78,-96)
        polygon(ctx,cream,-176,95,10,-9,50,-11)
      }
      ctx.strokeStyle='#faad714a'
      for(let x=-240;x<250;x+=26) {
        ctx.beginPath()
        ctx.moveTo(x-12,-128)
        ctx.lineTo(x+6,128)
        ctx.stroke()
      }
      ctx.restore()
    }
    patina(ctx,random)
  })
}

// A single animated mesh for all the supporters' flags. The free edges move
// further than the stitched edges, with matching bands of light on the folds.
function flags(scene,world,random) {
  const uv=[], index=[], strips=[]
  function flag(x,z,y,width,variant,dx=0) {
    const height=width*.52
    const phase=random()*6.28
    const row=Math.floor(variant/2), col=variant%2
    world.pole([x,-.18,z],[x,y+.14,z],.04,'#413049',6)
    world.pole([x,y+.13,z],[x,y+.23,z],.055,'#e2a657',5,.025)
    for(let j=0;j<=12;j++) {
      const u=j/12
      const base=uv.length/2
      const dz=-Math.sqrt(1-dx*dx)
      strips.push({x:x+dx*u*width,y,z:z+dz*u*width,u,dx,dz,height,phase})
      uv.push((col+.014+u*.972)/2,1-(row+.015)/2,(col+.014+u*.972)/2,1-(row+.985)/2)
      if(j)index.push(base-2,base-1,base,base-1,base,base+1)
    }
  }
  for(let j=0;j<14;j++) {
    flag(-16.8,16-j*2.34,7.55+random()*1.37,2.13+random()*.52,(j<7?0:2)+j%2)
  }
  for(let j=0;j<15;j++) {
    flag(-14.22,12.25-j*1.7,5.89+random()*.58,1.21+random()*.69,(j<7?0:2)+(j+1)%2)
  }
  for(let sign of [-1,1]) {
    for(let j=0;j<6;j++) {
      flag(-10+j*2.8,sign*17.9,7+random()*1.1,2.61,(sign>0?0:2)+j%2,-sign*.83)
    }
  }
  const geo=new THREE.BufferGeometry()
  const dynamic=()=>new THREE.BufferAttribute(new Float32Array(strips.length*6),3).setUsage(THREE.DynamicDrawUsage)
  const positions=dynamic(), colors=dynamic()
  geo.setAttribute('position',positions)
  geo.setAttribute('color',colors)
  geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2))
  geo.setIndex(index)
  const material=new THREE.MeshBasicMaterial({map:flagArt(random),vertexColors:true,side:THREE.DoubleSide})
  const pennants=new THREE.Mesh(geo,material)
  pennants.frustumCulled=false
  scene.add(pennants)
  return time=>{
    for(let j=0;j<strips.length;j++) {
      const {x,y,z,u,dx,dz,height,phase}=strips[j]
      const t=phase-time*3.67+u*7.84
      const puff=Math.sin(t)*u*.37
      const drop=(.17-.149*Math.cos(t*.5))*u*height
      const light=.71+.24*Math.cos(t)+.09*Math.sin(t*2)
      positions.setXYZ(j*2,x-dz*puff,y-drop,z+dx*puff)
      positions.setXYZ(j*2+1,x-dz*puff*.88,y-drop-height,z+dx*puff*.88)
      colors.setXYZ(j*2,light*1.38,light*1.04,light*.91)
      colors.setXYZ(j*2+1,light*.83,light*.76,light*.88)
    }
    positions.needsUpdate=colors.needsUpdate=true
  }
}

function stands(scene,world,random) {
  const crews=Array.from({length:5},()=>batch())
  const shirts=['#291f32','#eed5bb','#bb1a28','#097b7b','#425875','#723150','#c95731','#f5ae3d','#834147']
  const skins=['#6e3425','#8c432d','#ba683f','#dd8b5a','#ecaa77']
  const pick=arr=>arr[Math.floor(random()*arr.length)]

  function spectator(p,home,deck=false) {
    const {pole,face}=pick(crews)
    const skin=pick(skins)
    const team=home?['#edb732','#006f7c']:['#bc2932','#25182a']
    const shirt=deck||random()<.61?pick(team):pick(shirts)
    const pants=pick(['#2c263c','#342a32','#2e3b56','#30324a','#563445'])
    const hair=pick(['#312128','#191726','#ca733d','#6d362b','#231a25'])
    const height=(random()-.5)*.24, sway=(random()-.5)*.14
    // Loft elliptical rings for the shoulders, jaw and hair. The local
    // coordinate frame turns the same poses towards either side of the pipe.
    function loft(colors,sections,count=6) {
      let prev
      for(let i=0;i<sections.length;i++) {
        const [y,w,d,x=0,b=0]=sections[i]
        const ring=[]
        for(let k=0;k<count;k++) {
          const a=(k+.5)*2*Math.PI/count
          ring.push(p(x+w*Math.sin(a),y+height,b-d*Math.cos(a)))
        }
        if(prev) for(let k=0;k<count;k++) {
          const j=(k+1)%count
          const shade= k===count-1 ? .71 : k===1 ? 1.46 : k===3 ? .51 : 1
          face([prev[k],prev[j],ring[j],ring[k]],colors[i-1],shade)
        }
        prev=ring
      }
    }
    const waist=.89, neck=1.46
    const teeWidth=.174+random()*.06
    const trim=random()<.3||deck ? (home?'#f3d267':'#e3ac93'):shirt
    loft([shirt,shirt,trim,shirt],[
      [waist,.191,.148],[1.11,.156,.113,sway*.33],[1.28,teeWidth,.153,sway*.65],
      [1.37,teeWidth+.014,.142,sway*.81],[neck,.09,.089,sway]
    ])
    const skull=1.61
    const cap=deck||random()<.26
    const hat=cap?pick(team):hair
    const headZ=-.055
    loft([skin,skin,skin,hat,hat],[
      [1.41,.066,.069,sway],[1.52,.078,.103,sway,-.091],[skull,.117,.139,sway,headZ],
      [1.69,.123,.135,sway,headZ],[1.754,.109,.114,sway,-.048],[1.802,.001,.001,sway,-.043]
    ])
    if(cap) {
      face([p(sway-.126,height+1.69,-.12),p(sway+.126,height+1.69,-.12),
        p(sway+.09,height+1.661,-.288),p(sway-.09,height+1.661,-.288)],hat,.79)
    } else if(random()<.43) {
      pole(p(sway,1.69+height,.013),p(sway,1.28+height,.109),.108,hair,6,.149)
    }
    if(random()<.65) {
      face([p(sway-.096,height+1.66,-.178),p(sway+.096,height+1.66,-.178),
        p(sway+.083,height+1.601,-.182),p(sway-.083,height+1.601,-.182)],'#21172a')
    }
    const shadow=deck?'#462e45':'#211732'
    world.face([p(-.25,.048,-.15),p(.28,.048,-.14),p(.5,.048,.29),p(-.1,.048,.32)],shadow)
    const shorts=random()>.51
    for(let dir of [-1,1]) {
      const ankle=p((.13+random()*.09)*dir,.072,(random()-.5)*.18)
      const knee=p(.14*dir,.46+height*.45,-random()*.16)
      pole(ankle,knee,shorts ? .048 : .078,shorts?skin:pants,5,.089)
      pole(knee,p(.088*dir,.946+height),.098,pants,5,.122)
      pole(ankle,p(.166*dir,.08,-.166),.071,random()<.58?ink:'#cda285',5,.063)
      const rise=deck||random()<.58
      const out=(random()-.5)*.39
      const elbow=p((.29+random()*.16)*dir,height+(rise?1.54:1.12),-.114)
      const hand=p((.352+out)*dir,height+(rise?1.91+random()*.17:.9),-.196)
      pole(p(.174*dir+sway,height+1.352),elbow,.098,shirt,5,.068)
      pole(elbow,hand,.066,skin,5,.044)
      pole(hand,[hand[0],hand[1]+(rise ? .101 : -.101),hand[2]],.064,skin,5,.04)
    }
  }

  // Leave +X open for the camera. The two fan sections face the bowl.
  for(let end of [-1,0]) {
    const base=end ? .69:3.53
    for(let row=0;row<4;row++) {
      const level=base+row*.79
      const dist=end?11.7+row*1.24:20.5+row*1.24
      const pt=(x,y,d=0)=>end?[end*(dist+d),level+y,x]:[x,level+y,dist+d]
      function slab(y,h,c) {
        world.box(...pt(0,y),end?1.27:25,h,end?25:1.27,c)
      }
      slab(-level/2-1,level+2,ink)
      slab(.019,.038,row%2?'#4a4254':'#693e49')
      world.pole(pt(-12.4,.04,-.6),pt(12.4,.04,-.6),.043,'#e79966',5)
      const count=end ? 32 : 24
      for(let i=0; i<count; i++) {
        if(random()>.95)continue
        const x=(i+.5)*24/count-12+(random()-.5)*.22
        spectator((w,y,d=0)=>pt(x+w,y,d),end?x>0:false)
      }
    }
  }
  for(let z of [-1,1]) {
    for(let i=0;i<5;i++) {
      const x=-9+i*1.06
      spectator((w,y,d=0)=>[x+w,4.46+y,z*(13.25+.8*(i%2)+d)],z>0,true)
    }
  }
  return crews.map(crew=>crew.addTo(scene))
}
export function buildVert(scene) {
  let seed=720
  function random() {
    seed=(Math.imul(seed,1664525)+1013904223)>>>0
    return seed/4294967296
  }
  addSky(scene)
  addRamp(scene,random)
  const world=batch()
  landscape(world,random)
  arena(scene,world,random)
  floodlights(scene,world)
  const crowd=stands(scene,world,random)
  const wave=flags(scene,world,random)
  world.addTo(scene)
  return time=>{
    wave(time)
    for (let i=0;i<crowd.length;i++) {
      crowd[i].position.y=.041*Math.sin(time*(4.7+i*.6)+i*1.45)
    }
  }
}
