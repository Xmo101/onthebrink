import * as THREE from 'three'
import { Block, seed, paint } from './boardwalk.js'
import { weather } from './props.js'
import { parkRails, parkRamps, ground, halfWidth, halfLength, radius } from './park-layout.js'

const { PI, sin, cos } = Math
const east = halfWidth - radius, north = halfLength - radius
const ink = '#261d34', ivory = '#fff1c4', gold = '#ffbf28'
const teams = [
  ['PUP ’N’ SUDS', '#137c80', gold],
  ['X-BLADZ', '#b4264c', '#f4c29d'],
  ['SOUL SKATERS', '#922432', gold],
  ['VENICE', '#273957', '#43d3be'],
]

function poly(c, fill, ...points) {
  c.fillStyle = fill
  c.beginPath()
  for (let i = 0; i < points.length; i += 2) c.lineTo(points[i], points[i+1])
  c.fill()
}

function disc(c, fill, x, y, r) {
  c.fillStyle = fill
  c.beginPath()
  c.arc(x, y, r, 0, PI*2)
  c.fill()
}

function label(c, text, x, y, w, h, fill, tag = false) {
  c.save()
  c.translate(x, y)
  c.font = tag ? '100px "Permanent Marker", sans-serif' : '900 100px "Barlow Condensed", sans-serif'
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.transform(1, -.055, -.21, 1, 0, 0)
  c.scale(w/c.measureText(text).width, h/74)
  c.lineJoin = 'round'
  c.strokeStyle = ink
  c.lineWidth = 14
  c.strokeText(text, 0, 3)
  c.fillStyle = fill
  c.fillText(text, 0, 3)
  c.restore()
}

function paw(c, x, y, r, fg) {
  c.save()
  c.translate(x, y)
  c.scale(r, r)
  for (const sign of [-1,1]) {
    disc(c, fg, sign*.77, -.27, .24)
    disc(c, fg, sign*.3, -.71, .261)
    disc(c, fg, sign*.29, .47, .41)
  }
  disc(c, fg, 0, .23, .44)
  c.restore()
}

function local(f, x, y, d) {
  return [f.x + x*f.cos + d*f.sin, y, f.d - x*f.sin + d*f.cos]
}

function arrow(c, x, y, size, color) {
  const end = y + size*.48
  poly(c, color, x-size, end, x, y, x+size, end, x+size, end+size*.26,
    x, y+size*.26, x-size, end+size*.26)
}

// Share expansion joints, wheel marks and hairline cracks across the flat.
// This tile repeats independently of the painted lines and baked shadows.
function slab(c) {
  const rand = seed(29)
  c.fillStyle = '#c9c9c9'
  c.fillRect(0, 0, 768, 768)
  for (let y=0; y<768; y+=256) {
    for (let x=0; x<768; x+=256) {
      c.fillStyle = rand() < .5 ? '#14121f0d' : '#ffffff19'
      c.fillRect(x, y, 256, 256)
      for (const [offset, color] of [[1, '#ffffff'], [0, '#858585']]) {
        c.fillStyle = color
        c.fillRect(x+offset, y, 1, 256)
        c.fillRect(x, y+offset, 256, 1)
      }
      for (let i=0; i<4; i++) {
        let u=x, v=y+rand()*256
        for (let j=0; j<9; j++) {
          const a=u+rand()*7, b=v+rand()*13-5
          poly(c, '#54434e88', u,v, u+1,v+1, a+1,b+1, a,b)
          u=a; v=b
        }
      }
    }
  }
  for (let i=0; i<3800; i++) {
    c.fillStyle = i%2 ? '#31232845' : '#ffffff86'
    c.fillRect(rand()*768, rand()*768, 1+rand()**4*4, 1+rand()**4*3)
  }
  for (let i=0; i<98; i++) {
    const a = rand()*6
    c.beginPath()
    c.arc(rand()*768, rand()*768, 80+rand()*200, a, a+rand()*.65)
    c.lineWidth = rand()*3
    c.strokeStyle = '#4037452e'
    c.stroke()
  }
  weather(c.canvas, .69)
}

function palmShade(c) {
  const rand = seed(90)
  const cast = (x,d,h)=>{
    c.save()
    c.translate(x,-d)
    const shade = '#291f454e'
    const u = 1.6*h, v = 1.4*h
    poly(c,shade, 0,-.41,u,v-.27,u,v+.27,0,.41)
    c.translate(u,v)
    c.transform(1.2,.28,.4,1,0,0)
    c.beginPath()
    for (let i=0; i<12; i++) {
      c.rotate(PI/6)
      const radius = 2.2+2.8*rand()
      c.moveTo(0,0)
      c.lineTo(radius*.58,-.45)
      c.lineTo(radius,0)
      for(let j=9;j>0;j--) {
        c.lineTo(radius*j/10,.11)
        c.lineTo(radius*j/10+.27,.54*rand()+.14)
      }
      c.lineTo(0,0)
    }
    c.fillStyle = shade
    c.fill()
    c.restore()
  }
  for (let d=-34;d<=50;d+=12) {
    cast(-38,d,12+rand()*5)
    if (d===-34 || d===14) cast(-38,d+3,11+rand()*3)
  }
  cast(-20,58,15)
  cast(-23,61,18)
  cast(-33,59,16)
}

function concrete(c,w,h) {
  c.setTransform(w/(2*east),0,0,h/(2*north),w/2,h/2)
  const light = c.createLinearGradient(-east,-15,east,15)
  light.addColorStop(0, '#f4af78')
  light.addColorStop(.45, '#b98878')
  light.addColorStop(1, '#77566d')
  c.fillStyle = light
  c.fillRect(-east,-north,2*east,2*north)

  // A sun-bleached circular mural beneath the long centre rail.
  c.save()
  c.globalAlpha = .75
  c.rotate(-.17)
  for (const [r,fill] of [[9.5,ink],[9.25,ivory],[9,ink],[8.3,gold],[7.94,'#16646d']]) {
    disc(c, fill, 0, 0, r)
  }
  for (let i=0; i<18; i++) {
    c.rotate(PI/9)
    poly(c, '#54bab743', 0,0,-.64,-7.84,.64,-7.84)
  }
  paw(c,0,-3.1,3.7,gold)
  poly(c, ink, -10.4,1, 11,-.7, 10,3, -11.4,4.7)
  label(c,'PUP ’N’ SUDS',0,2,18.7,2.75,ivory)
  label(c,'DOG WASH',0,5.5,7.2,1.43,gold)
  c.restore()

  for (const sign of [1,-1]) {
    c.save()
    c.scale(sign,sign)
    c.fillStyle = '#e9b57c'
    c.fillRect(-east,-north,east*2,.16)
    c.fillRect(-east,-north,.16,north*2)
    c.fillStyle = '#62384d'
    c.fillRect(-east,-north,east*2,.07)
    c.fillRect(-east,-north,.07,north*2)
    c.globalAlpha = .71
    label(c,sign>0?'SOUL SKATERS':'X-BLADZ',0,-41,sign>0?17:12,2.4,ivory)
    c.restore()
  }

  for (const f of parkRamps) {
    const l = f.length/2, b = f.base
    c.save()
    c.translate(f.x,-f.d)
    c.rotate(f.angle)
    for (const sign of [1,-1]) {
      c.save()
      c.scale(sign,sign)
      for (let i=0; i<3; i++) arrow(c,0,l+.5+i*.76,1.1,'#ffedb8cd')
      c.restore()
    }
    c.fillStyle = '#251b3d45'
    c.fillRect(-b-.12,-l-.12,2*b+.24,2*l+.24)
    const sx = f.height*(1.6*f.cos+1.4*f.sin), sy = f.height*(1.4*f.cos-1.6*f.sin)
    const edge = Math.sign(sx)*b
    poly(c,'#22183588',edge,-l,Math.sign(sx)*f.ridge+sx,sy,edge,l)
    c.restore()
  }
  for (const f of parkRails) {
    const l = f.length/2
    c.save()
    c.translate(f.x,-f.d)
    c.rotate(f.angle)
    c.fillStyle = '#42244238'
    c.fillRect(-.16,-l,.32,2*l)
    c.fillStyle = '#24162f9e'
    const x = f.height*(1.6*f.cos+1.4*f.sin), y = f.height*(1.4*f.cos-1.6*f.sin)
    c.fillRect(x-.087,-l+y,.174,2*l)
    c.strokeStyle = c.fillStyle
    c.lineWidth = .135
    c.beginPath()
    for (const d of supports(f)) {
      c.fillRect(-.25,d-.16,.5,.32)
      c.moveTo(0,d)
      c.lineTo(x,d+y)
    }
    c.stroke()
    for (const sign of [-1,1]) {
      c.fillStyle = '#fee1ac96'
      for (let d=-l;d<l;d+=1.25) c.fillRect(sign*.69,d,.07,.72)
    }
    c.restore()
  }
  palmShade(c)
}

function supports(f) {
  const n = Math.ceil(f.length/3.5)
  return Array.from({length:n+1}, (_,i)=>(i/n-.5)*(f.length-.52))
}

// Each ramp has a plywood top, painted riser and two styles of quarter pipe.
// Fit all three and the variations into one atlas.
function artwork(c) {
  const rand = seed(654)
  const tags = ['NUNYA!', 'SKATE HARD', 'SOUL', 'BEACH ’98', 'DOG WASH', 'X-BLADZ', 'SKATE FOR FUN', 'VENICE']
  function panel(x,y,w,h,draw) {
    c.save()
    c.translate(x,y)
    c.beginPath()
    c.rect(0,0,w,h)
    c.clip()
    draw()
    c.restore()
  }
  function rect(color,x,y,w,h) {
    c.fillStyle = color
    c.fillRect(x,y,w,h)
  }
  function scuffs(w,h) {
    for (let i=0; i<1600; i++) {
      const x = rand()*w, y = rand()*h
      const n = rand()**5*92
      poly(c, i%3 ? '#1e17291a' : '#fff0b337', x,y,x+rand()*5,y,x+n*(rand()-.5),y+n)
    }
  }
  teams.forEach(([name,base,accent],i)=>{
    panel(512*i,0,512,512,()=>{
      // Strips of birch ply, countersunk screws and a bolted steel toe plate.
      rect('#ca7950',0,0,512,512)
      for (let j=0; j<2600; j++) {
        rect(j%2 ? '#ffe1a41d' : '#81343c1a',rand()*512,rand()*512-32,rand()*2,rand()*80)
      }
      for (let x=32; x<480; x+=112) {
        for (let y=0; y<512; y+=246) {
          rect(rand()>.5 ? '#59262c19' : '#ffcd8522',x,y,112,246)
          rect('#6f4543',x,y,1.6,246)
          rect('#6f4543',x,y,112,1.5)
          rect('#f6ba82',x+2,y,1.1,246)
          for (let k=0; k<6; k++) {
            for (const u of [x+6,x+106]) disc(c,'#663c3d',u,y+k*46+7,1.6)
          }
        }
      }
      for (const sign of [1,-1]) {
        c.save()
        if (sign<0) c.transform(-1,0,0,1,512,0)
        poly(c,base,0,0,210,0,26,208,42,454,0,510)
        rect(ink,0,0,34,512)
        rect(accent,12,0,20,512)
        for (let k=0;k<10;k++) {
          const y=k*56
          poly(c,ink,12,y+26,33,y,33,y+26,12,y+52)
        }
        rect(ink,49,284,8,228)
        rect(accent,57,284,5,228)
        c.restore()
      }
      poly(c,base,0,0,512,0,512,42,256,176,0,42)
      for (let n=0;n<3;n++) {
        arrow(c,256,39+n*47,100,ink)
        arrow(c,256,32+n*47,100,accent)
      }
      if (!i) paw(c,256,251,60,ivory)
      else if (i===1) label(c,'X',256,250,114,108,base)
      else label(c, i===2 ? '98' : 'CA',256,256,110,82,ivory)
      poly(c,base,84,327,454,294,433,386,65,411)
      label(c,name,256,348,328,57,i===1 ? ivory : accent)
      rect('#352131',0,482,512,30)
      rect('#998085',0,486,512,23)
      rect('#f8c49b',0,486,512,3)
      for (let x=18;x<512;x+=36) disc(c,ink,x,497,2)
      scuffs(512,512)
    })
    panel((i%2)*1024,512+Math.floor(i/2)*160,1024,160,()=>{
      rect(base,0,0,1024,160)
      for(let x=0;x<1024;x+=64) {
        poly(c, '#32152e40',x,160,x+36,160,x+144,0,x+108,0)
      }
      rect(ink,0,134,1024,26)
      rect(accent,0,133,1024,6)
      label(c,name,512,86,386,60,ivory)
      for (const x of [243,781]) label(c,'★',x,99,50,43,accent)
      scuffs(1024,160)
    })
  })
  // Across an eight-panel repeat, alternate bright wheatpaste, a handstyle
  // tag and plainer stretches of exposed, skated concrete.
  tags.forEach((tag,i)=>{
    const [,base,accent] = teams[i%4]
    panel((i%2)*1024,832+Math.floor(i/2)*304,1024,304,()=>{
      const gradient = c.createLinearGradient(0,0,0,304)
      gradient.addColorStop(0,'#412036')
      gradient.addColorStop(.12,'#98635b')
      gradient.addColorStop(.53,'#d39376')
      gradient.addColorStop(1,'#c38a79')
      rect(gradient,0,0,1024,304)
      for(let x=0;x<1024;x+=256) {
        rect('#64364099',x,0,2,304)
        rect('#f7c79588',x+2,0,2,304)
      }
      if(i%2===0 || i===5) {
        for(let j=0;j<86;j++) {
          const x = rand()*640+184, y = rand()*110+83
          disc(c,base,x,y,rand()*44)
          rect(base,x,y,3,rand()*92)
          disc(c,base,x+rand()*172-86,rand()*201+63,rand()**3*7)
        }
        poly(c,base,85,201,602,60,968,109,424,227)
        poly(c,accent,174,250,631,201,812,210,264,231)
        label(c,tag,512,151,615,102, i===2? gold : ivory,true)
      } else {
        for(let j=0; j<3; j++) {
          c.save()
          c.translate(210+rand()*610,145+rand()*80)
          c.rotate(rand()-.5)
          label(c, tags[(j+i*2+1)%8], 0, 0, rand()*139+125, rand()*29+27, j===0 ? accent : base,true)
          c.restore()
        }
      }
      // Worn pool tile along the coping.
      rect(ink,0,0,1024,39)
      for (let x=0; x<1024; x+=16) {
        for (let y=0; y<2; y++) rect((x/16+y)%2 ? base : ivory,x,7+y*15,15,14)
      }
      rect(gold,0,40,1024,5)
      scuffs(1024,304)
    })
  })
  weather(c.canvas,.8)
}

function spine(map, metal, f, i) {
  const index = [0,2,3,1,0,3,2,1][i%8]
  const w=f.ridge, l=f.length/2, h=f.height
  for (const s of [1,-1]) {
    const a=local(f,-s*f.base,0,-s*l), b=local(f,s*f.base,0,-s*l)
    const p=local(f,-s*w,h,0), q=local(f,s*w,h,0)
    const lit = s*(f.sin-f.cos)>0
    map.mapped(a,b,q,p,[index*512+2,2,508,508],lit?'#ffefd6':'#dbbed2',lit?'#ffffff':'#f9dcdc')
    const near=local(f,s*f.base,0,s*l)
    const lightSide = s*(f.cos+f.sin)<0
    map.triangle(b,near,q,lightSide ? '#e1ab87':'#897593', lightSide ? '#ffeacc':'#d7b5b3')
    const u = index%2*.5 + .002, v = 1-(512+Math.floor(index/2)*160+158)/2048
    map.uvs.push(u,v,u+.496,v,u+.248,v+.075)
    metal.pole(b,q,.037,'#ffcf85','#492336',.037,6)
  }
  metal.pole(local(f,-w,h,0),local(f,w,h,0),.057,'#fff0bc','#33243c',.057,8)
}

// Wrap the four faces around the same nested rectangles as ground(). End
// points meet diagonally in the corners, with even steps along the arc.
function transitions(map, metal) {
  const steps = 16
  for (let side=0; side<4; side++) {
    const s = side<2 ? 1 : -1
    const count = side%2 ? 7 : 5
    const rim = new THREE.Color(['#8a728c','#ffdc9d','#ffcb8a','#866883'][side])
    const base = new THREE.Color(['#fff3e4','#b5a4c2','#d9c6d5','#ffefd8'][side])
    const shade = Array.from({length:steps+1},(_,j)=>base.clone().lerp(rim,j/steps).getHex())
    const point = (i,j)=>{
      const r=radius*sin(PI*.5*j/steps)
      const t=2*i/count-1
      const x=(east+r)*s*(side%2 ? 1 : t)
      const d=(north+r)*s*(side%2 ? -t : 1)
      return [x,ground(x,d),d]
    }
    for (let i=0;i<count;i++) {
      const index=(i+side*3)%8
      for (let j=0;j<steps;j++) {
        map.mapped(point(i,j),point(i+1,j),point(i+1,j+1),point(i,j+1),
          [index%2*1024+1,832+Math.floor(index/2)*304+2+(steps-1-j)*300/steps,1022,300/steps],
          shade[j],shade[j+1])
      }
      metal.pole(point(i,steps),point(i+1,steps),.097,'#ffe3ae','#382d48',.097,8)
    }
  }
}

function rail(m,f,i) {
  const l=f.length/2, h=f.height
  const [,paintColor,accent]=teams[i%4]
  // Hard bands of sunset and skylight across the polished steel.
  const colors = ['#ffc178','#ffefb9','#fff8da','#a18292','#593758',ink,ink,'#904161']
  const point = (j,d)=>local(f, .095*cos(j*PI/4),h-.088+.095*sin(j*PI/4),d)
  for (let j=0;j<8;j++) {
    m.face(point(j,-l),point(j+1,-l),point(j+1,l),point(j,l),colors[j])
    for (const d of [-l,l]) m.triangle(local(f,0,h-.088,d),point(j,d),point(j+1,d),accent,ink)
  }
  for (const d of supports(f)) {
    const pole = (y,end,r,light,shade,endR=r)=>m.pole(local(f,0,y,d),local(f,0,end,d),r,light,shade,endR,8)
    pole(0,.08,.21,'#b98772',ink,.08)
    pole(.08,h-.12,.076,paintColor,ink)
    pole(h-.32,h-.19,.084,accent,'#773445')
    pole(.068,.15,.104,accent,'#55283e',.076)
  }
}

export function buildParkSurfaces(scene) {
  const map = new Block(), metal = new Block()
  transitions(map,metal)
  parkRamps.forEach((f,i)=>spine(map,metal,f,i))
  parkRails.forEach((f,i)=>rail(metal,f,i))

  const floor = new THREE.PlaneGeometry(2*east,2*north)
  floor.rotateX(-PI/2)
  floor.setAttribute('uv1',floor.getAttribute('uv').clone())
  const tile = paint(768,768,slab)
  tile.channel = 1
  tile.wrapS = tile.wrapT = THREE.RepeatWrapping
  tile.repeat.set(east/6,north/6)
  scene.add(new THREE.Mesh(floor,new THREE.MeshBasicMaterial({
    map:paint(east*44,north*44,concrete),lightMap:tile,lightMapIntensity:PI*1.67,
  })))
  const mat = { vertexColors:true, side:THREE.DoubleSide }
  scene.add(map.build(new THREE.MeshBasicMaterial({...mat,map:paint(2048,2048,artwork)})),
    metal.build(new THREE.MeshBasicMaterial(mat)))
}
