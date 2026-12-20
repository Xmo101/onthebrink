import * as THREE from 'three'
import { jerseyPrint } from './jersey.js'

const { sin, cos, sqrt, PI } = Math
const mix = THREE.MathUtils.lerp
const V = (x, y, z) => new THREE.Vector3(x, y, z)
const ink = 0x101527, navy = 0x42445e, slate = 0x595c79
const white = 0xfffcf1, rubber = 0x141621, silver = 0xb4bfd1, orange = 0xff6512

// A single pass keeps the fabric, helmet, small hardware and unlockable
// metallic skates in the same draw, with different specular responses.
function skateMaterial(team) {
  const material = new THREE.MeshPhongMaterial({ vertexColors: true, map: jerseyPrint(team), shininess: 44 })
  material.onBeforeCompile = shader => {
    shader.vertexShader = shader.vertexShader
      // Every piece is rigidly attached to one bone. Keep the standard skin
      // attributes for the depth pass, but fetch only one matrix here.
      .replace('#include <skinbase_vertex>', 'mat4 rigid = bindMatrixInverse * getBoneMatrix(skinIndex.x) * bindMatrix;')
      .replace('#include <skinnormal_vertex>', 'objectNormal = mat3(rigid) * objectNormal;')
      .replace('#include <skinning_vertex>', 'transformed = (rigid * vec4(transformed, 1.)).xyz;')
      .replace('#include <common>', `#include <common>
        attribute float surface;
        varying vec4 vGear;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vGear = vec4(position, surface);`)
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec4 vGear;
        float fleck(vec3 point) {
          vec3 grid = fract(floor(point) * vec3(.1013, .1089, .1478));
          grid += dot(grid, grid.yzx + 33.33);
          return fract((grid.x + grid.y) * grid.z);
        }`)
      .replace('#include <map_fragment>', `
        #ifdef USE_MAP
          if (abs(vGear.w-5.) < .01) {
            vec2 panel = vec2(vGear.z > 0. ? .25+.86*vGear.x : .75-.86*vGear.x,
                              .175+1.49*vGear.y);
            diffuseColor *= texture2D(map,panel);
          }
        #endif`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        bool fabric = abs(vGear.w-1.) < .01 || abs(vGear.w-5.) < .01;
        bool shell = vGear.w > 5.5;
        bool armor = shell || (vGear.w > 1.5 && vGear.w < 4.5);
        float wear = 1. - smoothstep(.004,.014,length(fwidth(vGear.xyz)));
        float coarse = fleck(vGear.xyz * 78.);
        float fine = fleck(vGear.xyz * 213.);
        diffuseColor.rgb *= 1. + wear*(coarse+fine-1.)*(fabric ? .20 : .125);
        if (armor) diffuseColor.rgb += step(.994, fine) * wear * .07;`)
      .replace('#include <specularmap_fragment>', `#include <specularmap_fragment>
        specularStrength *= shell ? 6. : armor ? 2.8 : fabric ? .18 : .45;`)
      .replace('#include <opaque_fragment>', `
        vec3 eye = normalize(vViewPosition);
        float grazing = 1. - clamp(dot(normal,eye),0.,1.);
        grazing *= grazing;
        if (shell) {
          // Clear coat picks up the horizon even when the skater turns.
          vec3 reflected = inverseTransformDirection(reflect(-eye,normal),viewMatrix);
          vec3 sky = mix(vec3(.09,.05,.07),vec3(.32,.60,1.),smoothstep(-.025,.07,reflected.y));
          outgoingLight += (.06 + .39*grazing)*sky;
        } else if (vGear.w > 3.5 && !fabric) {
          outgoingLight += diffuseColor.rgb * .625;
        } else if (vGear.w > 2.5 && !fabric && diffuseColor.b > .21) {
          vec3 r = reflect(-eye,normal);
          float shine = pow(abs(sin(5.*r.y + 1.8*r.x + .25)),5.);
          vec3 chrome = mix(vec3(.23,.33,.5),vec3(.86,.96,1.),smoothstep(-.14,.24,r.y));
          outgoingLight = mix(outgoingLight, chrome, .72) + shine * .48;
        }
        #if NUM_DIR_LIGHTS > 0
          float sun = dot(directionalLights[0].direction, normal);
          float edge = grazing * smoothstep(-.10,.8,sun);
          outgoingLight += edge * vec3(1.70,.77,.22);
          outgoingLight += grazing * vec3(.049,.072,.118);
        #endif
        // Vertex alpha is baked contact occlusion, including reflected light.
        outgoingLight *= diffuseColor.a;
        diffuseColor.a = 1.;
        #include <opaque_fragment>`)
  }
  return material
}

// The pieces are authored in bone space. One mesh and a rigid weight per vertex
// keep every rider to one draw. Surface codes are 0 matte, 1 fabric, 2 armor,
// 3 silver, 4 cyan trim, 5 printed jersey and 6 helmet shell.
function makeKit(team) {
  const { rival } = team
  const positions = [], colors = [], joints = [], bones = [], surfaces = [], indices = [], normals = []
  let surface = 0
  const palette = new Map()
  const rotation = new THREE.Euler()

  function joint(name) {
    const bone = new THREE.Bone()
    bone.name = name
    bones.push(bone)
    return bone
  }

  // Construction points belong to a single primitive. Reuse each until
  // its paint changes, e.g. where cloth meets the edge of a sleeve.
  function vertex(p, color) {
    if (p.index !== undefined && p.paint === color) return p.index
    let rgb = palette.get(color)
    if (!rgb) {
      rgb = new THREE.Color(color)
      palette.set(color, rgb)
    }
    p.paint = color
    p.index = surfaces.length
    positions.push(p.x, p.y, p.z)
    colors.push(Math.round(rgb.r*65535),Math.round(rgb.g*65535),Math.round(rgb.b*65535),Math.round((p.shade ?? 1)*65535))
    const n = p.normal
    normals.push(Math.round(n.x * 127),Math.round(n.y * 127),Math.round(n.z * 127))
    surfaces.push(surface)
    joints.push(bones.length - 1, 0, 0, 0)
    return p.index
  }

  function face(color, a, b, c, d) {
    // Hard edges for buckles, wheel hubs and the snaps on the shorts.
    if (!a.normal) {
      const n = V().subVectors(b,a).cross(V().subVectors(c,a)).normalize()
      const facet = p => Object.assign(p.clone(), { normal: n })
      a = facet(a)
      b = facet(b)
      c = facet(c)
      if (d) d = facet(d)
    }
    const first = vertex(a, color), third = vertex(c, color)
    indices.push(first, vertex(b, color), third)
    if (d) indices.push(first, third, vertex(d, color))
  }

  // Cross-sections run from bottom to top, as [height, x radius, z radius, z offset, x offset].
  function loft(paint, sections, sides = 12, roundness = 1, drape = null) {
    if (rival) sides = Math.min(8, sides)
    const curve = x => Math.sign(x) * Math.abs(x) ** roundness
    const rows = sections.map(([y, rx, rz = rx, z = 0, x = 0], i) =>
      Array.from({ length: sides }, (_, j) => {
        const a = ((j + .5) / sides) * PI * 2
        const p = V(x + rx * curve(sin(a)), y, z + rz * curve(cos(a)))
        drape?.(p, i, a)
        return p
      }))
    // Take the derivatives of the draped surface across both neighbours.
    // This also smooths across the duplicated vertices at color changes.
    const tangent = V(), last = rows.length-1
    for (let i=0; i<=last; i++) {
      const row = rows[i]
      const lower = rows[Math.max(0,i-1)], upper = rows[Math.min(last,i+1)]
      for (let j=0; j<sides; j++) {
        tangent.subVectors(upper[j],lower[j])
        row[j].normal = V().subVectors(row[(j+1)%sides],row[(j+sides-1)%sides]).cross(tangent).normalize()
      }
    }
    for (let i=1; i<=last; i++) {
      const color = Array.isArray(paint) ? paint[i-1] : paint
      const prev = rows[i-1], row = rows[i]
      for (let j=0; j<sides; j++) {
        const k = (j+1)%sides
        face(color, prev[j], prev[k], row[k], row[j])
      }
    }
    for (const i of [0,last]) {
      // Smooth through narrow ends (hair, fingertips and rivets). Preserve
      // the crease around a broad opening such as the cuffs and boot sole.
      const [,rx,rz = rx] = sections[i]
      const cap = Math.max(rx,rz) < .036 ? rows[i] :
        rows[i].map(p => Object.assign(p.clone(),{ normal: V(0,i ? 1 : -1,0), shade: p.shade }))
      if (!i) cap.reverse()
      const color = Array.isArray(paint) ? paint[i ? last-1 : 0] : paint
      for (let j=1; j+1<sides; j++) face(color,cap[0],cap[j],cap[j+1])
    }
  }

  function oval(color, x, y, z, rx, ry = rx, rz = rx, sides = 8) {
    const small = Math.max(rx,ry,rz) < .035
    if (small) sides = Math.min(sides,6)
    const rows = rival || small ? [-.93, 0, .93] : [-.97, -.55, .08, .64, .98]
    loft(color, rows.map(t => {
      const r = sqrt(1 - t * t)
      return [y + t * ry, rx * r, rz * r, z, x]
    }), sides)
  }

  function box(color, x, y, z, width, height, depth, ax = 0, ay = 0, az = 0) {
    const p = V(x, y, z)
    rotation.set(ax, ay, az, 'YXZ')
    const points = []
    for (let i = 0; i < 8; i++) {
      points.push(V((i & 1 ? .5 : -.5) * width, (i & 2 ? .5 : -.5) * height, (i & 4 ? .5 : -.5) * depth)
        .applyEuler(rotation).add(p))
    }
    for (const [a,b,c,d] of [[4,5,7,6], [1,0,2,3], [0,4,6,2], [5,1,3,7], [6,7,3,2], [0,1,5,4]]) {
      face(color, points[a], points[b], points[c], points[d])
    }
  }

  function finish() {
    const geo = new THREE.BufferGeometry()
    const weights = new Uint8Array(joints.length)
    for (let i = 0; i < weights.length; i += 4) weights[i] = 1
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
    geo.setIndex(indices)
    geo.setAttribute('normal', new THREE.Int8BufferAttribute(normals, 3, true))
    geo.setAttribute('color', new THREE.Uint16BufferAttribute(colors, 4, true))
    geo.setAttribute('skinIndex', new THREE.Uint8BufferAttribute(joints, 4))
    geo.setAttribute('skinWeight', new THREE.BufferAttribute(weights, 4))
    geo.setAttribute('surface', new THREE.Int8BufferAttribute(surfaces, 1))
    const mesh = new THREE.SkinnedMesh(geo, skateMaterial(team))
    mesh.add(...bones)
    mesh.bind(new THREE.Skeleton(bones))
    mesh.boundingSphere = new THREE.Sphere(V(0, .9, 0), 1.4)
    mesh.castShadow = true
    return mesh
  }

  return { joint, loft, box, oval, face, finish, surface: type => { surface = type } }
}

function jersey(kit, team) {
  const { loft } = kit
  kit.surface(5)
  loft(0xffffff, [
    [-.088,.227,.174,.031], [-.073,.231,.176,.031], [-.036,.217,.15,.021],
    [-.008,.211,.165,.018], [.029,.198,.144,.013], [.056,.208,.155,.007],
    [.076,.195,.129], [.112,.193,.141], [.154,.185,.13], [.227,.192,.133,-.005],
    [.289,.206,.14,-.006], [.367,.223,.144,-.006], [.427,.239,.135],
    [.469,.218,.127], [.496,.182,.109], [.511,.101,.089]
  ], 28, .87, (p, i, a) => {
    const hem = Math.max(0,1-i/10)
    const fold = sin(5*a+.65*i) + .58*sin(8*a-.57*i)
    const pleat = fold*(.004+.008*hem) + .009*sin(3*a-.34*i)
    p.x += pleat*sin(a)
    p.z += pleat*cos(a)
    p.y += (.024*cos(3*a+.42*i) + .013*sin(5*a-.12*i)) * (.25 + .75*hem)
    p.y += (.139*Math.max(0,-cos(a)) + .033*Math.abs(sin(a)))*Math.max(0,1-i/6)
    const pit = Math.max(0,1-15*Math.abs(p.y-.315)) * Math.abs(sin(a))**6
    const collar = Math.max(0, 1-9*Math.abs(p.y-.499)) * cos(a)**2
    p.shade = [.75,.97,.70,1,.71,1,.68,.95,.9,.96,.98,1,.96,.96,.88,.72][i] *
      (1 - .41*pit - .3*collar - .09*Math.max(0,-fold))
  })
  kit.surface(1)
  loft([team.print,team.trim,team.skin], [
    [.483,.108,.099], [.505,.106,.094], [.517,.085,.078], [.609,.064,.067]
  ],16)
  kit.surface(0)
}

function head(kit, team) {
  const { loft, oval, box, face } = kit
  const { skin, skinShadow, helmet, hair, trim, rival } = team
  loft(skin, [
    [-.164,.051,.051,-.086],[-.15,.072,.07,-.072],[-.115,.105,.086,-.052],
    [-.071,.126,.117,-.028],[-.045,.136,.124,-.026],[-.024,.137,.128,-.017],
    [.005,.14,.139,-.015],[.081,.138,.136,-.012]
  ], 20, .86, (p,i) => {
    p.shade = [.5,.8,.92,1,1,.71,.73,.58][i]
  })
  loft(skin, [
    [-.071,.016,.01,-.148],[-.061,.024,.019,-.158],[-.048,.016,.026,-.155],
    [-.016,.009,.013,-.144]
  ],10)
  oval(skinShadow,0,-.10,-.14,.037,.009,.008)
  oval(0x62352c,0,-.099,-.147,.034,.0029,.003)
  oval(hair,0,.001,.064,.156,.117,.111,12)
  for (const s of [-1,1]) {
    oval(skin,s*.13,-.041,-.005,.023,.042,.026)
    oval(skinShadow,s*.148,-.039,-.005,.007,.023,.017)
    oval(0x743b2b,s*.052,-.032,-.136,.028,.014,.008)
    oval(white,s*.052,-.034,-.139,.025,.009,.006)
    oval(0x233043,s*.048,-.033,-.144,.009,.01,.005)
    oval(white,s*.045,-.03,-.149,.003,.003,.002,5)
    box(hair,s*.051,-.011,-.143,.067,.01,.009,0,-.19*s,.18*s)
    box(ink, s * .127, -.052, -.067, .017, .155, .021, .54, 0, -.205*s)
    box(ink, s * .137, -.042, .028, .019, .179, .019, -.78, 0, -.34*s)
    box(ink, s * .072, -.149, -.09, .104, .026, .024, 0, -.23*s, .33*s)
    for (let j=0; j<4; j++) {
      const x = s*(.133+.009*cos(j*2)), y = -.087 + .033*sin(j*3.6)
      const z = j*.046-.069
      loft(hair,[[y,.006,.005,z+.052,x+.011*s],[-.025,.023,.033,z,x],[.032,.024,.039,z-.013,x]],6)
    }
  }
  if (rival) {
    oval(hair,0,-.057,.163,.076,.082,.059)
    oval(hair,0,-.154,.218,.076,.12,.066)
  } else {
    // Follow the curve of the cap with tapered locks. Each has its own
    // tip direction and a sunlit ridge at the bend above the nape.
    for (let j=0; j<6; j++) {
      const x = -.114 + .04*j
      const z = -.166 + Math.abs(x)*.28
      const y = -.022 + .012*sin(j*1.8)
      loft([hair,j%2 ? 0x9a5424 : 0x6e371e,hair], [
        [y,.002,.003,z-.016,x+.05], [y+.019,.022,.015,z-.014,x+.023],
        [.024,.036,.025,z,x], [.039,.021,.014,z+.01,x-.019]
      ],6)
    }
    for (let j=0; j<20; j++) {
      const a = 2.84*(j/19-.5)
      const x = .15*sin(a), z = .17*cos(a)
      const streak = [0x4c2518,0x8a4b24,0x71371a,0x9a592c,0x5d311d][j%5]
      const y = -.136+.031*sin(7*a)+.023*cos(15*a)
      const tip = j%2 ? .037 : .006
      loft(streak,[
        [y,.002,.003,z+.084+tip,x*1.19-.025],
        [y+.021,.016,.021,z+.049+tip,x*1.14-.034],
        [y+.044,.029,.03,z+.028+tip,x*1.03-.026],
        [-.039,.031,.033,z+.015,x-.003], [.018,.032,.032,z,x]
      ],6,1,(p,i,a) => {
        p.shade = [.94,.97,.76,.81,.31][i] * (.75+.25*cos(a))
      })
    }
  }
  kit.surface(6)
  // Flared shell, soft rim, vents and stickers.
  loft([rubber, ink, helmet, helmet, helmet, helmet], [
    [.008, .171, .197], [.024, .19, .216], [.042, .197, .217],
    [.086, .2, .215], [.159, .173, .197], [.212, .113, .142], [.233, .051, .075]
  ], 28, 1, (p,i,a) => {
    p.shade = [.42,.75,.82,.94,1,.98,1][i]
    p.y -= (.023*cos(a)+.014)*Math.max(0,1-i/4)
  })
  kit.surface(2)
  for (const s of [-1, 1]) {
    box(ink, .173*s, .13, -.041, .019, .025, .079, 0, -.15*s, .345*s)
    box(ink, .159*s, .146, .083, .019, .024, .058, .16, -.37*s, .345*s)
    if (team.teammate) {
      box(team.print, .192*s, .079, .018, .016, .038, .117, .21)
    } else if (rival) {
      box(white, .192*s, .078, .018, .016, .038, .117, .21)
      for (let k=-1; k<=1; ++k) box(ink, .201*s, .078+.006*k, .018 + .027*k, .007, .026, .014, -.285)
    } else {
      oval(white, .193*s, .079, -.027, .007, .025, .059)
      oval(0xfa4a25, .196*s, .079, -.027, .008, .021, .053)
      const star = i => {
        const angle = i * PI / 5
        const r = i % 2 ? .018 : .041
        const z = .096 + r * sin(angle)
        return V(s * (.235 - .54*z), .076 + r * cos(angle), z)
      }
      const center = V(s*.183,.076,.096)
      for (let i=0; i<10; ++i) face(white, center, star(i), star(i+s))
    }
    if (!rival) {
      oval(ink,.056*s,.162,.179,.02,.017,.021)
      oval(ink,.13*s,.144,.134,.025,.02,.025)
      oval(ink,.086*s,.215,.067,.021,.011,.035)
    }
    box(silver,.139*s,.053,.15,.018,.017,.016)
  }
  oval(ink,0,.054,.215,.06,.026,.006)
  oval(trim,0,.054,.221,.049,.017,.004)
  for (let i=0; i<3; ++i) box(white,.023*(i-1),.054,.224,.011,.021,.005,0,0,-.44)
  kit.surface(0)
}

// Wheel sidewalls are separate from the hub so the row of four reads at play distance.
function wheel(kit, z, paint, rival) {
  const { face, box } = kit
  const sides = rival ? 8 : 12
  const ring = (x, r) => Array.from({ length: sides }, (_, i) => {
    const a = i * 2 * PI / sides
    return Object.assign(V(x, -.128 + r * cos(a), z + r * sin(a)),{ normal: V(0,cos(a),sin(a)) })
  })
  const left = ring(-.021, .042), right = ring(.021, .042)
  for (let i = 0; i < sides; ++i) {
    const j = (i + 1) % sides
    face(paint, left[i], left[j], right[j], right[i])
  }
  for (const s of [-1, 1]) {
    const normal = V(s,0,0)
    const rim = (s < 0 ? left : right).map(p => Object.assign(p.clone(), { normal }))
    const axle = V(s*.023, -.128, z)
    axle.normal = normal
    const hub = rival ? null : ring(s*.023, .023)
    if (hub) for (const p of hub) p.normal = normal
    for (let i = 0; i < sides; ++i) {
      const j = (i + s + sides) % sides
      if (!hub) face(paint, rim[i], rim[j], axle)
      else face(paint, rim[i], rim[j], hub[j], hub[i])
    }
    if (hub) {
      for (let i = 0; i < sides; ++i) face(rubber, hub[i], hub[(i+s+sides)%sides], axle)
    }
  }
  box(silver, 0, -.128, z, .051, .012, .012)
}

function skate(kit, team) {
  const { loft, box } = kit
  const { trim, rival, silverBoots } = team
  const shell = silverBoots ? 0xb6d7eb : rival ? navy : white
  const accent = silverBoots ? 0x00ffff : rival ? trim : orange
  kit.surface(silverBoots ? 4 : 2)
  for (let i = 0; i < 4; ++i) wheel(kit, .078 - i*.099, accent, rival)
  kit.surface(silverBoots ? 3 : 2)
  box(ink, 0, -.096, -.07, .058, .034, .404)
  box(silver, 0, -.094, -.07, .06, .008, .397)
  loft([ink, shell, shell, rubber], [
    [-.09, .079, .201, -.073], [-.065, .088, .203, -.073],
    [-.015, .084, .188, -.072], [.028, .075, .117, -.002], [.106, .083, .099, .004]
  ], 16, .61)
  box(ink, 0, .009, -.158, .092, .021, .149, -.41)
  // Rivals are seen from across the track. Preserve their silhouettes and
  // team colors without modeling the individual laces and ratchets.
  if (rival) {
    box(trim,0,.065,.02,.175,.038,.18)
    kit.surface(0)
    return
  }
  for (let i=0; i<4; ++i) box(shell, 0, .039 - i*.012, -.122 - .027*i, .102, .009, .012, -.41, .14*cos(i*PI))
  // Heel cup, fastening straps, lace guard and the double ratchet buckles.
  loft([shell, ink, white, ink], [
    [.026,.083,.118], [.057,.087,.109], [.079,.084,.106], [.105,.083,.10], [.122,.077,.098]
  ], 14, .72)
  loft([rubber,shell], [
    [-.067,.087,.077,.05], [-.017,.085,.078,.05], [.018,.077,.076,.046]
  ], 10, .74)
  for (const s of [-1,1]) {
    box(ink,.081*s,-.022,-.069,.013,.032,.111,-.73)
    box(ink,.084*s,.066,.028,.024,.046,.075,.21)
    box(silver,.095*s,.066,.024,.009,.027,.052,.21)
    box(ink,.10*s,.066,.016,.006,.014,.025,.21)
    box(ink,.081*s,.029,.04,.009,.025,.025)
    box(silver,.085*s,.029,.04,.008,.009,.009)
  }
  box(ink,0,-.054,.131,.094,.026,.012)
  box(ink,0,.026,.119,.036,.089,.012,.045)
  box(silver,0,.024,.126,.013,.016,.006)
  if (silverBoots) {
    kit.surface(4)
    for (const side of [-1,1]) box(accent,.085*side,-.056,-.097,.008,.014,.163,-.14)
    box(accent,0,-.084,-.061,.174,.011,.29)
    box(accent,0,.104,.104,.128,.021,.011)
  }
  box(accent,0,-.055,.138,.047,.011,.005)
  kit.surface(0)
}

const thighLength = .422, shinLength = .404, armLength = .303, forearmLength = .281
function limbSet(kit, team, s) {
  const { joint, loft, oval, box, surface } = kit
  const { skin, cloth, trim, print, pants, patch } = team

  const thigh = joint('Thigh' + s)
  surface(1)
  loft([ink,pants,pants,pants,pants,pants,pants,pants,pants,pants,pants], [
    [-.354,.115,.135], [-.341,.121,.14], [-.318,.113,.133], [-.288,.123,.14],
    [-.261,.117,.136], [-.224,.122,.142], [-.186,.128,.143], [-.141,.127,.143],
    [-.108,.122,.139], [-.054,.12,.129], [.003,.11,.115], [.062,.075,.085]
  ], 18, .81, (p, i, a) => {
    const crease = cos(6*a + i*.87)
    const fold = .01*crease + .004*sin(i*1.7)
    p.shade = [.44,.81,.61,.98,.69,.91,.97,1,.72,.62,.53,.4][i] * (.88+.12*crease)
    if (sin(a)*s < 0) p.shade *= 1+.27*sin(a)*s
    p.x += fold*sin(a)
    p.z += fold*cos(a)
    p.y += .017*sin(a*4 + i*.4)
  })
  // Bellows pockets, flap snaps and subtle woven labels.
  box(ink,.121*s,-.181,.016,.025,.166,.166,.103)
  box(patch,.132*s,-.181,.016,.027,.161,.16,.103)
  box(pants,.143*s,-.178,.016,.019,.151,.131,.103)
  box(ink,.147*s,-.139,.022,.028,.066,.169,.08)
  box(patch,.151*s,-.134,.022,.026,.063,.168,.08)
  for (const end of [-1,1]) box(silver,.166*s,-.142,.025+end*.061,.006,.009,.009)
  box(ink,.074*s,-.159,.116,.097,.042,.024,0,.39*s,.035*s)
  box(patch,.074*s,-.149,.119,.097,.027,.024,0,.39*s,.035*s)
  box(silver,.085*s,-.16,.127,.023,.012,.006,0,.39*s,.035*s)
  surface(0)
  loft(skin,[[-thighLength-.036,.073,.078],[-.312,.08,.089]])

  const shin = joint('Shin' + s)
  loft([white,white,white,white,white,skin,skin,ink,navy], [
    [-shinLength,.05], [-.244,.057], [-.226,.061], [-.216,.059], [-.204,.063],
    [-.188,.064], [-.161,.062], [-.098,.069], [-.058,.074,.079], [.029,.074,.079]
  ])
  for(let j=0;j<3;j++) {
    const y = -.187-j*.013
    loft(j===0 ? 0xfff8e8 : 0xddd7c9,[[y-.006,.064],[y,.066]])
  }
  surface(2)
  loft([rubber,ink,navy,ink], [
    [-.114,.069,.077],[-.101,.074,.079],[-.079,.075,.078],
    [-.045,.079,.084],[.041,.078,.082]
  ])
  oval(ink,0,-.008,-.047,.091,.12,.087)
  oval(0x303046,0,-.002,-.09,.08,.097,.058)
  box(rubber,0,-.01,-.146,.052,.018,.009)
  for (const sign of [-1,1]) {
    box(silver,.054*sign,0,-.132,.012,.012,.009)
  }
  const foot = joint('Boot' + s)
  skate(kit,team)

  const arm = joint('Sleeve' + s)
  loft(skin,[[-armLength-.036,.051],[-.268,.056],[-.231,.062],[-.208,.063],[-.164,.061]],14,1,(p,i) => {
    p.shade = [.51,.94,.87,.52,.37][i]
  })
  surface(1)
  loft([cloth,print,cloth,print,cloth,cloth,cloth,cloth,cloth,cloth,cloth,cloth], [
    [-.222,.096,.103], [-.211,.097,.104], [-.195,.1,.105], [-.181,.099,.104],
    [-.169,.098,.103], [-.139,.095,.103], [-.107,.084,.096], [-.081,.091,.107],
    [-.047,.089,.101], [-.009,.098,.104], [.033,.09,.093], [.06,.067,.071], [.072,.028,.035]
  ], 18, 1, (p,i,a) => {
    const r = .007*sin(a*5+i*.36) + .004*sin(3*a-i*.71)
    p.x += r*sin(a)
    p.z += r*cos(a)
    p.y += .008*sin(a*3+i*.21)
    p.shade = [.77,.95,.97,.97,.98,.97,.68,.94,.8,1,1,1,.94][i]
    if (sin(a)*s<0) p.shade *= 1 + .34*sin(a)*s
  })
  surface(0)
  const lower = joint('Forearm' + s)
  loft([ink,skin,skin,skin,skin,skin,skin,ink], [
    [-forearmLength,.037], [-.233,.039,.043], [-.199,.041,.046], [-.161,.047,.05],
    [-.121,.054,.059], [-.097,.054,.06], [-.081,.054,.058], [-.068,.051], [.021,.06]
  ],14,1,(p,i) => {
    p.shade = [.35,.55,.89,.99,1,.96,.72,.6,.4][i]
  })
  surface(2)
  oval(ink,0,0,.018,.078,.095,.073)
  oval(0x383442,0,0,.054,.064,.076,.047)
  for (const sign of [-1,1]) {
    box(silver,.042*sign,0,.093,.009,.009,.006)
  }
  loft([ink,navy,ink], [[-.29,.045],[-.268,.05],[-.242,.052],[-.227,.057]])
  box(patch,.043*s,-.263,.005,.024,.081,.059)
  box(ink,.056*s,-.265,.005,.008,.022,.055)
  box(silver,.061*s,-.265,.005,.006,.014,.017)
  surface(0)
  const hand = joint('Glove' + s)
  loft([ink,navy,ink], [
    [-.094,.027,.046], [-.077,.031,.054], [-.024,.039,.052], [.016,.042,.043]
  ],8,.81)
  if (team.rival) {
    box(ink, 0, -.104, 0, .056, .072, .094)
    return { s,thigh,shin,foot,arm,lower,hand }
  }
  for (let i=0;i<4;i++) {
    const z = (i-1.5)*.023
    const end = -.157 + .006*(i-1)**2
    loft([skin,ink], [[end,.009,.009,z,-s*.017],[-.108,.012,.012,z],[-.079,.013,.013,z]],6)
  }
  oval(skin,-.032*s,-.071,-.049,.017,.038,.025)
  box(ink,.03*s,-.046,0,.019,.052,.078)
  box(trim,.04*s,-.046,0,.006,.014,.029)
  return { s,thigh,shin,foot,arm,lower,hand }
}

// Two-link inverse kinematics. The pole picks the bend direction, and both links
// share a local X axis. This keeps knee pads facing forwards and wheels planted.
const direction = V(), right = V(), up = V(), back = V(), plane = V()
const basis = new THREE.Matrix4()
function bend(upper, lower, start, target, pole, a, b, arm = false) {
  direction.subVectors(target, start)
  const length = direction.length()
  const distance = THREE.MathUtils.clamp(length, Math.abs(a-b) + .001, a+b-.001)
  direction.multiplyScalar(1 / (length || 1))
  plane.copy(pole).addScaledVector(direction, -pole.dot(direction)).normalize()
  // The projected pole is perpendicular to the limb. Its cross product
  // is unit length, and the solved link lengths are already known.
  right.crossVectors(direction, plane)
  if (arm) right.negate()
  const along = (a*a + distance*distance - b*b) / (2*distance)
  upper.position.copy(start)
  lower.position.copy(start).addScaledVector(direction, along).addScaledVector(plane, sqrt(Math.max(0, a*a-along*along)))
  up.subVectors(start, lower.position).multiplyScalar(1 / a)
  upper.setRotationFromMatrix(basis.makeBasis(right, up, back.crossVectors(right, up)))
  up.copy(direction).multiplyScalar(-distance).add(lower.position).sub(start).multiplyScalar(1 / b)
  lower.setRotationFromMatrix(basis.makeBasis(right, up, back.crossVectors(right, up)))
}

const home = {
  cloth: 0xffc416, shade: 0xf19412, trim: 0x00b6bd, print: ink, helmet: 0x19bcc0,
  skin: 0xea995d, skinShadow: 0xcb7041, hair: 0x462719, pants: navy, patch: slate
}
const away = {
  rival: true, cloth: 0x1d1b2f, shade: 0x300f21, trim: 0xff2533, print: 0xd30e28,
  helmet: 0xfa222b, skin: 0xb66b4c, skinShadow: 0x894735, hair: 0x241925, pants: 0x181421, patch: 0x463c54
}

const alternateAway = {
  ...away, cloth: 0x861535, shade: 0x54082a, trim: 0xffa52b, print: 0x171223, helmet: 0xffa52b
}
const teammates = [
  {
    ...away, teammate: true, cloth: 0x009aaf, shade: 0x007984, trim: home.cloth,
    print: navy, helmet: home.cloth, pants: navy, patch: slate
  },
  {
    ...home, rival: true, teammate: true, cloth: 0x263667, shade: ink, trim: home.cloth,
    print: home.trim, helmet: 0x07dfd0, pants: 0x4f4567, hair: 0x663129
  }
]

const { smoothstep, clamp } = THREE.MathUtils

// World +Y is up, the nose of the skate points toward -Z. Find the actual
// contact height of the front or rear wheel for an edged or tilted frame.
// Dimensions come from wheel() above (axle, half width and tyre radius).
function wheelHeight(pitch, roll) {
  const y = cos(pitch)*cos(roll), z = sin(pitch)
  return .128*y + .021*Math.abs(sin(roll)*cos(pitch)) +
    .042*sqrt(y*y+z*z) + (pitch < 0 ? -.219 : .078)*z
}

export function createSkater(rival = false, sponsored = false, silver = false, alternate = false) {
  let team = home
  if (rival) {
    team = sponsored ? (alternate ? alternateAway : away) : teammates[alternate ? 1 : 0]
  } else if (sponsored) {
    team = { ...home, sponsored, cloth: away.cloth, trim: away.trim, shade: away.shade, print: white }
  }
  const kit = makeKit(team)
  const torso = kit.joint('Jersey')
  jersey(kit, team)
  const pelvis = kit.joint('Waist')
  kit.surface(1)
  kit.loft(team.pants, [
    [-.139,.081,.072],[-.112,.159,.108],[-.074,.192,.139],[-.019,.189,.148],[.045,.178,.135]
  ],16,.86,(p,i) => {
    p.shade = [.34,.64,.71,.51,.32][i]
  })
  kit.surface(0)
  const skull = kit.joint('Helmet')
  head(kit, team)
  const legs = [-1, 1].map(s => limbSet(kit, { ...team, silverBoots: silver }, s))
  const root = new THREE.Group()
  const body = kit.finish()
  // The bone bind matrices must be identity before adjusting head proportions.
  skull.scale.set(.69,.723,.698)
  root.add(body)
  root.name = sponsored ? 'X-Blades' : 'Pup ’n’ Suds'

  // All targets are in local space. The caller can bank, spin or flip the root
  // independently. Action weights let the game control takeoff and recovery.
  const start = V(), target = V(), pole = V(), offset = V()
  const wrist = new THREE.Quaternion(), wristPose = new THREE.Euler()

  // Snapshot the last pose at the start of a trick, then blend in over a few
  // frames. No joint clocks run during pause, and scrubbing backwards is safe.
  const blend = [body, ...body.skeleton.bones].map(node =>
    ({ node, at: V(), rotation: new THREE.Quaternion() }))
  let previous = '', previousStyle = '', lastTime = 0, change = -1
  let previousAir = 0, previousRail = 0, takeoff = -1
  let load = 0, effort = 0, stopping = 0, prep = 0, turn = 0, heel = 0, lastPhase = 0
  function pose({ time = 0, phase = 0, speed = 0, steer = 0, air = 0, trick = '', grind = 0,
    style = '', manual = 0, hit = 0, crouch = 0, stumble = 0, bank = 0,
    push = 1-smoothstep(speed,17,24), brake = 0, loadJump = 0, landing = 0, touchdown = 0 } = {}) {
    const dt = time-lastTime
    const continuous = dt > 0 && dt < .2
    const cyclesPerSecond = continuous && phase > lastPhase ?
      clamp((phase-lastPhase)/(2*PI*dt),.5,2) : (5.45+.19*Math.min(speed,19))/(2*PI)
    lastPhase = phase
    if (trick !== previous || style !== previousStyle || time < lastTime) {
      // Blend a sequence of grabs/spins from its actual in-flight pose.
      // Entry and exit already have their own anticipation and release.
      const chain = (grind > .5 && previousRail > .5) || (air > .5 && previousAir > .5 && !landing)
      change = continuous && chain ? lastTime : -1
      if (change >= 0) for (const { node, at, rotation } of blend) {
        at.copy(node.position)
        rotation.copy(node.quaternion)
      }
    }
    // A push from the ground extends both legs before the knees fold
    // into the grab. Avoid replaying it on an in-flight trick switch.
    if (time < lastTime || !air) takeoff = -1
    if (continuous && previousAir < .05 && air >= .05 && air < .95) takeoff = lastTime
    previousAir = air
    previousRail = grind
    const age = time-takeoff
    const pop = takeoff >= 0 && age < .136 ? sin(PI*age/.136)*(1-touchdown) : 0
    const active = smoothstep(speed,0,10)
    const rolling = smoothstep(speed,0,4)
    const low = Math.max(crouch,.49*(1-push)*smoothstep(speed,16,24))
    const effortTarget = push * (1-brake) * (1-loadJump) * (1-air) * (1-landing)
    // A held frame should not keep easing inputs toward the next pose.
    if (continuous) {
      const fast = 1-Math.exp(-dt*24), slow = 1-Math.exp(-dt*13)
      load = mix(load,low,low > load ? fast : slow)
      effort = mix(effort,effortTarget,effortTarget > effort ? slow : fast)
      stopping += clamp(brake-stopping,-5.6*dt,6.4*dt)
      prep = mix(prep,loadJump,loadJump > prep ? fast : slow)
      turn = mix(turn,steer,fast)
      heel = mix(heel,manual,fast)
    } else if (dt || !time) {
      load = low
      effort = effortTarget
      stopping = brake
      prep = loadJump
      turn = steer
      heel = manual
    }
    lastTime = time
    previous = trick
    previousStyle = style

    // Open the legs before contact. Extend into the landing, then let the
    // knees take the impulse over ~70 ms and rebound through the rollout.
    const reachGround = Math.max(touchdown,smoothstep(landing,.72,1))
    const absorb = smoothstep(1-landing,0,.28)*smoothstep(landing,0,.72)
    const brace = Math.max(touchdown,smoothstep(landing,0,.77))
    const gather = prep * (1-brace)
    air *= landing ? 0 : (1-touchdown)*smoothstep(age,0,.103)
    if (air < .001) air = 0
    if (grind < .001) grind = 0
    manual = heel < .001 ? 0 : heel
    const brakeWeight = smoothstep(stopping,.015,.985) * rolling * (1-brace) * (1-gather)
    steer = turn * (.35 + active*.65) * (1-.75*brakeWeight)
    const carve = Math.abs(steer)
    const leanIn = clamp(.33*steer+.46*bank,-.58,.58)
    const stride = rolling*effort * (1-smoothstep(carve,.09,.73)) * (1-load) *
      (1-hit) * (1-brakeWeight) * (1-brace) * (1-gather)
    const cycle = phase/(2*PI)
    // At phase zero the right skate sets down. The new leg receives the
    // weight first, then the opposite shoulder and arm come through.
    const transfer = sin(phase+.26)
    const sway = stride*transfer
    const counter = -stride*cos(phase-.33)
    const armSweep = -cos(phase-.61)
    const loose = active*(1-stride)*(1-brakeWeight)
    const tuckIn = Math.max(load*(1-brakeWeight),gather,absorb)
    const breath = sin(3*time)
    const shift = loose*(1-carve)*(1-brace)*sin(1.86*time)
    const balance = grind || manual ? sin(5*time) + .35*sin(8.7*time) : 0
    // Match the sequential target lerps when a rail or manual runs into a jump.
    const railWeight = (1 - air) * grind
    const manualWeight = (1 - air) * (1 - grind) * manual
    const free = 1 - air - railWeight - manualWeight
    const royale = style === 'Royale', mizou = style === 'Mizou', makio = style === 'Makio'
    const railTurn = royale ? -.43 : mizou ? .94 : makio ? -.71 : -.93
    const railLean = royale ? -.84 : mizou ? -.32 : makio ? -.28 : -.51
    const railRoll = royale ? -.48 : mizou ? .19 : makio ? -.31 : 0
    const mute = trick === 'Mute', stale = trick === 'Stale', rocket = trick === 'Rocket'
    const tuck = trick === 'Flip', spin = trick === 'Spin'
    const twist = mute ? .427 : stale ? -.75 : spin ? .65 : tuck ? 0 : .17
    const lean = mute ? -.65 : stale ? -.24 : tuck ? -.88 : rocket ? -.76 : -.39
    body.rotation.y = (rocket ? .98 : mute ? -.79 : 0) * air
    const hips = torso.position
    const stagger = loose*(1-carve)*(1-tuckIn)
    hips.set(
      .119*sway - .032*stagger + .019*shift + .45*leanIn - .032*brakeWeight,
      .948 + (.008-.005*active)*breath - .115*active - .079*stride - .057*carve -
        .034*sway*transfer - .083*brakeWeight,
      .041 + .038*active + .028*stride + .038*carve
    )
    if (tuckIn) {
      hips.y = mix(hips.y,.618-.026*absorb,tuckIn)
      hips.z = mix(hips.z,.159+.018*absorb,tuckIn)
    }
    if (reachGround) hips.lerp(offset.set(.12*leanIn,.856,.052),reachGround)
    if (manual) hips.lerp(offset.set(-.043+.022*balance,.828+.016*breath,.077),manual)
    if (grind) hips.lerp(offset.set((royale ? .107 : 0)+.018*balance,royale ? .577 : makio ? .782 : .692,.059),grind)
    if (pop) hips.lerp(offset.set(0,.888,.041),pop)
    if (air) hips.lerp(offset.set(0,.716,.075),air)
    if (stumble) hips.lerp(offset.set(-.056,.5495,.082),stumble)
    pelvis.position.copy(hips)
    pelvis.rotation.set(-(.15*active+.096*tuckIn)*free,
      (-.176*counter - .154*stagger - .27*brakeWeight)*free,
      (-.051*sway-.24*leanIn)*free)
    const groundLean = mix(-.132 - .368*active - .19*stride - .089*carve + .075*brakeWeight
      - .448*tuckIn + .65*hit, -.33,Math.max(pop,reachGround))
    torso.rotation.set(
      mix(free*groundLean - .16*manualWeight + railWeight*railLean + air*lean, -1.33, stumble),
      mix(free*(counter*.336 - .319*steer + .14*stagger + .38*brakeWeight + .045*shift) + air*twist + railWeight*railTurn + manualWeight*.27, .08, stumble),
      mix(free*(-sway*.12 - .92*leanIn + .042*brakeWeight - .021*shift) + air*(stale ? -.27 : mute ? -.084 : tuck ? 0 : .13)
        + railWeight*(railRoll+.078*balance) + manualWeight*(.097*balance - .15*steer), -.68, stumble),
      'ZXY'
    )
    skull.rotation.set(
      mix(-.076 - .053*active - .12*tuckIn*free + hit*.526 - (tuck ? .73 : .098)*air, -.512, stumble),
      mix(-.442*steer*free + .031*counter*free + .042*sin(time*1.8) + .27*railTurn*railWeight + twist*.58*air, -.29, stumble),
      mix(-.043*sway*free - .43*leanIn*free + hit*.27 + .39*railRoll*railWeight, -.375, stumble), 'YXZ'
    )
    skull.position.set(0,.548,-.024).applyQuaternion(torso.quaternion)
      .add(hips).add(offset.set(0,.102,-.019).applyQuaternion(skull.quaternion))

    for (const { s, thigh, shin, foot, arm, lower, hand } of legs) {
      const positive = s > 0
      const ankle = foot.position
      // First half of the stance rolls straight below the bearing hip.
      // Then push outward through all four wheels until the other leg
      // carries the weight. Recover behind the ankle, then reach forwards.
      const step = (cycle + (positive ? 0 : .5)) % 1
      const press = smoothstep(step,.225,.585)
      const recover = smoothstep(step,.585,.952)
      const extension = press-recover
      const lift = smoothstep(step,.575,.755) * (1-smoothstep(step,.755,.98))
      const trailing = smoothstep(step,.11,.675) - smoothstep(step,.675,.99)
      const drive = extension*stride
      // Differentiate the two smoothstep paths through the contact phase.
      // The frame follows its own direction of travel, including how fast
      // the leg sweeps back relative to the moving rider.
      const u = clamp((step-.225)/.36,0,1)
      const v = clamp((step-.11)/.565,0,1)
      const lateral = .398 * 6*u*(1-u)*cyclesPerSecond*stride/.36
      const rearward = .448 * 6*v*(1-v)*cyclesPerSecond*stride/.565
      const track = Math.atan2(lateral,Math.max(speed-rearward,1.25))
      let yaw = -s*(track + .264*lift*stride) - .168*steer
      let roll = s*(.39*drive + .044*(1-stride)) - leanIn
      let pitch = -.454*lift*stride
      ankle.set(
        s*mix(.13+.042*carve,.111+.398*extension-.039*lift,stride),
        0,
        mix(s*(.034+.111*active)*(1-carve)-s*.186*steer,-.153+.448*trailing,stride)
      )
      if (brace) {
        ankle.x = mix(ankle.x,s*.165,brace)
        ankle.z = mix(ankle.z,s*.116,brace)
        roll *= 1-.82*brace
        yaw *= 1-.8*brace
      }
      // T-stop. The left skate remains aligned under the load. Draw the
      // right one behind the heel before turning it across the direction
      // of travel, then lower the inside edge to scrub speed.
      if (brakeWeight) {
        const cross = smoothstep(brakeWeight,.21,1)
        if (positive) {
          ankle.x = mix(ankle.x,.038,cross)
          ankle.z = mix(ankle.z,.361,smoothstep(brakeWeight,0,.72))
          yaw = mix(yaw,-1.48,cross)
          roll = mix(roll,.386,cross)
          pitch -= .092*sin(PI*brakeWeight)
        } else {
          ankle.x = mix(ankle.x,-.046,brakeWeight)
          ankle.z = mix(ankle.z,-.203,brakeWeight)
          yaw *= 1-brakeWeight
          roll *= 1-brakeWeight
        }
      }
      // Keep the axle midpoint on the path when the skate yaws and edges.
      const axleOffset = .128*sin(roll)
      ankle.x += .07*sin(yaw) - axleOffset*cos(yaw)
      ankle.z += .07*(cos(yaw)-1) + axleOffset*sin(yaw)
      ankle.y = wheelHeight(pitch,roll) + .076*lift*stride +
        (positive ? .062*sin(PI*brakeWeight) : 0)
      if (manual) {
        // Pivot the planted boot about its rear wheel. Counter the raised
        // toe with the free leg trailing behind the skater's center of mass.
        pitch = mix(pitch,positive ? -.86 : .61,manual)
        yaw = mix(yaw,positive ? -.31 : 0,manual)
        roll = mix(roll,0,manual)
        if (positive) offset.set(.263,.441+.034*balance,.438)
        else offset.set(-.045,wheelHeight(pitch,roll),-.104)
        ankle.lerp(offset,manual)
        if (!positive) ankle.y = Math.max(ankle.y,wheelHeight(pitch,roll))
      }
      if (grind) {
        // Soul and Mizou alternate which foot locks across the rail.
        // Royale drops both knees onto an edge. Makio frees one boot.
        const across = royale || (!makio && positive === mizou)
        if (makio && positive) offset.set(.292,.63,.319)
        else offset.set(across ? .014 : s*.064,royale ? .133 : .154,makio ? .064 : s*(royale ? .157 : .247))
        ankle.lerp(offset,grind)
        pitch = mix(pitch,makio && positive ? -1.28 : 0,grind)
        yaw = mix(yaw,across ? (mizou ? -1.38 : 1.41) : 0,grind)
        roll = mix(roll,royale ? -.62 : 0,grind)
      }
      if (air) {
        if (mute) offset.set(positive ? .316 : -.087, positive ? -.242 : -.427, positive ? -.449 : -.317)
        else if (stale) offset.set(s*.228, positive ? -.146 : -.345, positive ? .373 : -.508)
        else if (rocket) offset.set(s*.14, -.193, -.772)
        else if (tuck) offset.set(s*.204, -.261, -.278)
        else if (spin) offset.set(-s*.045, positive ? -.504 : -.358, s*.214)
        else offset.set(s*.198, positive ? -.32 : -.465, positive ? .234 : -.279)
        ankle.lerp(offset.add(hips), air)
        pitch = mix(pitch,rocket ? 1.01 : stale ? (positive ? -1.38 : .511) :
          mute ? (positive ? -.086 : -.38) : tuck ? -.54 : -.38 - s*.367,air)
        yaw = mix(yaw,mute ? -.697 : -.17*s,air)
        roll = mix(roll,mute ? .084 : .22*s,air)
      }
      if (stumble) {
        if (positive) offset.set(.29,.17,-.352)
        else offset.set(-.284,.2945 + .165*(1-stumble),.422)
        ankle.lerp(offset,stumble)
      }

      foot.rotation.set(
        mix(pitch, positive ? 0 : -1.22, stumble),
        mix(yaw, positive ? -.22 : -.416, stumble),
        mix(roll, 0, stumble), 'YXZ'
      )
      start.set(.102*s, 0, 0).applyQuaternion(pelvis.quaternion).add(hips)
      pole.set((.159+.299*drive)*s + .918*leanIn + (positive ? .91*brakeWeight : 0),.05,-1)
      if (grind) pole.lerp(offset.set(royale ? .96 : -.73*railTurn + s*.22, .12, -.86),grind)
      if (air) pole.lerp(offset.set((mute ? .52 : .37)*s, rocket || tuck || mute ? .98 : .15, -.69),air)
      if (stumble) pole.lerp(offset.set(positive ? .41 : -.16, positive ? .813 : -.914, -.75),stumble)
      bend(thigh, shin, start, ankle, pole, thighLength, shinLength)

      start.set(s*.194, .424, -.003).applyQuaternion(torso.quaternion).add(hips)
      const swing = s*armSweep
      const reach = Math.max(0,swing)*stride
      // The drive-side arm comes forward past the near knee while the
      // other sweeps back. The hands trail on a coast, clear of the hips.
      target.set(
        s*(.134+.093*stride+.197*carve-.324*reach),
        -.501 + .108*stride*swing*swing + .067*stride + .253*reach + .221*carve - .142*steer*s,
        -.121 - .572*stride*swing + .196*reach + .312*steer*s + stagger*(.228-.183*s) + .038*shift*s
      )
      if (load) target.lerp(offset.set(s*(.164+.121*carve),-.238-.1*steer*s,.445),load)
      if (brakeWeight) target.lerp(offset.set(s*.304,-.205-.097*s,.36*s),brakeWeight)
      if (gather) target.lerp(offset.set(s*.177,-.236,.483),gather)
      if (pop) target.lerp(offset.set(s*.281,-.301,-.24),pop)
      if (brace) target.lerp(offset.set(s*(.438-.141*absorb),
        -.109-.213*absorb+s*.067, .111*s-.193*absorb),brace)
      if (hit) target.lerp(offset.set(s*.437, .23*s + .061*breath, -.103*s), hit)
      if (manual) target.lerp(offset.set(s*.496,.089+s*(.167*balance-.086),-.192*s),manual)
      if (grind && !(makio && positive)) {
        if (royale) offset.set(s*.297, positive ? -.402 : .225, .308*s)
        else if (mizou) offset.set(s*.384,.071-.218*s,.364*s)
        else if (makio) offset.set(-.413,.217+.128*balance,-.221)
        else offset.set(s*.474, -.067 + .138*s*balance, .217*s)
        target.lerp(offset,grind)
      }
      target.add(start)
      if (grind && makio && positive) target.lerp(offset.set(.063,.056,.066).applyQuaternion(foot.quaternion).add(ankle),grind)
      // Grip targets are tied to the boot's local frame so the fingers land
      // alongside the lace guard even as the skate rotates and the hips bank.
      if (air) {
        if (mute && positive) offset.set(.102,.033,-.154).applyQuaternion(foot.quaternion).add(ankle)
        else if (mute) offset.set(-.392,-.11,.412).add(start)
        else if (stale && positive) offset.set(.062,.057,.066).applyQuaternion(foot.quaternion).add(ankle)
        else if (rocket) offset.set(s*.063,.056,-.008).applyQuaternion(foot.quaternion).add(ankle)
        else if (tuck) offset.set(s*.046, -.354, -.065).add(start)
        else if (spin) offset.set(-s*.277, -.198, -.264).applyQuaternion(torso.quaternion).add(start)
        else offset.set(s*.456, -.018 - .194*s, .217*s).add(start)
        target.lerp(offset, air)
      }
      if (stumble) {
        if (positive) offset.set(.512,.069,-.538)
        else offset.set(-.714,.257,-.177)
        target.lerp(offset,stumble)
      }
      pole.set(s*(.734-.3*reach*free), -.318, 1)
      if (mute && positive) pole.lerp(offset.set(1,.25,.36),air)
      bend(arm, lower, start, target, pole, armLength, forearmLength, true)
      hand.position.set(0,-forearmLength,0).applyQuaternion(lower.quaternion).add(lower.position)
      hand.quaternion.copy(lower.quaternion)
      if (free) {
        wristPose.set(-.27*reach*free, s*(.28*stride + .18*carve)*free, -.13*s*stride*free)
        hand.quaternion.multiply(wrist.setFromEuler(wristPose))
      }
      if (mute && positive) hand.quaternion.slerp(foot.quaternion,air)
      if (stumble && positive) hand.quaternion.slerp(wrist.setFromEuler(wristPose.set(1.405,-.56,.15)),stumble)
    }
    if (change >= 0 && time-change < .139 && !landing) {
      const weight = (1 - smoothstep(time-change,0,.139))*(1-touchdown)
      for (const { node, at, rotation } of blend) {
        node.position.lerp(at,weight)
        node.quaternion.slerp(rotation,weight)
      }
      // Straight interpolation can shorten a forearm during grab-to-spin
      // transitions. Solve again using the blended elbow and knee as poles.
      for (const { s, thigh, shin, foot, arm, lower, hand } of legs) {
        start.set(.102*s,0,0).applyQuaternion(pelvis.quaternion).add(hips)
        pole.subVectors(shin.position,start)
        bend(thigh,shin,start,foot.position,pole,thighLength,shinLength)
        start.set(.194*s,.424,-.003).applyQuaternion(torso.quaternion).add(hips)
        pole.subVectors(lower.position,start)
        bend(arm,lower,start,hand.position,pole,armLength,forearmLength,true)
        hand.position.set(0,-forearmLength,0).applyQuaternion(lower.quaternion).add(lower.position)
      }
    }
  }

  pose()
  return { root, pose }
}
