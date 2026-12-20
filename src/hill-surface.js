import * as THREE from 'three'
import { paint, seed } from './boardwalk.js'
import { weather } from './props.js'
import { halfWidth } from './hill-layout.js'

const span = 2 * halfWidth
function line(c, color, width, from, to) {
  c.strokeStyle = color
  c.lineWidth = width
  c.beginPath()
  c.moveTo(...from)
  c.lineTo(...to)
  c.stroke()
}

function field(c, size, school) {
  const rand = seed(5205)
  c.save()
  c.scale(size / span, size / span)
  c.fillStyle = school ? '#bda79c' : '#7c7886'
  c.fillRect(0, 0, span, span)
  // Tar repairs and wheel tracks run with traffic. Expansion joints cross the quad.
  for (let i = 0; i < 78; i++) {
    c.fillStyle = i % 4 ? '#3d223008' : '#ffdbbe0d'
    c.fillRect(rand()*span, rand()*span, .2 + rand()*4, 1 + rand()*10)
  }
  const joint = (a, b) => {
    line(c, '#ffefd576', .05, a.map(n => n+.034), b.map(n => n+.034))
    line(c, '#33182287', .038, a, b)
  }
  if (school) {
    for (let i = 0; i < span; i += 3) {
      joint([i,0], [i,span])
      joint([0,i], [span,i])
    }
  } else {
    for (let i = 0; i < 8; i++) {
      const x = 2.25 + i * 4.5
      for (const dir of [-1, 1]) {
        const g = c.createLinearGradient(x + dir - 1, 0, x + dir + 1, 0)
        g.addColorStop(0, '#38193600'); g.addColorStop(.5, '#40283c33'); g.addColorStop(1, '#361f4100')
        c.fillStyle = g
        c.fillRect(x + dir - 1, 0, 2, span)
      }
    }
  }
  for (let i = 0; i < 75; i++) {
    let x = rand()*span, y = rand()*span
    const vx = rand()-.5, vy = rand()-.5
    for (let j = 0; j < 24; j++) {
      const nx = x + vx*.23 + (rand()-.5)*.18, ny = y + vy*.34 + (rand()-.5)*.18
      line(c, '#38233470', .027, [x,y], [nx,ny])
      if (rand() > .87) line(c, '#3316335a', .023, [x,y], [x - vy*.27, y + vx*.27])
      x = nx; y = ny
    }
  }
  for (const x of [.4, span - .4]) {
    joint([x,0],[x,span])
    c.fillStyle = '#241725'
    c.fillRect(x-.195,2,.39,.95)
    for (let j = 0; j < 10; j++) line(c, '#9e8e86', .044, [x-.2,2+j*.1],[x+.2,2+j*.1])
  }
  for (const side of [-1,1]) {
    const center = span / 2
    const lane = center + side * 15
    line(c, school ? '#09778699' : '#dc775489', 2.7, [lane,0],[lane,span])
    for (const dx of [-1,1]) {
      line(c, '#fff7d8c0', .115,[lane + dx*1.28,0],[lane + dx*1.28,span])
      if (school) line(c, '#26596b75', .2,[center + dx*4.5,0],[center + dx*4.5,span])
    }
    if (!school) {
      const x = center + side*.142
      line(c, '#ffcb54eb', .156, [x,0],[x,span])
      for (let d = 0; d < span; d += 9) {
        for (const lane of [4.5,9]) {
          const x = center + lane*side
          line(c, '#fff7dfbc', .12, [x,d+.5],[x,d+3.5])
        }
        c.fillStyle = '#ffecae'
        c.fillRect(x-.05, d+2, .1, .13)
      }
    }
  }
  for (let i = 0; i < 9000; i++) {
    c.fillStyle = i % 3 ? '#37222d47' : '#fdf1d254'
    c.fillRect(rand()*span,rand()*span,rand()*.077,rand()*.118)
  }
  for (let i = 0; i < 42; i++) {
    const x = rand()*span, y = rand()*span
    c.beginPath()
    c.moveTo(x,y)
    c.quadraticCurveTo(x-1, y+1, x+rand()*3, y+rand()*7)
    c.strokeStyle = i%2 ? '#35192932' : '#fff9ee22'
    c.lineWidth = rand()*.17
    c.stroke()
  }
  c.restore()
  weather(c.canvas, school ? .91 : .86)
}

// A weathered timber finish at the pier. Joints and screws live in the
// colour map to avoid flickering coplanar geometry in the distance.
function timber(c, size) {
  const rand=seed(1998)
  const step=size/24
  c.fillStyle='#58373b'
  c.fillRect(0,0,size,size)
  for(let i=0;i<24;i++) {
    const y=i*step
    c.fillStyle=['#bb855d','#bc845d','#af7c5e','#c18565'][Math.floor(rand()*4)]
    c.fillRect(0,y+1,size,step-1)
    line(c,'#f6c89388',1,[0,y+2],[size,y+2])
    for(let j=0;j<190;j++) {
      c.fillStyle = j%2 ? '#54302f24' : '#ffd39e26'
      c.fillRect(rand()*size,y+rand()*step,rand()*136,rand()*1.8)
    }
    for(const base of [0,size/2]) {
      const x=base+32+(i%3)*size/6
      line(c,'#532c2f99',1,[x,y],[x,y+step])
      c.fillStyle='#473138'
      for(const dx of [-5,4]) for (const dy of [5,step-5]) c.fillRect(x+dx,y+dy,2,2)
    }
  }
  weather(c.canvas,.98)
}

// A single strip of lighting covers the full course. Its coordinates are in
// metres so the scenery can stamp shadows at the same positions as its meshes.
export function pavement(scene, course) {
  const { stage, baseAt, pits, breaks, pads } = course
  const school = stage.theme === 'school'
  const lo = -40, hi = stage.length + 70
  const map = paint(1536, 1536, (c, w) => field(c,w,school))
  const lightMap = paint(448, 4096, (c,w,h) => {
    c.translate(w/2, h*hi/(hi-lo))
    c.scale(w/span, -h/(hi-lo))
    const g = c.createLinearGradient(-halfWidth,0,halfWidth,0)
    for (const [s, col] of [[0,'#765e80'], [.085,'#beb2cd'], [.24,'#ffdabd'], [.42,'#ffe1bf'], [.56,'#e8cdd5'], [.88,'#d0bdca'], [1,'#785a79']]) g.addColorStop(s,col)
    c.fillStyle = g
    c.fillRect(-halfWidth,lo,span,hi-lo)
    // Broad pools of late-afternoon light and ambient occlusion.
    for (let d = 36; d < hi; d+=97) {
      const a = c.createLinearGradient(0, d-22, 11, d+15)
      a.addColorStop(0,'#41295100'); a.addColorStop(.46,'#492e5557'); a.addColorStop(1,'#41295100')
      c.fillStyle = a
      c.fillRect(-halfWidth,d-32,span,62)
    }
    for (const p of pads) {
      c.fillStyle = '#37204028'
      if (p.kind === 'bank') continue
      for (const r of [.12,.23,.36,.52,.8]) c.fillRect(p.x0-r,p.d0-r,p.x1-p.x0+2*r,p.d1-p.d0+2*r)
    }
  })
  lightMap.channel = 1
  lightMap.anisotropy = 2
  const c = lightMap.image.getContext('2d')
  const pier = !school && pits.length ? pits.at(-1).d1 : hi
  const points = [lo, ...breaks,...pits.flatMap(p => [p.d0,p.d1]),hi].sort((a,b) => a-b)
  function segment(from,to,map,repeat) {
    const pos=[],uv=[],uv1=[]
    for (let i=0;i<points.length-1;i++) {
      const a=points[i], b=points[i+1]
      if (a<from || b>to || pits.some(p=>p.d0<=a && p.d1>=b)) continue
      for (const [x,d] of [[-1,a],[1,a],[1,b],[-1,a],[1,b],[-1,b]]) {
        pos.push(x*halfWidth,baseAt(d),-d)
        uv.push((x+1)*.5*repeat,d/span*repeat)
        uv1.push((x+1)*.5,(d-lo)/(hi-lo))
      }
    }
    map.wrapS=map.wrapT=THREE.RepeatWrapping
    map.anisotropy=8
    const mesh=new THREE.BufferGeometry()
    mesh.setAttribute('position',new THREE.Float32BufferAttribute(pos,3))
    mesh.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2))
    mesh.setAttribute('uv1',new THREE.Float32BufferAttribute(uv1,2))
    const mat=new THREE.MeshBasicMaterial({map, lightMap, lightMapIntensity: Math.PI*1.48})
    scene.add(new THREE.Mesh(mesh,mat))
  }
  segment(lo,pier,map,1)
  if (pier<hi) segment(pier,hi,paint(768,768,timber),3)
  const shadow = (x0,x1,d0,d1,h,ramp=false) => {
    const u = h*1.19, v = h*.95
    c.fillStyle = '#392947a7'
    c.beginPath()
    c.moveTo(x0,d1)
    c.lineTo(x0,d0)
    if (ramp) c.lineTo(x1,d0)
    else {
      c.lineTo(x0+u,d0-v)
      c.lineTo(x1+u,d0-v)
    }
    c.lineTo(x1+u,d1-v)
    c.lineTo(x1,d1)
    c.fill()
  }
  const tree = (x,d,h) => {
    const tip = [x+1.19*h,d-.95*h]
    line(c,'#493550a5',.31,[x,d],tip)
    c.save()
    c.translate(...tip)
    for (let i = 0; i < 14; i++) {
      c.rotate(2.4)
      const r = 2.9 + Math.sin(i)
      c.beginPath()
      c.moveTo(0,0)
      c.quadraticCurveTo(r*.45,.81,r,.45)
      c.quadraticCurveTo(r*.65,-.43,0,0)
      c.fillStyle = '#513b57b2'
      c.fill()
    }
    c.restore()
  }
  const rail = f => {
    const p = (x,d,h) => [x+1.19*h,d-.95*h]
    line(c,'#3b3250d0',.16,p(f.x0,f.d0,f.h0),p(f.x1,f.d1,f.h1))
  }
  return {shadow, tree, rail}
}

// One sheet for race banners, pressed plywood, lockers, window bays and kerb signs.
export function hillSigns(c, size, school) {
  const rand = seed(9842)
  const aqua = school ? '#127783' : '#cc412f', navy = '#252338', sand = '#ffcd69', white = '#fff6d5'
  c.save()
  c.scale(size/2048,size/2048)
  const rect = (x,y,w,h,col) => { c.fillStyle = col; c.fillRect(x,y,w,h) }
  const label = (x,y,str,w,h,ink,script = false) => {
    c.save()
    c.translate(x,y)
    c.font = script ? '100px "Permanent Marker", cursive' : '100px Anton, sans-serif'
    c.textAlign = 'center'; c.textBaseline = 'middle'
    c.fillStyle = ink
    c.scale(w / c.measureText(str).width,h / 80)
    c.fillText(str,0,0)
    c.restore()
  }
  for (let i=0; i<4; i++) {
    const y = i*160, body = [aqua,navy,sand,navy][i], ink = [white,sand,navy,white][i]
    rect(0,y,1024,160,body)
    for (let x=0;x<1024;x+=48) {
      line(c,ink+'17',24,[x,y+6],[x-60,y+154])
    }
    for (const t of [y+10,y+143]) rect(0,t,1024,6,ink)
    const word = school ? ['PACIFIC HIGH','PANTHERS','CLASS OF ’98','SOUL SKATERS'] : ['VENICE • CA','SOUL SKATERS','X-BLADZ','PUP ’N’ SUDS']
    label(505,y+82,word[i],714,90,ink,i===3)
    for (const x of [80,932]) label(x,y+83,'★',86,86,ink)
  }
  rect(0,640,1024,384,navy)
  for (const x of [0,736]) for (let i=0;i<4;i++) for (let j = 0; j<5; j++) {
    if ((i+j)%2) rect(x+i*72,640+j*76,72,76,white)
  }
  label(512,840,'FINISH',418,230,sand)
  // 4-by-8 sheets, screw heads, black steel edges, worn arrow stencils.
  rect(1024,0,1024,1024,'#b97140')
  for (let y=0;y<1024;y+=170.67) {
    for (let x=1024; x<2048;x+=341.33) {
      rect(x,y,341,171,rand()>.5?'#da935b':'#cf8852')
      for (let i=0;i<500;i++) rect(x+rand()*292,y+rand()*170,1+rand()*52,rand()*2.6,rand()>.6?'#ffe6aa2e':'#6936302c')
      rect(x,y,341,3,'#692e29')
      rect(x,y+3,341,2,'#fce3a4')
      rect(x,y,2,170,'#743e30')
      for (const a of [10,331]) for(const b of [10,83,159]) rect(x+a,y+b,5,5,navy)
    }
  }
  for (const x of [1032,1976]) {
    rect(x,0,64,1024,navy)
    for (let y=0;y<1024;y+=85) line(c,sand,29,[x+6,y+16],[x+55,y+58])
  }
  for (const y of [320,600]) {
    for (const sign of [-1,1]) for (const [off,w,col] of [[24,94,navy],[0,80,white]]) {
      line(c,col,w,[1536+sign*264,y+134+off],[1536-sign*18,y+off])
    }
  }
  rect(1024,0,1024,45,sand)
  rect(1024,45,1024,11,navy)
  // School wing and shop upper-floor windows.
  rect(0,1024,1024,512,school?'#b46748':'#d7ad94')
  for(let y=1024;y<1536;y+=14) {
    rect(0,y,1024,1,'#4c2b2a55')
    for(let x=(y%4)*12;x<1024;x+=44)rect(x,y,1,14,'#402a2477')
  }
  for(let i=0; i<6; i++) {
    const x = 24+i*166
    rect(x,1095,147,308,'#814839')
    rect(x,1086,147,308,white)
    const g = c.createLinearGradient(0,1090,0,1373)
    g.addColorStop(0,navy); g.addColorStop(.36,'#943e40'); g.addColorStop(.56,rand()>.52?'#ffbd6f':'#b8765e'); g.addColorStop(.76,'#603843'); g.addColorStop(1,navy)
    rect(x+7,1096,133,284,g)
    for (let t=1100; t<1170+i*8; t+=9) rect(x+7,t,133,6,'#322137bb')
    rect(x+68,1096,8,288,navy)
    rect(x+7,1170,133,10,navy)
    rect(x-4,1389,154,20,'#65303a')
    rect(x-4,1389,154,8,white)
  }
  rect(0,1024,1024,35,'#35132788')
  for (let i=0; i<8; i++) {
    const x=1024+i*128
    rect(x,1024,128,512,'#142635')
    rect(x+3,1032,120,493,i%2 ? '#257b78':'#438d87')
    rect(x+3,1032,4,493,'#86ccc1')
    rect(x+112,1032,9,493,'#235566')
    for (let k=0;k<6;k++) for(const y of [1090,1420]){
      rect(x+29,y+k*10,65,6,'#213644')
      rect(x+29,y+k*10,65,2,'#7fb29e')
    }
    rect(x+18,1210,18,62,navy)
    rect(x+18,1212,14,48,'#c8abab')
    label(x+64,1062,190+i,37,17,white)
    if(i%3===0)label(x+70,1340,'98',56,42,sand,true)
  }
  // Ribbed rear door, caution strips and recessed brake lights.
  rect(0,1536,1024,512,school?'#e4a534':'#cdcccc')
  for (let y=1545;y<2048;y+=15) rect(0,y,1024,2,'#52293566')
  for (const x of [0,918]) {
    rect(x,1536,106,512,navy)
    for(let i=0;i<5;i++) rect(x+12,1570+i*95,78,42,i%2?sand:'#eb4124')
  }
  label(512,1730,school?'SCHOOL BUS':'PUP ’N’ SUDS',688,119,navy)
  label(512,1900,school?'PACIFIC HIGH':'MOBILE PET WASH',535,59,aqua)
  rect(1024,1536,1024,512,navy)
  for(let i=0;i<6;i++) line(c,sand,83,[1024+i*144,2018],[1232+i*144,1568])
  c.restore()
  weather(c.canvas, .96)
}
