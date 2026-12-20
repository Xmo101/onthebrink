import * as THREE from 'three'
import { Block, seed, paint } from './boardwalk.js'
import { weather } from './props.js'
import { parkRails, parkRamps, ground, halfWidth, halfLength, radius } from './park-layout.js'

const { PI, sin, cos } = Math
const east = halfWidth - radius, north = halfLength - radius
const ink = '#252328'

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

function local(f, x, y, d) {
  return [f.x + x*f.cos + d*f.sin, y, f.d - x*f.sin + d*f.cos]
}

// One sky reflection model for static park geometry. Use the existing
// light map for surface roughness, keeping the floor at two texture reads.
function finish(options, surface) {
  const material = new THREE.MeshBasicMaterial(options)
  material.defines = { [surface]: 1 }
  material.onBeforeCompile = shader => {
    const varying = 'varying vec3 parkPosition;\n'
    const polished = surface === 'STEEL'
    const normal = polished ? 'varying vec3 steelNormal;\n' : ''
    shader.vertexShader = normal + varying + shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nparkPosition = position;' + (polished ? 'steelNormal = normal;' : ''))
    shader.fragmentShader = normal + varying + shader.fragmentShader.replace('#include <opaque_fragment>', /* glsl */`
      vec3 eye = normalize(cameraPosition - parkPosition);
      #ifdef STEEL
        vec3 n = normalize(steelNormal);
      #elif defined(CONCRETE)
        vec3 n = vec3(0., 1., 0.);
        float polish = clamp((lightMapTexel.r - .35) * 3.7, .03, 1.5);
      #else
        vec3 n = normalize(cross(dFdx(parkPosition), dFdy(parkPosition)));
        float polish = .65;
      #endif
      vec3 ray = reflect(-eye, n);
      float sunset = max(dot(ray, vec3(-.697, .169, -.697)), 0.);
      float edge = 1. - min(abs(dot(eye, n)), 1.);
      #ifdef STEEL
        float sky = smoothstep(-.09, .28, ray.y);
        vec3 surroundings = mix(vec3(.07,.04,.055), vec3(.31,.35,.43), sky);
        // Broaden the reflected horizon as it shrinks below one pixel.
        float width = .18 + .65 * min(fwidth(ray.y), 1.);
        float band = (1. - smoothstep(0., width, abs(ray.y-.095))) * .18 / width;
        outgoingLight *= .32;
        outgoingLight += surroundings * (.37 + .46 * edge);
        outgoingLight += vec3(1.,.54,.23) * (.52 * band + 1.14 * pow(sunset, 11.));
        // Long, brushed streaks that fade to the average tone in the distance.
        float y = parkPosition.y * 154.;
        float wear = 1. - smoothstep(.1,1.,fwidth(y));
        float nick = sin(y*5. + sin(y*11. + dot(parkPosition.xz, vec2(3.3,2.71))));
        outgoingLight *= 1. + wear * nick * .19;
      #else
        // Broad, warm lobe and a tighter reflection broken up by pitting.
        float bounce = pow(sunset, 14.)*.13 + pow(sunset, 69.)*.39;
        outgoingLight += vec3(.039,.054,.099) * edge * edge * polish;
        outgoingLight += vec3(1.,.56,.24) * bounce * polish * polish;
      #endif
      #include <opaque_fragment>
    `)
  }
  return material
}

// Share expansion joints, wheel marks and hairline cracks across the flat.
// This tile repeats independently of the painted lines and baked shadows.
function slab(c) {
  const rand = seed(29)
  c.fillStyle = '#c9c9c9'
  c.fillRect(0, 0, 768, 768)
  for (let y=0; y<768; y+=256) {
    for (let x=0; x<768; x+=256) {
      c.fillStyle = rand() < .5 ? '#14121f07' : '#ffffff11'
      c.fillRect(x, y, 256, 256)
      for (const [offset, color] of [[1, '#f8f2e6'], [0, '#6c605a']]) {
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
    c.fillStyle = i%2 ? '#31232853' : '#ffffff86'
    c.fillRect(rand()*768, rand()*768, 1+rand()**4*4, 1+rand()**4*3)
  }
  for (let i=0; i<54; i++) {
    // Trowel swirls and the traces of slides over them.
    const u = rand()*768, v = rand()*768, a = rand()*6
    for (let j=0; j<11; j++) {
      c.beginPath()
      c.arc(u,v,28+rand()*23,a+rand(),a+1+rand()*2)
      c.lineWidth = .7+rand()
      c.strokeStyle = j%2 ? '#63574e12' : '#fff8ed36'
      c.stroke()
    }
  }
  for (let i=0; i<98; i++) {
    const a = rand()*6
    c.beginPath()
    c.arc(rand()*768, rand()*768, 80+rand()*200, a, a+rand()*.65)
    c.lineWidth = rand()*3
    c.strokeStyle = '#4037452e'
    c.stroke()
  }
  weather(c.canvas, .82)
}

function palmShade(c) {
  const rand = seed(90)
  const cast = (x,d,h)=>{
    c.save()
    c.translate(x,-d)
    const shade = '#1e24326e'
    const u = 1.18*h, v = .95*h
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
  light.addColorStop(0, '#d2b98f')
  light.addColorStop(.39, '#bba589')
  light.addColorStop(.77, '#9b9288')
  light.addColorStop(1, '#73747e')
  c.fillStyle = light
  c.fillRect(-east,-north,2*east,2*north)

  for (const sign of [1,-1]) {
    c.save()
    c.scale(sign,sign)
    const shade = c.createLinearGradient(-east,0,-east+6,0)
    shade.addColorStop(0, '#33234566')
    shade.addColorStop(.4, '#3323452b')
    shade.addColorStop(1, '#33234500')
    c.fillStyle = shade
    c.fillRect(-east,-north,6,2*north)
    const end = c.createLinearGradient(0,-north,0,-north+5)
    end.addColorStop(0, '#25212c58')
    end.addColorStop(.25, '#25212c27')
    end.addColorStop(1, '#25212c00')
    c.fillStyle = end
    c.fillRect(-east,-north,2*east,5)
    c.restore()
  }

  const rand = seed(574)
  // Old slide marks run in pairs through the turns. Keep their radii large
  // compared with the fine, repeated grain in the floor's second texture.
  for (let i=0; i<134; i++) {
    const x=rand()*east*2-east, y=rand()*north*2-north
    const angle=rand()*2*PI, r=2+rand()*6
    for (const offset of [0,.17]) {
      c.beginPath()
      c.arc(x,y,r+offset,angle,angle+.17+rand()*.51)
      c.strokeStyle = i%5 ? '#261e201e' : '#fcecd440'
      c.lineWidth = .027+rand()*.047
      c.stroke()
    }
  }
  // Flush drainage covers at the foot of the transitions.
  for (const sign of [-1,1]) {
    for (let d=-36;d<=36;d+=18) {
      const x = (east-1.25)*sign
      disc(c,'#241e257a',x,d,.385)
      disc(c,'#a29080',x,d,.33)
      disc(c,'#535252',x,d,.276)
      for (let j=-2;j<=2;j++) {
        const span = Math.sqrt(.0625-j*j*.0081)
        c.fillStyle = '#aba193'
        c.fillRect(x+.09*j,-span+d,.036,span*2)
      }
    }
  }
  for (const f of parkRamps) {
    const l = f.length/2, b = f.base
    c.save()
    c.translate(f.x,-f.d)
    c.rotate(f.angle)
    for (const sign of [1,-1]) {
      c.save()
      c.scale(sign,sign)
      const toe = c.createLinearGradient(0,l,0,l+1.45)
      toe.addColorStop(0, '#241e2182')
      toe.addColorStop(.12, '#33261d2b')
      toe.addColorStop(1, '#37281a00')
      c.fillStyle = toe
      c.fillRect(-b,l,2*b,1.45)
      // Scuff patterns follow the approach and landing, fading outward.
      for (let i=0; i<172; i++) {
        const x = (rand() - .5) * b*1.68
        const y = l + rand()**2*3.8
        const length = rand()**2*1.75
        poly(c,i%4 ? '#2b233721' : '#fff2dd52',x,y,x+.015+rand()*.043,y,
          x+(x*.11+rand()-.5)*length,y+length)
      }
      c.restore()
    }
    for (let j=1; j<=6; j++) {
      c.fillStyle = '#17171e24'
      const r = .034 + j*j*.014
      c.fillRect(-b-r,-l-r,2*b+2*r,2*l+2*r)
    }
    const sx = f.height*(1.18*f.cos+.95*f.sin), sy = f.height*(.95*f.cos-1.18*f.sin)
    const edge = Math.sign(sx)*b
    poly(c,'#22183588',edge,-l,Math.sign(sx)*f.ridge+sx,sy,edge,l)
    c.restore()
  }
  for (const f of parkRails) {
    const l = f.length/2
    c.save()
    c.translate(f.x,-f.d)
    c.rotate(f.angle)
    c.fillStyle = '#21192f24'
    c.fillRect(-.16,-l,.32,2*l)
    c.fillStyle = '#222232b3'
    const x = f.height*(1.18*f.cos+.95*f.sin), y = f.height*(.95*f.cos-1.18*f.sin)
    c.fillRect(x-.06,-l+y,.12,2*l)
    c.strokeStyle = c.fillStyle
    c.lineWidth = .1
    const posts = supports(f)
    for (const d of posts) {
      const ao = c.createRadialGradient(0,d,.08,0,d,.65)
      ao.addColorStop(0,'#231a38bb')
      ao.addColorStop(.42,'#231a3848')
      ao.addColorStop(1,'#231a3800')
      disc(c,ao,0,d,.65)
    }
    c.beginPath()
    for (const d of posts) {
      c.moveTo(0,d)
      c.lineTo(x,d+y)
    }
    c.stroke()
    c.restore()
  }
  palmShade(c)
  c.resetTransform()
  weather(c.canvas,.47)
}

function supports(f) {
  const n = Math.ceil(f.length/3.5)
  return Array.from({length:n+1}, (_,i)=>(i/n-.5)*(f.length-.52))
}

// Plywood, old poured concrete, kick panels and tiled transitions.
// The texture coordinates follow the timber grain even on tapered faces.
function artwork(c) {
  const rand = seed(654)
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
    for (let i=0; i<2000; i++) {
      const x = rand()*w, y = rand()*h
      const n = rand()**5*92
      poly(c, i%3 ? '#221e2126' : '#fff0d137',x,y,x+rand()*3,y,x+n*(rand()-.5),y+n)
    }
    for (let i=0; i<92; i++) {
      const x = rand()*w, y = rand()*h
      c.beginPath()
      c.moveTo(x,y)
      c.quadraticCurveTo(x+rand()*35-18,y+80,x+rand()*76-38,y+40+rand()*164)
      c.strokeStyle = '#2c201c27'
      c.lineWidth = .4+rand()*2.4
      c.stroke()
    }
  }
  function screw(x,y,r=1.4) {
    disc(c,'#fff3caad',x,y+1,r)
    disc(c,'#382b27',x,y,r)
    disc(c,'#887668',x,y,r*.58)
  }
  const decks = ['#c38c54','#97634b','#b49570','#aca295']
  decks.forEach((base,i)=>{
    panel(512*i,0,512,512,()=>{
      rect(base,0,0,512,512)
      if (i===3) {
        // Original cast concrete banks, older than the portable ply ramps.
        for (let j=0;j<4500;j++) {
          rect(j%2?'#28262732':'#f6e7d646',rand()*512,rand()*512,1+rand()**3*2,rand()*2)
        }
        for (const x of [128,384]) {
          rect('#5a5148',x,0,1.4,512)
          rect('#e8dbc9',x+1.4,0,1.3,512)
        }
        rect('#554c43',0,505,512,3)
        rect('#2d292493',0,0,512,5)
        scuffs(512,512)
        return
      }
      // Long strands curl around occasional knots in the veneer.
      for (let j=0; j<520; j++) {
        const x = j-4
        const a = 2.4*Math.sin(x*.046)
        c.beginPath()
        c.moveTo(x,0)
        for (let y=0; y<=530; y+=11) {
          c.lineTo(x+a*Math.sin(y*.04+x*.008)+1.4*Math.sin(y*.063+x*.015),y)
        }
        c.lineWidth = .3+rand()*1.5
        c.strokeStyle = j%2 ? '#f2d8b124' : '#53301e22'
        c.stroke()
      }
      for (let j=0; j<25; j++) {
        const x=rand()*512, y=rand()*512
        for (let k=1;k<5;k++) {
          c.beginPath()
          c.ellipse(x,y,k+.6,3.1*k,.05,0,PI*2)
          c.lineWidth = k===1 ? 1.7 : .6
          c.strokeStyle = k===1 ? '#4d2d245d' : '#5133212e'
          c.stroke()
        }
      }
      for (let x=-24; x<512; x+=94) {
        for (let y=0; y<512; y+=244) {
          rect(rand()>.5 ? '#49342c1f' : '#fbd19c23',x,y,94,244)
          rect('#5c4031',x,y,.97,244)
          rect('#583e2f',x,y,94,1.16)
          rect('#ffddac',x+1,y,.88,244)
          for (let k=0; k<7; k++) {
            for (const u of [x+4,x+90]) screw(u,y+k*38+6,1.03)
          }
        }
      }
      if (i===0) {
        // A faded local sponsor's sticker, tucked clear of the riding line.
        c.save()
        c.translate(101,427)
        c.scale(1.17,1.17)
        c.rotate(-.095)
        c.globalAlpha = .8
        rect('#e1d5b6',-45,-17,90,34)
        rect('#304646',-43,-15,86,30)
        c.font = '900 15px "Barlow Condensed",sans-serif'
        c.textAlign = 'center'
        c.fillStyle = '#e8d4a7'
        c.fillText('PUP ’N’ SUDS',0,2,74)
        c.font = '700 7px "Barlow Condensed",sans-serif'
        c.fillText('VENICE  /  CA',0,10)
        c.restore()
      }
      // Remnants of paint on the last few inches of old plywood.
      if (i!==2) {
        rect(i===0?'#315958bd':'#772f23b3',0,0,512,39)
        rect('#e3c19acd',0,35,512,3)
        for (let j=0;j<390;j++) rect(base,rand()*512,rand()*37,rand()*3,rand()**4*21)
      }
      scuffs(512,512)
      // Skated-through centres and darkened wax deposits at the lip.
      const lip = c.createLinearGradient(0,0,0,490)
      lip.addColorStop(0,'#1d1b1acf')
      lip.addColorStop(.087,'#28140b32')
      lip.addColorStop(.46,'#ffe3b718')
      lip.addColorStop(.97,'#4c38261e')
      lip.addColorStop(1,'#201d1a78')
      rect(lip,0,0,512,490)
      for (let n=0;n<260;n++) {
        const x=rand()*512
        rect(n%2?'#31252025':'#ffebcc44',x,0,rand()*2.6,14+rand()**4*97)
      }
      const steel = c.createLinearGradient(0,490,0,512)
      steel.addColorStop(0,'#4a4646')
      steel.addColorStop(.09,'#d5ccc0')
      steel.addColorStop(.62,'#908b82')
      steel.addColorStop(.84,'#b7aea2')
      steel.addColorStop(1,'#3e3938')
      rect(steel,0,490,512,22)
      for (let x=10;x<512;x+=26) screw(x,500,1.72)
    })
    panel((i%2)*1024,512+Math.floor(i/2)*160,1024,160,()=>{
      if (i===3) {
        rect('#867f74',0,0,1024,160)
        rect('#625b51',0,145,1024,16)
        // Separate paintings on the banks across the plaza. Their paint
        // bleeds past the stencils, with a few chips exposing older layers.
        const flecks = seed(1701)
        for (let side=0;side<2;side++) {
          c.save()
          c.translate(side*512,0)
          c.scale(.5,1)
          const colour = side===0 ? '#345653' : '#8f4e37'
          c.globalAlpha = .83
          for(let j=0;j<95;j++) {
            const x=280+flecks()*470, y=87+flecks()*40
            disc(c,colour,x,y,6+flecks()*19)
            rect(colour,x,y,3,flecks()**3*51)
            disc(c,colour,x-63+flecks()*112,42+flecks()*102,flecks()*4)
          }
          poly(c,colour,158,119,453,48,828,99,506,130)
          poly(c,'#dab680',286,128,705,105,766,114,425,127)
          label(c,side===0?'SKATE FOR FUN':'’98',517,88,side===0?384:148,side===0?39:59,'#e4d4b6',true)
          for(let j=0;j<360;j++) rect('#928571',240+flecks()*544,34+flecks()*108,flecks()*6,flecks()*2)
          c.restore()
        }
        for(let x=0;x<1024;x+=128) rect('#554c4399',x,0,1.1,160)
        scuffs(1024,160)
        return
      }
      // Sheet-steel skirts backed by bolted angle iron.
      rect(['#36474a','#633c34','#584f48','#373b3e'][i],0,0,1024,160)
      for(let x=0;x<1024;x+=128) {
        rect('#181b1e98',x-3,0,7,160)
        rect('#ddc6a38c',x+4,0,2,160)
        for (let y=16;y<144;y+=28) screw(x,y,2.3)
      }
      if (i===0) {
        c.save()
        c.globalAlpha = .53
        label(c,'Westside',529,97,201,43,'#dec8a6',true)
        c.restore()
      }
      if (i===1) {
        c.save()
        c.globalAlpha = .47
        c.font = 'italic 900 68px "Barlow Condensed",sans-serif'
        c.fillStyle = '#d4bd95'
        c.textAlign = 'center'
        c.fillText('X-BLADZ',512,116,276)
        c.restore()
      }
      rect('#241f1e',0,143,1024,17)
      rect('#99806b',0,141,1024,2)
      scuffs(1024,160)
    })
  })
  for (let i=0; i<8; i++) {
    panel((i%2)*1024,832+Math.floor(i/2)*304,1024,304,()=>{
      const gradient = c.createLinearGradient(0,0,0,304)
      gradient.addColorStop(0,'#343439')
      gradient.addColorStop(.11,'#85796e')
      gradient.addColorStop(.59,'#c2af95')
      gradient.addColorStop(1,'#ae9d8d')
      rect(gradient,0,0,1024,304)
      for(let x=0;x<1024;x+=256) {
        rect('#473c318a',x,0,1.6,304)
        rect('#ffebce96',x+1.6,0,1.3,304)
      }
      if (i<2) {
        // Two isolated hand-painted marks along opposite runs of coping.
        c.globalAlpha = .62
        label(c,i===0?'Nunya':'SOUL',508,131,i===0?341:302,70,i===0?'#e7d4b7':'#d1b586',true)
        c.globalAlpha = 1
      }
      for (let n=0;n<68;n++) {
        const x = rand()*1024
        c.beginPath()
        c.moveTo(x,14)
        c.bezierCurveTo(x+13,84,x-83,147,x-156*rand(),304)
        c.strokeStyle = n%3 ? '#33292927' : '#fce8bc4f'
        c.lineWidth = .75+rand()*2.5
        c.stroke()
      }
      scuffs(1024,304)
      // Sun-faded pool tile and salt stains under the coping.
      rect('#d8bfa7',0,3,1024,22)
      for (let x=0; x<1024; x+=16) {
        rect(rand()<.7?'#40595b':'#526664',x,7,15,14)
        rect('#44342530',x+rand()*11,22,rand()*4,rand()**3*74)
      }
      rect('#292d32',0,1,1024,6)
      for (let n=0; n<140; n++) {
        const x = rand()*1024
        rect(n%2 ? '#281e2044' : '#ffe8bf5e',x,0,rand()*4,15+rand()**4*38)
      }
    })
  }
  weather(c.canvas,.85)
}

function spine(map, metal, f, i) {
  const index = [0,2,3,3,2,0,1,1][i%8]
  const w=f.ridge, l=f.length/2, h=f.height
  for (const s of [1,-1]) {
    const b=local(f,s*f.base,0,-s*l), q=local(f,s*w,h,0)
    const a=local(f,-s*f.base,0,-s*l), p=local(f,-s*w,h,0)
    const lit = s*(f.sin-f.cos)>0
    // Use only the centre of the ply at the narrower ridge, maintaining
    // parallel seams and constant screw spacing over the full deck.
    const mid=(index*512+256)/2048, span=254/2048, top=span*w/f.base
    map.face(a,b,q,p,lit?'#e5c097':'#a8abc1',lit?'#fff6dc':'#e2d9d7')
    map.uvs.push(mid-span,.751,mid+span,.751,mid+top,.999,mid-top,.999)
    const near=local(f,s*f.base,0,s*l)
    const lightSide = s*(f.cos+f.sin)<0
    map.triangle(b,near,q,lightSide ? '#cea98b':'#7d7e8a', lightSide ? '#ffeacc':'#cbb8ad')
    const u = index%2*.5 + .002, v = 1-(512+Math.floor(index/2)*160+158)/2048
    if (index===3) {
      const start=u+(i===2?0:.25)
      map.uvs.push(start,v,start+.246,v,start+.123,v+.075)
    } else map.uvs.push(u,v,u+.496,v,u+.248,v+.075)
    if (index!==3) metal.pole(b,q,.029,'#ccc1a9','#3f3833',.029,5)
  }
  metal.pole(local(f,-w,h,0),local(f,w,h,0),.048,'#e2c496','#332e2d',.048,8)
}

// Wrap the four faces around the same nested rectangles as ground(). End
// points meet diagonally in the corners, with even steps along the arc.
function transitions(map, metal) {
  const steps = 16
  for (let side=0; side<4; side++) {
    const s = side<2 ? 1 : -1
    const count = side%2 ? 7 : 5
    const rim = new THREE.Color(['#717782','#ffe2b6','#f9daac','#757787'][side])
    const base = new THREE.Color(['#c2bcc0','#b5acb0','#c1b6af','#ddd0b9'][side])
    const shade = Array.from({length:steps+1},(_,j)=>base.clone().lerp(rim,j/steps).getHex())
    const point = (i,j)=>{
      const r=radius*sin(PI*.5*j/steps)
      const t=2*i/count-1
      const x=(east+r)*s*(side%2 ? 1 : t)
      const d=(north+r)*s*(side%2 ? -t : 1)
      return [x,ground(x,d),d]
    }
    for (let i=0;i<count;i++) {
      const index = side===0 && i===2 ? 0 : side===3 && i===1 ? 1 : 2+(i+side*3)%6
      for (let j=0;j<steps;j++) {
        map.mapped(point(i,j),point(i+1,j),point(i+1,j+1),point(i,j+1),
          [index%2*1024+1,832+Math.floor(index/2)*304+2+(steps-1-j)*300/steps,1022,300/steps],
          shade[j],shade[j+1])
      }
      metal.pole(point(i,steps),point(i+1,steps),.067,'#dccead','#433d38',.067,8)
    }
  }
}

function rail(m,f,i) {
  const l=f.length/2, h=f.height
  const paintColor = ['#344143','#32373a','#4b4542'][i%3], accent = '#6f6150'
  const first = m.vertices.length/3
  const colors = ['#655563','#947e7e','#a09094','#b5aeb5','#dbd1b9','#fde0a8',
    '#d48e64','#704653','#674050','#432d38','#302439','#302436','#302439','#3f3240','#544055','#716270']
  const point = (j,d)=>local(f, .059*cos(j*PI/8),h-.059+.059*sin(j*PI/8),d)
  for (let j=0;j<16;j++) {
    m.face(point(j,-l),point(j+1,-l),point(j+1,l),point(j,l),colors[j])
  }
  for (let j=0;j<16;j++) {
    for (const d of [-l,l]) m.triangle(local(f,0,h-.059,d),point(j,d),point(j+1,d),accent,ink)
  }
  for (const d of supports(f)) {
    const pole = (y,end,r,light,shade,endR=r)=>m.pole(local(f,0,y,d),local(f,0,end,d),r,light,shade,endR,6)
    pole(.02,.078,.158,'#8d7660',ink,.068)
    pole(.07,h-.085,.049,paintColor,ink)
    pole(h-.135,h-.08,.056,'#64554e',ink,.059)
    pole(.006,.025,.163,'#553c36',ink)
  }
  return first
}

// Only the long polished tubes need continuous normals. The caps, welds,
// coping and supports keep the sharp edges of their individual faces.
function smoothRails(mesh, offsets) {
  mesh.geometry.computeVertexNormals()
  const normals = mesh.geometry.getAttribute('normal')
  offsets.forEach((start,i)=>{
    const f = parkRails[i]
    for (let j=0;j<16;j++) {
      for (let k=0;k<4;k++) {
        const a = (j + (k===1 || k===2 ? 1 : 0))*PI/8
        normals.setXYZ(start+j*4+k,cos(a)*f.cos,sin(a),cos(a)*f.sin)
      }
    }
  })
}

export function buildParkSurfaces(scene) {
  const map = new Block(), metal = new Block()
  transitions(map,metal)
  parkRamps.forEach((f,i)=>spine(map,metal,f,i))
  const offsets = parkRails.map((f,i)=>rail(metal,f,i))

  const floor = new THREE.PlaneGeometry(2*east,2*north)
  floor.rotateX(-PI/2)
  floor.setAttribute('uv1',floor.getAttribute('uv').clone())
  const tile = paint(768,768,slab)
  tile.channel = 1
  tile.wrapS = tile.wrapT = THREE.RepeatWrapping
  tile.repeat.set(east/6,north/6)
  const concreteMesh = new THREE.Mesh(floor,finish({
    map:paint(east*44,north*44,concrete),lightMap:tile,lightMapIntensity:PI*1.67,
  },'CONCRETE'))
  const mat = { vertexColors:true, side:THREE.DoubleSide }
  const steel = metal.build(finish(mat,'STEEL'))
  smoothRails(steel,offsets)
  const bowl = map.build(finish({...mat,map:paint(2048,2048,artwork)},'DECK'))
  // The timed jam projects its stencil directly onto these two surfaces.
  concreteMesh.name = 'park-floor'
  bowl.name = 'park-decks'
  scene.add(concreteMesh,bowl,steel)
}
