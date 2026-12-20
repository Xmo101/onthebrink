import * as THREE from 'three'
import { halfWidth } from './hill-layout.js'
import { hillHorizon } from './horizon.js'
import { Block, palm, crowd, coastAtlas, shopAtlas, paint as paintTexture } from './boardwalk.js'
import { pavement, hillSigns } from './hill-surface.js'
import { weather } from './props.js'

// Draws a downhill course from the same pads and rails the simulation rides.
// Light is baked into the vertex colours like the other locations: a low sun
// ahead and to the left, soft shade on the far sides, and darker feet where
// things meet the ground.
const paint = ['#d9534a', '#3f7f9c', '#f1c453', '#e8e2d6', '#5e4b7a', '#4f9a7b']
const flags = ['#ff5c3a', '#ffca08', '#2fb5a8', '#f7f1e6', '#7c5cc4']
const sun = new THREE.Vector3(-45, 38, -36).normalize()
// Each theme dresses the same shapes differently.
const themes = {
  beach: {
    sky: '#f4a27e', fog: '#dba099', rail: '#ffd23f', water: '#4397ad',
    walls: ['#f2c7a0', '#f6dfb4', '#e9a98f', '#bcd3c2', '#f0b8a6', '#d9c7e0'], trim: '#fff3df', roof: '#b4573f',
    divider: '#8e4a4f', finish: '#ff5c3a',
  },
  school: {
    sky: '#f6b48a', fog: '#deae91', rail: '#3f8fd0', water: '#3f9fc4',
    walls: ['#c96f55', '#e7d3b6', '#b85f4c', '#ecdcc0', '#c97a5c', '#d8c3a4'], trim: '#f4ead8', roof: '#6f5a66',
  },
}

export function buildHill(scene, course, panorama) {
  const { pads, rails, pits, baseAt, breaks } = course
  const hill = course.stage, theme = themes[hill.theme] || themes.beach
  const end = hill.length
  scene.background = new THREE.Color(theme.sky)
  scene.fog = new THREE.FogExp2(theme.fog, .0056)
  let seed = 1998
  const random = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32
  const pick = list => list[Math.floor(random() * list.length)]

  const position = [], color = [], uv = []
  const tint = new THREE.Color(), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), n = new THREE.Vector3()
  const at = (x, d, h) => [x, baseAt(d) + h, -d]
  const triangle = (p, q, r, cp, cq, cr) => {
    a.fromArray(p); b.fromArray(q); c.fromArray(r)
    n.subVectors(b, a).cross(c.sub(a)).normalize()
    const lit = .64 + .36 * Math.max(0, n.dot(sun)) + .1 * Math.max(0, n.y)
    for (const [v, hex] of [[p, cp], [q, cq], [r, cr]]) {
      tint.set(hex).multiplyScalar(lit)
      position.push(...v)
      color.push(tint.r, tint.g, tint.b)
      uv.push((Math.abs(n.x)>.7?v[2]:v[0])/6, (Math.abs(n.y)>.7?v[2]:v[1])/6)
    }
  }
  // Corners run round the face. The first two can take a darker colour, which
  // is how walls get their shaded feet.
  const quad = (p, q, r, s, hex, low = hex) => { triangle(p, q, r, low, low, hex); triangle(p, r, s, low, hex, hex) }
  const dim = (hex, k) => '#' + tint.set(hex).multiplyScalar(k).getHexString()
  // A box that follows the hill. Heights are above the slope at each corner.
  const piece = (x0, x1, d0, d1, low, high, hex, topHex = hex, feet = .8) => {
    const f = typeof high === 'function' ? high : () => high
    const [A, B, C, D] = [[x0, d0], [x1, d0], [x1, d1], [x0, d1]].map(([x, d]) => at(x, d, low))
    const [E, F, G, H] = [[x0, d0], [x1, d0], [x1, d1], [x0, d1]].map(([x, d]) => at(x, d, f(x, d)))
    const dark = dim(hex, feet)
    quad(E, F, G, H, topHex)
    quad(A, B, F, E, hex, dark)
    quad(C, D, H, G, hex, dark)
    quad(D, A, E, H, hex, dark)
    quad(B, C, G, F, hex, dark)
  }
  // Split long pieces where the grade changes so they stay on the ground.
  const cuts = (d0, d1) => [d0, ...breaks.filter(v => v > d0 && v < d1), d1]
  const solid = (x0, x1, d0, d1, low, high, hex, topHex, feet) => {
    const list = cuts(d0,d1)
    for (let i=0; i<list.length-1; i++) {
      for(let d=list[i];d<list[i+1];d+=32) piece(x0,x1,d,Math.min(d+32,list[i+1]),low,high,hex,topHex,feet)
    }
  }
  // Paint laid flat on the slope, or on something standing on it.
  const decal = (x0, x1, d0, d1, hex, h = .02) => {
    const list = cuts(d0, d1)
    for (let i = 0; i < list.length - 1; i++) {
      quad(at(x0, list[i], h), at(x1, list[i], h), at(x1, list[i + 1], h), at(x0, list[i + 1], h), hex)
    }
  }
  // A panel on a wall that faces across the street.
  const panel = (x, d0, d1, h0, h1, hex) => {
    const p = [at(x, d0, h0), at(x, d1, h0), at(x, d1, h1), at(x, d0, h1)]
    quad(...(x < 0 ? p.reverse() : p), hex)
  }
  // A panel on a wall that faces up the hill, toward the rider.
  const front = (x0, x1, d, h0, h1, hex) => quad(at(x1, d, h0), at(x0, d, h0), at(x0, d, h1), at(x1, d, h1), hex)
  const light = pavement(scene, course)
  const school = hill.theme === 'school'
  const steel = new Block(), foliage = new Block(), shops = new Block(), signs = new Block()
  const point = (x,d,h) => [x,baseAt(d)+h,d]
  const pole = (p,q,r,bright='#ae9381',dark='#423240',endR=r,sides=5) => steel.pole(point(...p),point(...q),r,bright,dark,endR,sides)
  const banner = i => [4,i*160+4,1016,152]
  const graffiti = [2,3,2044,506], windowBay = [3,1027,1018,501]
  function facing(block, x, side, d0,d1, low,high, rect, col='#fff', top=col) {
    const [a,b] = side === 1 ? [d1,d0] : [d0,d1]
    block.mapped(point(x,a,low),point(x,b,low),point(x,b,high),point(x,a,high),rect,col,top)
  }
  function uphill(block, x0,x1,d,low,high,rect,col='#fff') {
    block.mapped(point(x0,d,low),point(x1,d,low),point(x1,d,high),point(x0,d,high),rect,col)
  }
  function storefront(x,side,d0,d1,low,high,i) {
    const uv = school ? windowBay : [3+i%2*1024,3+Math.floor(i/2)*512,1018,506]
    facing(school ? signs : shops,x,side,d0,d1,low,high,uv,side<0?'#cdafb8':'#ffd7b8',side<0?'#efc5b7':'#fff3dc')
    if (school) facing(signs,x-side*.023,side,d0+.6,d1-.6,low+.1,low+.9,banner(i%4))
  }
  // Plant a shared coast asset relative to the local elevation.
  const lift = (m, start, y) => {
    for (let i=start+1; i<m.vertices.length; i+=3) m.vertices[i] += y
  }
  const tree = (x,d,h) => {
    const start = steel.vertices.length, crown = foliage.vertices.length
    palm(steel,foliage,x,d,h,random)
    lift(steel,start,baseAt(d)+.14)
    lift(foliage,crown,baseAt(d)+.14)
    if (x<0) light.tree(x,d,h)
  }
  const shrub = (x,d,h,size) => {
    for (let i=0;i<15;i++) {
      const ang = i*2.4, u = Math.sin(ang), v = Math.cos(ang)
      const r = (.25+.7*random())*size
      const a = point(x,d,h), b = point(x+v*.14*size,d-u*.14*size,h+.17*size)
      const tip = point(x+r*u,d+r*v,h+size*(1.14-.055*i))
      const col = i%4 ? '#54624b' : '#a9a35e'
      steel.triangle(a,b,tip,'#352536',col)
      steel.triangle(a,point(x-v*.15*size,d+u*.15*size,h+.14*size),tip,'#352536','#657e5a')
    }
  }
  const hole = (d,length=0) => pits.some(p=>d+length>p.d0 && d<p.d1)
  const intervals = []
  let start = -40
  for(const p of pits) {
    intervals.push([start,p.d0])
    start = p.d1
  }
  intervals.push([start,end+70])
  for (const [d0,d1] of intervals) {
    for(const side of [-1,1]) {
      const edge = side*halfWidth
      const verge = (a,b,low,high,tone,cap) => solid(...[edge+side*a,edge+side*b].sort((a,b)=>a-b),d0,d1,low,high,tone,cap)
      verge(0,5,-4,.15,'#76554c',side<0?'#bf8876':'#e9ab80')
      verge(5,31,-4,0,'#844f56',school?'#858755':'#d98a62')
      verge(0,.21,.15,.23,'#684351','#f0ae84')

      for(let d=d0;d<d1;d+=4) {
        const to = Math.min(d1,d+3.97)
        const col = Math.abs(Math.floor(d/4))%3 ? '#d6694d':'#ffe1af'
        panel(edge-side*.016,d,to,0,.23,col)
        if (d>0) decal(Math.min(edge,edge+5*side),Math.max(edge,edge+5*side),d,d+.032,'#603843',.16)
      }
    }
  }
  // Sections of guard rail alternate with soft race barriers and spectators.
  for (const side of [-1,1]) {
    const x = side*(halfWidth+.26)
    for (let i=0, d=-12; d < end+15; i++,d+=6) {
      if(hole(d,6)) continue
      const brand = (i+2+side)%4
      if (i%9<4 || d>end-50) {
        piece(x-.1,x+.1,d,d+5.95,.16,.97,'#674450','#ffc881')
        facing(signs,x-side*.124,side,d,d+5.95,.183,.95,banner(brand))
        if (i%3===0) {
          for (let k=0;k<3;k++) {
            const s = steel.vertices.length, z=d+1.25+k*1.13
            crowd(steel,x+side*(.75+random()*.52),z,random)
            lift(steel,s,baseAt(z)+.16)
          }
        }
      } else {
        piece(x-.08,x+.08,d,d+6,.55,.81,'#837583','#ffd298')
        panel(x-side*.095,d,d+6,.684,.741,'#d9b5a6')
        for (const z of [d+.26,d+3.22]) {
          piece(x-.12,x+.12,z,z+.2,.14,.78,'#624052')
          panel(x-side*.132,z,z+.16,.66,.81,'#fad36a')
        }
      }
    }
    for(let d=side<0?11:18; d<end+42; d+=14+random()*10) {
      if(hole(d)) continue
      tree(side*(halfWidth+2.4+random()),d,7+random()*7)
      if (random()>.55) tree(side*(halfWidth+3.5),d+1.68,6+random()*4)
    }
    for(let d=0;d<end;d+=18) if(!hole(d,4)) {
      for (let i=0;i<5;i++) shrub(side*21,d+i*.76,.15,.85+random()*.58)
    }
  }

  function house(side,d,length,height,body,i) {
    const face = side*(halfWidth+5+random()*2.5), outer=face+side*13
    const x0 = Math.min(face,outer), x1 = Math.max(face,outer), to=d+length
    const inward = t => face-side*t
    solid(x0,x1,d,to,-1.8,height,body,theme.roof,.53)
    solid(x0-.34,x1+.34,d-.22,to+.22,height-.25,height+.06,side<0?'#db8c67':theme.trim,theme.trim)
    // Step the entrances into the pavement. Shadow at the wall anchors the facade.
    for (const [w,ink] of [[2.2,'#a6655a'],[1.53,'#895458'],[.71,'#5e3747']]) {
      decal(Math.min(inward(w),face),Math.max(inward(w),face),d,to,ink,.18)
    }
    for(let step=0;step<3;step++) {
      const reach=inward(1.32-.38*step)
      piece(Math.min(reach,face),Math.max(reach,face),d+length*.25-1.15,d+length*.25+1.15,
        .18+step*.126,.306+step*.126,'#714448','#d39272')
    }
    decal(x0,x1,d-1.43,d,'#874e47',.044)
    decal(x0,x1,d-.47,d,'#532b41',.048)
    // Stepped parapets, duct plant and a projecting blade sign.
    piece(x0+4,x1-4,d+2,d+5,height,height+1,'#73616b','#d4a08a')
    for (let j=0;j<2;j++) {
      const z = d+j*length*.5
      storefront(inward(.042),side,z,z+length*.5,.08,4.43,(i+j)%8)
      if(height>5) facing(signs,inward(.041),side,z,z+length*.5,4.72,height-.3,windowBay,side>0?'#ffdeb3':'#cfaebf')
      if (!j && i%2) {
        const a = Math.min(face,inward(2.12)), b = Math.max(face,inward(2.12))
        piece(a,b,z+1,z+1.18,3.51,4.38,'#3b2737')
        uphill(signs,a,b,z+.96,3.57,4.34,banner(i%4))
      }
      // Canvas shade and hem projecting over the doors.
      const tone = pick(['#95293c','#3d6a68','#a14337','#c8852e'])
      for (let k=0;k<8;k++) {
        const a=z+.25+k*(length/2-.5)/8, b=a+(length/2-.5)/8
        const color = k%2 && i%3===0 ? '#ffdca4':tone
        quad(at(face,a,3.22),at(face,b,3.22),at(inward(1.34),b,2.86),at(inward(1.34),a,2.86),color)
        panel(inward(1.34),a,b,2.64,2.86,dim(color,.79))
      }
    }
    uphill(signs,x0+.35,x1-.35,d-.03,.32,4.12,windowBay,'#cbb2bf')
    if(height>5) uphill(signs,x0+.35,x1-.35,d-.03,4.51,height-.42,windowBay,'#cbb2bf')
    uphill(signs,x0+1.6,x1-1.6,d-.08,2.49,4.07,banner(i%4))
    if(side<0) light.shadow(outer,face,d,to,height)
  }
  for(const side of [-1,1]) {
    for(let i=side>0?1:4,d=side<0?-5:4;d<end+50;i++) {
      const length = 15+random()*6
      if (!hole(d,length) && !(d>1130 && d<1320)) {
        house(side,d,length,i%3===0 ? 7.8:4.7,pick(theme.walls),i)
      }
      d+=length+4+random()*23
    }
  }
  // Parallel utility wires trace the slope. Farther palms use a handful
  // of the same fronds as the detailed trees nearest the skating line.
  for (const side of [-1,1]) {
    const x=side*23.1
    let previous
    for(let d=side>0?18:40; d<end-26; d+=47) {
      if(hole(d)) continue
      pole([x,d,0],[x,d,9.35],.157,'#b36f4b','#472b35',.083)
      pole([x-1.3,d,8.9],[x+1.3,d,8.9],.086,'#895646','#362634')
      for(const dx of [-1,1]) {
        pole([x+dx,d,8.9],[x+dx,d,9.26],.059,'#7a635c','#3e3041')
        if (previous!==undefined) {
          const wire=t=>[x+dx,previous+t*(d-previous),9.19-4.2*t*(1-t)]
          for(let k=0;k<6;k++) pole(wire(k/6),wire((k+1)/6),.029,'#55313a','#322235',.029,3)
        }
      }
      previous=d
    }
    for(let k=0; k*18<end+42; k++) {
      const d=k*18+Math.sin(k*5)*4
      if(hole(d)) continue
      const x=side*(41+4*Math.cos(k)), h=8+3*Math.sin(k*3.7)
      pole([x,d,0],[x+1,d,h],.28,'#a35d48','#503141',.12)
      for(let j=0;j<15;j++) {
        const a=j*2.4, r=Math.cos(a), v=Math.sin(a)
        const b=point(x+1,d,h)
        const mid=point(x+1+1.7*r,d+1.7*v,h+.91)
        const end=point(x+1+3*r,d+3*v,h-1.46+j*.24)
        for(const [u,w] of [[b,mid],[mid,end]]) {
          const top=([x,y,z])=>[x,y+.86,z]
          foliage.mapped(u,w,top(w),top(u),[5,518,1007,501],j%2?'#513748':'#665047')
        }
      }
    }
  }

  // Dusk street lights and enamel banners.
  for(let i=0, d=16; d<end; d+=31,i++) {
    if(hole(d)) continue
    const side = i%2 ? 1:-1, x=side*(halfWidth+.72), arm=x-side*3.48
    pole([x,d,.1],[x,d,8.1],.132,'#be896b','#352635',.065)
    pole([x,d,.14],[x,d,.8],.23,'#875f55','#34202d',.18)
    pole([x,d,7.41],[arm,d,8.26],.071)
    pole([x,d,8.08],[arm,d,8.26],.05)
    piece(arm-.55,arm+.55,d-.24,d+.24,8.09,8.32,'#362836')
    front(arm-.42,arm+.42,d-.25,8.09,8.2,'#fff6b1')
    const a=x+side*.15,b=x+side*1.03
    pole([x,d,6.5],[b+side*.08,d,6.5],.045)
    const l=Math.min(a,b),r=Math.max(a,b)
    const uv=banner(i%4)
    signs.mapped(point(l,d,6.48),point(l,d,2.16),point(r,d,2.16),point(r,d,6.48),uv)
    if(side<0) light.shadow(x-.1,x+.11,d-.1,d+.1,7.6)
  }
  for(let i=0,d=58;d<end-60;d+=136,i++) {
    if(hole(d)) continue
    for (const x of [-19,19]) pole([x,d,.1],[x,d,10],.126,'#a97750','#362333')
    const y = u => 9.75-1.52*Math.sin(Math.PI*u/38)
    for(let j=0;j<38;j++) {
      const x = j-19
      pole([x,d,y(j)],[x+1,d,y(j+1)],.034,'#463344','#352039',.034,3)
      steel.triangle(point(x,d,y(j)),point(x+.8,d,y(j+1)),point(x+.54,d+.25,y(j)-.96),flags[(i+j)%5],'#df8d5f')
    }
  }
  if (school) {
    const d=22
    for (const x of [-18.45,18.45]) {
      pole([x,d,0],[x,d,10.08],.24,'#a18474','#3c323f',.162,8)
      pole([x,d,4.75],[x*.71,d,8.57],.114)
    }
    for (const h of [8.56,9.86]) pole([-18.45,d,h],[18.45,d,h],.109,'#ffc997','#443749')
    for(let i=-18;i<18;i++) pole([i,d,i%2?8.56:9.86],[i+1,d,i%2?9.86:8.56],.054)
    uphill(signs,-7.2,7.2,d-.145,8.06,10.28,banner(0))
  }

  for (const p of pits) {
    solid(-49,49,p.d0,p.d1,-p.depth-1,-p.depth,theme.water,theme.water)
    // Retaining walls, a line of old pilings and a darker tide mark.
    const z=p.d1
    for (const x of [-49,-35,-21,-7,7,21,35]) {
      uphill(foliage,x,x+14,z-.073,-p.depth+.12,-.18,graffiti,'#947682')
    }
    front(-49,49,z-.092,-p.depth,-p.depth+.44,'#3d4951')
    piece(-49,49,z-.14,z-.026,-.36,-.024,'#8e644d','#e1a577')
    for(let x=-48;x<=48;x+=3) {
      pole([x,z-.27,-p.depth],[x,z-.27,-.04],.216,'#ad7852','#583740',.174,8)
      pole([x,z-.27,-.56],[x,z-.27,-.38],.221,'#41404a','#302136')
    }
    for (let i=0;i<124;i++) {
      const x = p.x0-4+random()*44,d=p.d0+random()*(p.d1-p.d0)
      decal(x,x+random()*4,d,d+.04+random()*.18,pick(['#9dc2bd','#ffc279','#6cb3b9']),-p.depth+.024)
    }
    for (let x=-18;x<18;x+=1.5) if (!pads.some(q=>q.kind==='bridge' && q.d0<=p.d0 && q.d1>=p.d1 && q.x1>x && q.x0<x+1)) {
      decal(x,x+.9,p.d0-.84,p.d0,'#ffb716')
      decal(x+.9,x+1.5,p.d0-.84,p.d0,'#2e2031')
    }
  }
  for(const [d,name] of [[-10,banner(0)],[end,[4,644,1016,375]]]) {
    for(const x of [-18,18]) {
      for(const dx of [-.36,.36]) pole([x+dx,d,0],[x+dx,d,10],.126)
      for(let i=0;i<10;i++) pole([x-.36,d,i],[x+.36,d,i+1],.086)
    }
    for(const h of [7,8]) pole([-18,d,h],[18,d,h],.13)
    for (let x=-18;x<18;x++) pole([x,d,7],[x+1,d,8],.08)
    for (const x of [-17.7,6.5]) uphill(signs,x,x+11.2,d-.2,6.71,8.43,banner(x<0?1:2))
    uphill(signs,-6.5,6.5,d-.28,5.63,9.52,name)
  }
  for(let i=0;i<36;i++) for(let j=0;j<2;j++) {
    decal(i-18,i-17,end+j-1,end+j,(i+j)%2?'#2a2031':'#fff3ca')
  }

  // A tire, recessed rim and hub in profile. The outer hub receives sunset light.
  function wheels(x0,x1,d,r) {
    for (const side of [-1,1]) {
      const x=side<0 ? x0:x1
      const disk=(a,b,rad,light,dark,end=rad)=>pole([x+a*side,d,r],[x+b*side,d,r],rad,light,dark,end,12)
      disk(-.2,.03,r,'#342736','#1e1825')
      disk(.03,.05,r,'#312737','#1f1925',r*.71)
      disk(.05,.056,r*.71,'#cb9986','#7c6671',r*.54)
      disk(.056,.06,r*.54,'#564453','#292637',r*.25)
      disk(.06,.068,r*.25,'#d7b999','#a99386',0)
    }
  }
  for (const p of pads) {
    const { x0, x1, d0, d1, top } = p
    const slope = p.rise && ((x, d) => p.across
      ? p.rise[0] + (p.rise[1] - p.rise[0]) * (x - x0) / (x1 - x0)
      : p.rise[0] + (p.rise[1] - p.rise[0]) * (d - d0) / (d1 - d0))
    const peak = p.rise ? Math.max(...p.rise) : top
    if (!['bank','bridge'].includes(p.kind)) {
      const height = school && p.kind==='wall' ? 3.3 : peak
      light.shadow(x0,x1,d0,d1,height,p.kind==='ramp')
    }
    switch (p.kind) {
      case 'ramp': case 'lander': {
        const low = Math.min(...p.rise)
        solid(x0,x1,d0,d1,low,slope,'#9c583b','#c88b52')
        const deck = (x,d) => point(x,d,slope(x,d)+.024)
        for(const x of [x0,x1]) pole([x,d0,slope(x,d0)],[x,d1,slope(x,d1)],.066,'#ffcf74','#2a2130')
        const list = cuts(d0,d1)
        for(let i=0;i<list.length-1;i++) {
          const a=list[i], b=list[i+1], scale=1016/(d1-d0)
          signs.mapped(deck(x0,a),deck(x1,a),deck(x1,b),deck(x0,b),
            [1028,4+(d1-b)*scale,1016,(b-a)*scale],'#ffd7b4','#fff7ea')
        }
        if (p.kind === 'ramp' && low < .1) for (let k = 1; k <= 3; k++) {
          const tip = d0 - k * 2.2, mid = (x0 + x1) / 2, half = Math.min(1.3, (x1 - x0) / 3)
          quad(at(mid - half, tip - .7, .02), at(mid - half + .5, tip - .7, .02), at(mid, tip + .1, .02), at(mid, tip + .7, .02), '#f3e3c8')
          quad(at(mid, tip + .7, .02), at(mid, tip + .1, .02), at(mid + half - .5, tip - .7, .02), at(mid + half, tip - .7, .02), '#f3e3c8')
        }
        break
      }
      case 'bank':
        solid(x0, x1, d0, d1, 0, slope, '#bfa797', '#d6bfb0')
        for (let d=d0; d<d1; d+=12) {
          const end=Math.min(d+11.9,d1)
          const hi=p.rise[0]>p.rise[1] ? x0 : x1
          const deck = (x,d) => point(x,d,slope(x,d)+.026)
          pole([hi,d,peak],[hi,end,peak],.095,'#ffd587','#372943')
          if (end-d>2) foliage.mapped(deck(x0,d),deck(x0,end),deck(x1,end),deck(x1,d),graffiti)
        }
        break
      case 'roof':
        solid(x0, x1, d0, d1, 0, top, pick(theme.walls), dim(theme.roof, 1.2), .75)
        decal(x0 + .5, x1 - .5, d0 + .5, d1 - .5, theme.roof, top + .02)
        for (let w = d0 + 2; w < d1 - 2; w += 3.6) panel(x1 + .03, w, w + 1.6, top - 1.9, top - .6, '#ffe7a6')
        for (let w = x0 + 1.2; w < x1 - 1.6; w += 2.6) front(w, w + 1.4, d0 - .03, top - 1.9, top - .6, '#ffe7a6')
        front(x0, x1, d0 - .04, top - .28, top + .02, theme.trim)
        break
      case 'bridge':
        solid(x0, x1, d0, d1, -.4, top+.012, '#8a5a44', '#c9a27a')
        for (let d = d0; d < d1; d += .7) decal(x0, x1, d, d + .054, '#8a5a44', top + .035)
        break
      case 'ledge':
        solid(x0, x1, d0, d1, 0, top, '#bfa797', '#e2d2c6', .7)
        break
      case 'planter': {
        solid(x0,x1,d0,d1,0,top,'#987674','#e2d2c6',.37)
        if (x1-x0 > 3.5) uphill(signs,x0+.32,x1-.32,d0-.035,.26,top-.22,banner(Math.floor(d0/4)%4))
        solid(x0-.03,x1+.03,d0-.032,d1+.032,top-.14,top+.004,'#ffd7b1','#e7c6a6')
        decal(x0 + .3, x1 - .3, d0 + .3, d1 - .3, '#6b4a3c', top + .02)
        for(let d=d0+.8;d<d1-.6;d+=.76) for(let x=x0+.84;x<x1-.51;x+=.81) {
          shrub(x+random()*.24,d+random()*.21,top,.45+random()*.65)
        }
        break
      }
      case 'crate':
        uphill(signs,x0+.18,x1-.18,d0-.074,.14,top-.14,[1028,1540,1016,504])
        solid(x0, x1, d0, d1, 0, top, '#a87845', '#d2a56f', .75)
        front(x0, x1, d0 - .03, top - .14, top, '#7a5230')
        front(x0, x1, d0 - .03, 0, .14, '#7a5230')
        for (const x of [x0, (x0 + x1) / 2 - .07, x1 - .14]) front(x, x + .14, d0 - .03, 0, top, '#7a5230')
        break
      case 'car': {
        const tone = paint[Math.floor(d0 / 3) % 6]
        const mid=(x0+x1)/2
        piece(x0,x1,d0,d1,.21,.78,tone,dim(tone,1.45),.51)
        piece(x0+.21,x1-.21,d0+1.21,d1-1.6,top-.038,top,tone,dim(tone,1.41))
        quad(at(x0+.08,d0+.72,.78),at(x1-.08,d0+.72,.78),at(x1-.21,d0+1.21,top),at(x0+.21,d0+1.21,top),'#ffb181','#251e32')
        quad(at(x0+.21,d1-1.6,top),at(x1-.21,d1-1.6,top),at(x1-.08,d1-.82,.78),at(x0+.08,d1-.82,.78),'#453d55','#ffa571')
        for(const side of [-1,1]) {
          const x=mid+side, q=mid+.79*side, a=x-side*.08
          quad(at(a,d0+.72,.78),at(a,d1-.82,.78),at(q,d1-1.6,top),at(q,d0+1.21,top),'#986674','#201f31')
          for(const [from,to] of [[d0+.72,d0+1.21],[d0+2,d0+2],[d1-.82,d1-1.6]]) {
            pole([a,from,.78],[q,to,top],.047,tone,'#302635')
          }
          panel(x+side*.016,d0,d1,.41,.46,'#302434')
          panel(x+side*.021,d0+.23,d1-.21,.71,.74,'#ffc391')
          const l=side<0?x0+.07:x1-.52
          front(l,l+.45,d0-.028,.48,.71,'#392331')
          front(l+.038,l+.43,d0-.043,.51,.67,'#ff3c22')
          front(l+.048,l+.22,d0-.047,.6,.65,'#ffb862')
        }
        piece(x0-.024,x1+.024,d0-.055,d0+.05,.21,.4,'#332431','#b59c8c')
        front(mid-.27,mid+.27,d0-.027,.44,.65,'#282132')
        front(mid-.21,mid+.21,d0-.036,.47,.61,'#ffde99')
        front(mid-.13,mid+.13,d0-.04,.51,.57,'#282132')
        for (const d of [d0+.76,d1-.73]) wheels(x0,x1,d,.315)
        break
      }
      case 'table':
        // A lunch table: a top on a pedestal with a bench either side.
        piece(x0 + .2, x1 - .2, d0, d1, top - .08, top, '#e9dcc8')
        piece(x0 + .8, x1 - .8, d0 + .9, d1 - .9, 0, top - .08, '#6b6475')
        for (const x of [x0, x1 - .35]) piece(x, x + .35, d0 + .1, d1 - .1, .4, .48,'#c2553f')
        for(const d of [d0+.4,d1-.4]) {
          pole([x0+.15,d,.42],[x1-.15,d,.42],.06)
          for(const x of [x0+.43,x1-.43]) pole([x,d,0],[x,d,.8],.062)
        }
        break
      case 'bus':
        uphill(signs,x0+.067,x1-.067,d0-.065,.56,top-.08,[4,1540,1016,504])
        piece(x0, x1, d0, d1, .5, top, '#f2b632', '#f7c95a', .82)
        for (const x of [x0 - .03, x1 + .03]) {
          for (let w = d0 + .8; w < d1 - 1.4; w += 1.5) panel(x, w, w + 1.1, 1.5, 2.3, '#57506f')
          panel(x, d0, d1, 1.05, 1.2, '#231c2c')
        }
        front(x0 + .25, x1 - .25, d0 - .03, 1.4, 2.3, '#8fb4c9')
        for (const x of [x0 + .2, x1 - .65]) front(x, x + .45, d0 - .03, .65, .9, '#ff5c3a')
        for (const d of [d0+1.54,d1-1.78]) wheels(x0,x1,d,.46)
        front(x0+.2,x1-.2,d0-.084,.28,.56,'#372a34')
        for (const x of [x0-.043,x1+.043]) {
          panel(x,d0,d1,1.34,1.4,'#312236')
          panel(x,d0,d1,2.47,2.53,'#312236')
          for (let w=d0+.8; w<d1-1.4; w+=1.5) panel(x,w,w+1.1,2.04,2.24,'#be8068')
        }
        break
      case 'truck':
        uphill(signs,x0+.067,x1-.067,d0-.065,.56,top-.08,[4,1540,1016,504])
        piece(x0, x1, d0, d1, .5, top, '#eee6da', '#f8f2e8', .82)
        for (const x of [x0 - .03, x1 + .03]) panel(x, d0 + .4, d1 - .4, 1.3, 1.9, theme.finish)
        front(x0 + .15, x1 - .15, d0 - .03, .6, top - .15, '#d8cfc2')
        front((x0 + x1) / 2 - .04, (x0 + x1) / 2 + .04, d0 - .04, .6, top - .15, '#8a8296')
        piece(x0 + .2, x1 - .2, d1, d1 + 2, .5, 2, '#d9534a')
        for (const d of [d0+1.16,d0+2.22,d1-.72]) wheels(x0,x1,d,.48)
        front(x0+.12,x1-.12,d0-.078,.24,.53,'#372a34')
        for (const side of [-1,1]) facing(signs,side<0?x1+.05:x0-.05,side,d0+.09,d1-.1,.97,2.42,banner(3))
        break
      case 'wall':
        if(school) {
          solid(x0,x1,d0,d1,0,2.23,'#24515b')
          solid(x0-.8,x1+.8,d0,d1,3,3.3,'#e8d6bb','#ab4d34')
          for(let d=d0;d<d1;d+=4) {
            const b=Math.min(d+4,d1)
            pole([(x0+x1)/2,d,2.21],[(x0+x1)/2,d,3.09],.095)
            for(const side of [-1,1]) {
              const x=side<0?x1+.036:x0-.036
              facing(signs,x,side,d,b,0,2.2,[1028,1028,1016,504],'#aa877d','#e3bcac')
            }
          }
          uphill(signs,x0,x1,d0-.035,0,2.2,[1028,1028,506,504])
          uphill(signs,x0-.8,x1+.8,d0-.04,2.58,3.32,banner(0))
        } else {
          for(let d=d0;d<d1;d+=12) {
            const to=Math.min(d1,d+11.92), i=(Math.floor(d/12)+(x0<0?3:0))%8
            const h=i%3===2?6.53:4.32
            solid(x0,x1,d,to,0,h,theme.walls[i%6],theme.divider,.58)
            for(const side of [-1,1]) {
              const x=side<0?x1+.035:x0-.035
              if(i%3===1) facing(foliage,x,side,d,to,.1,4.18,graffiti)
              else storefront(x,side,d,to,.05,4.15,i)
              if(h>5) facing(signs,x,side,d,to,4.3,h-.23,windowBay)
            }
            solid(x0-.12,x1+.12,d,to,h-.17,h+.06,theme.trim)
            if(h>5) uphill(signs,x0+.03,x1-.03,d-.04,4.36,6.31,[5,1027,332,488],'#c8a1ac')
          }
          uphill(signs,x0,x1,d0-.04,.13,1.52,[1028,1540,1016,504])
          uphill(signs,x0,x1,d0-.04,1.59,4.02,windowBay)
        }
        break
    }
  }
  for(const f of rails) {
    const coping = pads.some(p=>p.kind==='ledge' && Math.abs((p.x0+p.x1)/2-f.x0)<.1 && f.d1>p.d0 && f.d0<p.d1)
    const d0 = coping ? f.d0+2 : f.d0
    const line = (t,h=0) => [f.x0+(f.x1-f.x0)*t, d0+(f.d1-d0)*t, f.h0+(f.h1-f.h0)*t+h]
    pole(line(0),line(1),.092,theme.rail,'#413344',.092,8)
    pole(line(0,.081),line(1,.081),.027,'#fff4d0','#ffd784')
    if(coping) continue
    light.rail(f)
    const posts = Math.max(2,Math.round(f.length/3.4))
    for (let i=0; i<=posts; i++) {
      const [x,d,h] = line(i/posts)
      const foot = pads.find(p=>p.top && x>=p.x0 && x<=p.x1 && d>=p.d0 && d<=p.d1)?.top || 0
      if (hole(d)) continue
      pole([x,d,foot],[x,d,h],.062,'#edab6b','#413344')
      piece(x-.135,x+.135,d-.115,d+.115,foot,foot+.061,'#413344','#c7a477')
      if(foot===0) light.shadow(x-.059,x+.059,d-.059,d+.059,h)
      if(i===0 || i===posts) {
        const s = i===0?1:-1
        pole([x,d-.09*s,h],[x,d+.16*s,h],.111,'#332736','#1d1824')
        pole([x,d-.1*s,h],[x,d-.09*s,h],.001,'#ff873f','#fc6141',.108,9)
      }
    }
  }
  const ranges = []
  const addBatch = (batch) => {
    // Sort once into 32-metre bands. The draw range then tracks the skater
    // without allocating new geometry or adding per-block draw calls.
    const g=batch.geometry, p=g.attributes.position
    const index=g.index?.array ?? Uint32Array.from({length:p.count},(_,i)=>i)
    if(!g.index) g.setIndex(new THREE.BufferAttribute(index,1))
    const bands = new Map()
    for(let i=0;i<index.length;i+=3) {
      const a=index[i],b=index[i+1],c=index[i+2]
      const min=-Math.max(p.getZ(a),p.getZ(b),p.getZ(c))
      const max=-Math.min(p.getZ(a),p.getZ(b),p.getZ(c))
      const key=Math.floor(min/32)
      if(!bands.has(key)) bands.set(key,{min,max,ids:[]})
      const band=bands.get(key)
      band.ids.push(a,b,c)
      band.max=Math.max(band.max,max)
      band.min=Math.min(min,band.min)
    }
    const sections=[...bands.values()].sort((a,b)=>a.min-b.min)
    let offset=0
    for(const section of sections) {
      section.offset=offset
      index.set(section.ids,offset)
      offset+=section.ids.length
      delete section.ids
    }
    ranges.push(d=>{
      let i=0,j=sections.length
      while(i<sections.length && sections[i].max<d-24) i++
      while(j>i && sections[j-1].min>d+209) j--
      const start = sections[i]?.offset ?? offset
      g.setDrawRange(start,(sections[j]?.offset ?? offset)-start)
    })
    scene.add(batch)
  }
  const mesh = (block,map,alphaTest=0) => {
    const material = new THREE.MeshBasicMaterial({map, vertexColors:true, side:THREE.DoubleSide,alphaTest})
    addBatch(block.build(material))
  }
  const grit = paintTexture(512,512,c=>{
    c.fillStyle='#ddd8d7'
    c.fillRect(0,0,512,512)
    weather(c.canvas,1.9)
  })
  grit.wrapS = grit.wrapT = THREE.RepeatWrapping
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3))
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(color, 3))
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  addBatch(new THREE.Mesh(geometry,new THREE.MeshBasicMaterial({map:grit,vertexColors:true,side:THREE.DoubleSide})))
  mesh(steel,null)
  mesh(foliage,paintTexture(2048,2048,coastAtlas),.31)
  if(!school) mesh(shops,paintTexture(1536,1536,(c)=>{ c.scale(.75,.75); shopAtlas(c) }))
  mesh(signs,paintTexture(1536,1536,(c,w)=>hillSigns(c,w,school)))
  const horizon = hillHorizon(scene,course,panorama)
  return (time,d) => {
    horizon(time,d)
    for (const update of ranges) update(d)
  }
}
