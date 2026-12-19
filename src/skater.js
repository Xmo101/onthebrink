import * as THREE from 'three'

const { sin, cos, sqrt, PI } = Math
const mix = THREE.MathUtils.lerp
const V = (x, y, z) => new THREE.Vector3(x, y, z)
const ink = 0x101527, navy = 0x303855, slate = 0x47536f
const white = 0xfffcf1, rubber = 0x141621, silver = 0xb4bfd1, orange = 0xff6512

// Keep the weave, leather scuffs and specular response attached to the rest
// position of the garment, even during flips. The inverted contour darkens in
// shade and catches the same directional light as the rest of the scene.
function skateMaterial() {
  // Derive flat normals in the fragment shader. Adjacent faces keep their
  // crisp facets while sharing vertices and bone lookups.
  const material = new THREE.MeshPhongMaterial({ vertexColors: true, flatShading: true, shininess: 19 })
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
      .replace('#include <color_fragment>', `#include <color_fragment>
        bool fabric = abs(vGear.w-1.) < .01;
        bool armor = vGear.w > 1.5;
        bool outline = vGear.w < 0.;
        float coarse = fleck(vGear.xyz * 84.);
        float fine = fleck(vGear.xyz * 238.);
        float wear = 1. - smoothstep(.004, .017, length(fwidth(vGear.xyz)));
        diffuseColor.rgb *= 1. + wear * (coarse + fine - 1.) * (fabric ? .21 : .145);
        if (armor) diffuseColor.rgb += step(.974, fine) * wear * .085;`)
      .replace('#include <specularmap_fragment>', `#include <specularmap_fragment>
        specularStrength *= armor ? 2.3 : .21;`)
      .replace('#include <opaque_fragment>', `
        // Silver prize skates have alternating sky and pavement reflections
        // and a cyan urethane edge bright enough to read from the chase cam.
        if (vGear.w > 3.5) {
          outgoingLight += diffuseColor.rgb * .625;
        } else if (vGear.w > 2.5 && diffuseColor.b > .21) {
          vec3 r = reflect(-normalize(vViewPosition), normal);
          float shine = pow(abs(sin(5.*r.y + 1.8*r.x + .25)),5.);
          vec3 chrome = mix(vec3(.23,.33,.5),vec3(.86,.96,1.),smoothstep(-.14,.24,r.y));
          outgoingLight = mix(outgoingLight, chrome, .72) + shine * .48;
        }
        #if NUM_DIR_LIGHTS > 0
          vec3 key = directionalLights[0].direction;
          float sun = dot(key, normal);
          float grazing = pow(1. - clamp(dot(normal, normalize(vViewPosition)),0.,1.), 2.);
          float edge = outline ? smoothstep(.22,.71,-sun) : grazing * smoothstep(.05,.77,sun) * .78;
          outgoingLight += edge * vec3(1.67,.66,.118);
        #endif
        #include <opaque_fragment>`)
  }
  return material
}

// The pieces are authored in bone space. One mesh and a rigid weight per vertex
// keep the sharp illustrated edges, even when knees and elbows fold up for grabs.
// Surface codes are -1 ink, 0 matte, 1 fabric, 2 armor, 3 silver, 4 cyan trim.
function makeKit(rival) {
  const positions = [], colors = [], joints = [], bones = [], surfaces = [], indices = []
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
    colors.push(Math.round(rgb.r * 65535), Math.round(rgb.g * 65535), Math.round(rgb.b * 65535))
    surfaces.push(color === 0x0d1228 ? -1 : surface)
    joints.push(bones.length - 1, 0, 0, 0)
    return p.index
  }

  function face(color, a, b, c, d) {
    const first = vertex(a, color), third = vertex(c, color)
    indices.push(first, vertex(b, color), third)
    if (d) indices.push(first, third, vertex(d, color))
  }

  // Cross-sections run from bottom to top, as [height, x radius, z radius, z offset, x offset].
  function loft(paint, sections, sides = 10, roundness = 1, line = 0, drape = null) {
    if (rival) sides = Math.min(8, sides)
    // Inverted shells put a thin ink stroke on the larger silhouettes without
    // another shader pass or screen-space postprocess.
    if (line) {
      const shell = sections.map(([y, rx, rz = rx, z, x], i) => [
        y + line * (i === 0 ? -1 : i === sections.length-1 ? 1 : 0), rx + line, rz + line, z, x
      ])
      loft(0x0d1228, shell.reverse(), sides, roundness, 0, drape && ((p, i, a) => drape(p, sections.length - 1 - i, a)))
    }
    const curve = x => Math.sign(x) * Math.abs(x) ** roundness
    let prev
    for (const [i, [y, rx, rz = rx, z = 0, x = 0]] of sections.entries()) {
      const color = Array.isArray(paint) ? paint[Math.max(0, i - 1)] : paint
      const row = Array.from({ length: sides }, (_, j) => {
        const a = ((j + 0.5) / sides) * PI * 2
        const p = V(x + rx * curve(sin(a)), y, z + rz * curve(cos(a)))
        drape?.(p, i, a)
        return p
      })
      for (let j = 0; j < sides; ++j) {
        const k = (j + 1) % sides
        if (prev) face(color, prev[j], prev[k], row[k], row[j])
        else if (j > 0 && j + 1 < sides) face(color, row[0], row[k], row[j])
        if (i === sections.length - 1 && j > 0 && j + 1 < sides) face(color, row[0], row[j], row[k])
      }
      prev = row
    }
  }

  function oval(color, x, y, z, rx, ry = rx, rz = rx, sides = 8) {
    const rows = rival ? [-.93, 0, .93] : [-.97, -.55, .08, .64, .98]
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
    geo.setAttribute('color', new THREE.Uint16BufferAttribute(colors, 3, true))
    geo.setAttribute('skinIndex', new THREE.Uint8BufferAttribute(joints, 4))
    geo.setAttribute('skinWeight', new THREE.BufferAttribute(weights, 4))
    geo.setAttribute('surface', new THREE.Int8BufferAttribute(surfaces, 1))
    const mesh = new THREE.SkinnedMesh(geo, skateMaterial())
    mesh.add(...bones)
    mesh.bind(new THREE.Skeleton(bones))
    mesh.boundingSphere = new THREE.Sphere(V(0, .9, 0), 1.4)
    mesh.castShadow = true
    return mesh
  }

  return { joint, loft, box, oval, face, finish, surface: type => { surface = type } }
}

function jersey(kit, team) {
  const { loft, box, oval, face } = kit
  const { cloth, shade, print, trim, rival, skin } = team
  kit.surface(1)
  const drape = (p, i, a) => {
    const folds = .014*sin(a*4 + i*.91) + .006*cos(a*8 - i*.51)
    p.y += (.021*cos(a*3 + i*.36) + .012*sin(a*6 - i*.32)) * (i < 5 ? 1 : .42)
    if (i < 3) p.y += .118 * Math.max(0,-cos(a)) * (1-i*.42)
    p.x += folds*sin(a)
    if (i < 6 || Math.abs(p.x) > .162 || p.z < 0) p.z += cos(a)*folds
  }
  loft([shade, cloth, cloth, cloth, cloth, cloth, cloth, cloth, cloth, cloth], [
    [-.068,.225,.179,.021], [-.056,.228,.181,.021], [-.012,.211,.159,.018],
    [.024,.217,.168,.01], [.053,.196,.141], [.106,.207,.146],
    [.155,.187,.128], [.246,.206,.135,-.005], [.359,.236,.14,-.006],
    [.446,.241,.135], [.515,.102,.096]
  ], 16, .81, .007, drape)
  // Stitched dart and side seams.
  face(shade, V(-.105,.046,.153), V(.01,.058,.157), V(.166,.13,.12))
  for (const s of [-1,1]) {
    box(shade, .199*s, .315, -.069, .043,.253,.034,.029,0,-s*.19)
  }
  kit.surface(0)
  loft([print, trim, skin], [
    [.482,.118,.106], [.51,.111,.1], [.524,.089,.081], [.608,.072,.071]
  ])

  // Follow the curve of the jersey with a paw, varsity numerals or a slash X.
  const back = (x, y, lift) => V(x + .15 * (y - .276), y, .14 - Math.max(0, Math.abs(x) - .059) * .19 + lift)
  if (team.teammate) {
    oval(trim,0,.261,.139,.082,.064,.012)
    for (const x of [-.096,-.034,.034,.096]) {
      oval(trim,x,.397-.58*Math.abs(x),.144,.025,.036,.012,6)
    }
  } else if (!rival) {
    const digit = (x, nine, color, shadow) => {
      const p = (u, v) => back(x + .009 * u + shadow, .284 + .009 * v - shadow, .008 - shadow)
      const ring = (u, v, h, cut) => [
        p(-u + cut, v - h), p(u - cut, v - h), p(u, v - h + cut), p(u, v + h - cut),
        p(u - cut, v + h), p(-u + cut, v + h), p(-u, v + h - cut), p(-u, v - h + cut)
      ]
      for (const s of [-1, 1]) {
        const outer = ring(6.4, s * 5, 6, 1.9), inner = ring(2.2, s * 4.75, 2.45, .35)
        for (let i = 0; i < 8; ++i) {
          if (nine && s === -1 && i >= 5 && i <= 6) continue
          const j = (i + 1) % 8
          face(color, outer[i], outer[j], inner[j], inner[i])
        }
      }
    }
    for (const x of [-.065, .065]) {
      digit(x, x < 0, team.sponsored ? 0xff2135 : 0xffe5af, .005)
      digit(x, x < 0, print, 0)
    }
  } else {
    for (const s of [-1, 1]) {
      const mark = (t, edge) => back(s*t*.11 + edge*.043, .271 + t*.121, s < 0 ? .012 : .006)
      for (let t = -1; t < 1; t += .5) {
        face(s < 0 ? trim : white, mark(t,-1), mark(t,1), mark(t+.5,1), mark(t+.5,-1))
      }
    }
  }

  // Printed chest bands and a paw-print team patch above the numerals.
  const paw = (x, y, z, color) => {
    oval(color, x, y-.013, z, .023, .016, .004)
    for (const dx of [-.027, -.009, .009, .027]) {
      oval(color, x+dx, y+.021 - .55*Math.abs(dx), z, .007, .01, .004, 6)
    }
  }
  box(print,0,.298,-.146,.307,.056,.012,0,0,-.22)
  box(trim,0,.248,-.145,.302,.012,.015,0,0,-.22)
  oval(white,-.087,.40,-.141,.05,.05,.011)
  if ((rival || team.sponsored) && !team.teammate) {
    for (const s of [-1,1]) box(away.print,-.087,.4,-.155,.017,.079,.004,0,0,s*.77)
  } else {
    paw(-.087,.4,-.154,ink)
    if (!team.teammate) paw(0,.437,.138,ink)
  }
}

function head(kit, team) {
  const { loft, oval, box, face } = kit
  const { skin, skinShadow, helmet, hair, trim, rival } = team
  loft(skin, [
    [-.166, .061, .068, -.065], [-.103, .119, .101, -.035],
    [-.008, .14, .139, -.02], [.092, .137, .135, -.005]
  ], 10, .84, .006)
  oval(skinShadow, 0, -.051, -.157, .023, .026, .022)
  box(ink, 0, -.101, -.135, .054, .007, .011, 0, 0, -.092)
  oval(hair, 0, .004, .074, .169, .119, .113)
  for (const s of [-1, 1]) {
    oval(skin, s * .132, -.026, 0, .032, .048, .03)
    oval(white, s * .056, -.024, -.148, .035, .016, .009)
    oval(ink, s * .049, -.023, -.155, .012, .014, .007)
    oval(white, s * .046, -.019, -.161, .004, .004, .003, 5)
    box(hair, s * .06, -.002, -.151, .077, .015, .014, 0, -.16*s, .17*s)
    box(ink, s * .127, -.052, -.067, .017, .155, .021, .54, 0, -.205*s)
    box(ink, s * .137, -.042, .028, .019, .179, .019, -.78, 0, -.34*s)
    box(ink, s * .072, -.149, -.09, .104, .026, .024, 0, -.23*s, .33*s)
    for (let j=0; j<6; j+=rival ? 2 : 1) {
      const theta = j * .365
      const t = rival ? .036 : .047
      oval(hair, s * .141*cos(theta), -.042 + .032*cos(j*4) + .015*j,
        .142*sin(theta) - .039, t, t * 1.34, t, 6)
    }
  }
  if (rival) {
    oval(hair, 0, -.063, .185, .072, .072, .06)
    oval(hair, 0, -.144, .229, .073, .116, .076)
  } else {
    // Sun-streaked bangs in front of the brim, loose curls at the nape.
    for (let j=0; j<6; ++j) {
      const x = -.113 + .043*j
      const z = -.192 + Math.abs(x) * .244
      const y = -.019 + .011*sin(j*1.8)
      loft([hair, j%2 ? 0xb26629 : 0x603124, hair], [
        [y,.004,.007,z-.039,x+.078], [y+.017,.028,.027,z-.022,x+.039],
        [.024,.036,.039,z,x], [.036,.024,.019,z+.025,x-.024]
      ], 5)
      oval(j%2 ? hair : 0x512a22, x, -.058 + .021*sin(j*2), .132 - x*x*2, .051, .066, .067, 6)
    }
  }

  if (!rival) {
    for (let i=0; i<14; ++i) {
      const a = 2.9*(i/13 - .5)
      const x = .146 * sin(a)
      const z = .166 * cos(a)
      const shade = [0x331a13,0x673721,0x8a4721,0x40231a][i%4]
      const y = -.124+.026*sin(8*a)
      loft([shade,hair,hair], [
        [y, .002,.003,z+.131,x*1.36-.036],
        [y+.049,.042,.052,z+.078,x*1.12-.018],
        [-.034,.055,.049,z+.026,x],
        [.018,.053,.053,z,x]
      ], 6)
    }
  }

  kit.surface(2)
  // Flared shell, soft rim, vents and stickers.
  loft([rubber, ink, helmet, helmet, helmet, helmet], [
    [.008, .171, .197], [.024, .19, .216], [.042, .197, .217],
    [.086, .2, .215], [.159, .173, .197], [.212, .113, .142], [.23, .051, .075]
  ], 16, 1, .006)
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
  oval(ink,0,.073,.218,.059,.026,.006)
  oval(trim,0,.073,.223,.048,.016,.004)
  for (let i=0; i<3; ++i) box(white,.023*(i-1),.073,.226,.011,.021,.005,0,0,-.44)
  kit.surface(0)
}

// Wheel sidewalls are separate from the hub so the row of four reads at play distance.
function wheel(kit, z, paint, rival) {
  const { face, box } = kit
  const sides = rival ? 8 : 10
  const ring = (x, r) => Array.from({ length: sides }, (_, i) => {
    const a = i * 2 * PI / sides
    return V(x, -.128 + r * cos(a), z + r * sin(a))
  })
  const left = ring(-.021, .042), right = ring(.021, .042)
  for (let i = 0; i < sides; ++i) {
    const j = (i + 1) % sides
    face(paint, left[i], left[j], right[j], right[i])
  }
  for (const s of [-1, 1]) {
    const rim = s < 0 ? left : right
    const axle = V(s*.023, -.128, z)
    const hub = rival ? null : ring(s*.023, .023)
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
  ], 10, .56, .006)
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
  ], 10, .69, .003)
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
  loft([ink,pants,pants,pants,pants,pants,pants], [
    [-.354,.126,.143], [-.337,.13,.145], [-.271,.126,.141],
    [-.224,.123,.144], [-.189,.134,.146], [-.128,.133,.151],
    [-.041,.136,.154], [.073,.105,.126]
  ], 12, .81, .006, (p, i, a) => {
    const fold = .009*cos(7*a + i*.79) + .003*sin(i*1.7)
    p.x += fold*sin(a)
    p.z += fold*cos(a)
    p.y += .017*sin(a*4 + i*.4)
  })
  // Bellows pockets, flap snaps and subtle woven labels.
  box(ink,.129*s,-.181,.016,.025,.166,.166,.103)
  box(patch,.142*s,-.181,.016,.027,.161,.16,.103)
  box(pants,.151*s,-.178,.016,.019,.151,.131,.103)
  box(ink,.154*s,-.139,.022,.028,.066,.169,.08)
  box(patch,.158*s,-.134,.022,.026,.063,.168,.08)
  for (const end of [-1,1]) box(silver,.173*s,-.142,.025+end*.061,.006,.009,.009)
  box(ink,.082*s,-.11,.133,.102,.038,.024,0,.33*s,.03*s)
  box(patch,.082*s,-.10,.137,.102,.025,.024,0,.33*s,.03*s)
  box(silver,.093*s,-.126,.143,.023,.012,.006,0,.33*s,.03*s)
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
  oval(ink,0,-.008,-.047,.091,.12,.087)
  oval(0x303046,0,-.002,-.09,.08,.097,.058)
  box(rubber,0,-.01,-.146,.052,.018,.009)
  for (const sign of [-1,1]) {
    box(silver,.054*sign,0,-.132,.012,.012,.009)
  }
  const foot = joint('Boot' + s)
  skate(kit,team)

  const arm = joint('Sleeve' + s)
  loft(skin,[[-armLength-.036,.056],[-.214,.066],[-.164,.061]])
  surface(1)
  loft([cloth,print,cloth,print,cloth,cloth,cloth], [
    [-.216,.097,.101], [-.204,.099,.104], [-.187,.101,.106], [-.173,.101,.106],
    [-.16,.096,.101], [-.083,.09,.102], [.019,.103,.11], [.073,.06,.066]
  ], 12, 1, .006, (p,i,a) => {
    const r = .008*sin(a*5+i*.36)
    p.x += r*sin(a)
    p.z += r*cos(a)
    p.y += .008*sin(a*3+i*.21)
  })
  surface(0)
  const lower = joint('Forearm' + s)
  loft([ink,skin,skin,skin,ink], [
    [-forearmLength,.038], [-.235,.043], [-.169,.05], [-.097,.057], [-.068,.054], [.021,.061]
  ], 10, 1, .004)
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
  cloth: 0xffc713, shade: 0xf19412, trim: 0x00b6bd, print: ink, helmet: 0x0daec6,
  skin: 0xea995d, skinShadow: 0xcb7041, hair: 0x40242c, pants: navy, patch: slate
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

export function createSkater(rival = false, sponsored = false, silver = false, alternate = false) {
  let team = home
  if (rival) {
    team = sponsored ? (alternate ? alternateAway : away) : teammates[alternate ? 1 : 0]
  } else if (sponsored) {
    team = { ...home, sponsored, cloth: away.cloth, trim: away.trim, shade: away.shade, print: white }
  }
  const kit = makeKit(rival)
  const torso = kit.joint('Jersey')
  jersey(kit, team)
  const pelvis = kit.joint('Waist')
  kit.loft(team.pants, [[-.118, .096, .09], [-.06, .194, .145], [.012, .181, .141]], 10, .85)
  const skull = kit.joint('Helmet')
  head(kit, team)
  const legs = [-1, 1].map(s => limbSet(kit, { ...team, silverBoots: silver }, s))
  const root = new THREE.Group()
  const body = kit.finish()
  // The bone bind matrices must be identity before adjusting head proportions.
  skull.scale.set(.81,.86,.831)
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
  function pose({ time = 0, phase = 0, speed = 0, steer = 0, air = 0, trick = '', grind = 0,
    style = '', manual = 0, hit = 0, crouch = 0, stumble = 0 } = {}) {
    if (trick !== previous || style !== previousStyle || time < lastTime) {
      change = time > lastTime && time-lastTime < .12 ? lastTime : -1
      for (const { node, at, rotation } of blend) {
        at.copy(node.position)
        rotation.copy(node.quaternion)
      }
    }
    lastTime = time
    previous = trick
    previousStyle = style

    // Exponentially smoothed controls can leave a tiny residual after
    // landing. Skip the unused target solves once it is imperceptible.
    if (air < .001) air = 0
    if (grind < .001) grind = 0
    if (manual < .001) manual = 0
    const active = THREE.MathUtils.smoothstep(speed,0,12)
    steer *= .5 + active*.5
    const carve = Math.abs(steer)
    const stride = active * (1 - carve*.94) * (1 - crouch*.94) * (1 - hit)
    const stroke = sin(phase), recover = cos(phase)
    const sway = stride * stroke
    const breath = sin(3*time)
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
    const twist = mute ? .427 : stale ? -.75 : spin ? .65 : .17
    const lean = mute ? -.65 : stale ? -.24 : tuck ? -.99 : rocket ? -.76 : -.39
    body.rotation.y = (rocket ? .98 : mute ? -.79 : 0) * air
    const hips = torso.position
    hips.set(
      -.157*sway + steer*.181,
      .958 + .009*breath - .146*active - .085*sway*sway - .152*crouch - .076*carve + .031*hit,
      .036 + .06*active + .084*crouch
    )
    if (manual) hips.lerp(offset.set(-.043+.022*balance,.828+.016*breath,.077),manual)
    if (grind) hips.lerp(offset.set((royale ? .107 : 0)+.018*balance,royale ? .577 : makio ? .782 : .692,.059),grind)
    if (air) hips.lerp(offset.set(0,.716,.075),air)
    if (stumble) hips.lerp(offset.set(-.056,.5495,.082),stumble)
    pelvis.position.copy(hips)
    const groundLean = -.183 - .456*active - .346*crouch + .646*hit + .074*sway*sway
    torso.rotation.set(
      mix(free*groundLean - .16*manualWeight + railWeight*railLean + air*lean, -1.33, stumble),
      mix(free*(sway*.421 - .342*steer) + air*twist + railWeight*railTurn + manualWeight*.43, .08, stumble),
      mix(free*(sway*.156 - steer*.514) + air*(stale ? -.27 : mute ? -.084 : .13)
        + railWeight*(railRoll+.078*balance) + manualWeight*(.097*balance - .15*steer), -.68, stumble),
      'ZXY'
    )
    skull.rotation.set(
      mix(-.076 - .053*active - .136*crouch*free + hit*.526 - (tuck ? .73 : .098)*air, -.512, stumble),
      mix(-.508*steer + .085*sway*free + .076*sin(time*1.8) + .27*railTurn*railWeight + twist*.58*air, -.29, stumble),
      mix(.06*sway*free - .232*steer + hit*.27 + .39*railRoll*railWeight, -.375, stumble), 'YXZ'
    )
    skull.position.set(0,.556,-.024).applyQuaternion(torso.quaternion)
      .add(hips).add(offset.set(0,.102,-.019).applyQuaternion(skull.quaternion))

    for (const { s, thigh, shin, foot, arm, lower, hand } of legs) {
      const positive = s > 0
      const drive = s * stroke
      const push = (.5 + drive*.5) ** 2 * stride
      const lift = Math.max(0, -s*recover) ** 2 * stride
      const ankle = foot.position
      // Push out and back on a flat skate, then recover with the toe down.
      ankle.set(
        s * (.144 + .425*push - .083*lift) - .09*sway,
        .17 + .179*lift,
        .018 + drive * .238*stride + s*(.074 - steer*.212) * (1-stride) + .113*lift
      )
      let pitch = -.513*lift, yaw = -s*(.084+.499*push) - .191*steer, roll = s*push*.215-.3*steer
      if (manual) {
        // Pivot the planted boot about its rear wheel. Counter the raised
        // toe with the free leg trailing behind the skater's center of mass.
        pitch = mix(pitch,positive ? -.86 : .61,manual)
        yaw = mix(yaw,positive ? -.31 : 0,manual)
        roll = mix(roll,0,manual)
        if (positive) offset.set(.234,.478+.034*balance,.417)
        else offset.set(-.045,.042+.128*cos(pitch)+.078*sin(pitch),-.104)
        ankle.lerp(offset,manual)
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
        else if (tuck) offset.set(s*.156, -.196, -.248)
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
      start.set(.102*s, 0, 0).add(hips)
      pole.set((.183 + push*.369)*s + .315*steer, .05, -1)
      if (grind) pole.lerp(offset.set(royale ? .96 : -.73*railTurn + s*.22, .12, -.86),grind)
      if (air) pole.lerp(offset.set((mute ? .52 : .37)*s, rocket || tuck || mute ? .98 : .15, -.69),air)
      if (stumble) pole.lerp(offset.set(positive ? .41 : -.16, positive ? .813 : -.914, -.75),stumble)
      bend(thigh, shin, start, ankle, pole, thighLength, shinLength)

      start.set(s*.212, .434, -.003).applyQuaternion(torso.quaternion).add(hips)
      const reach = Math.max(0,drive)*stride
      target.set(
        s*(.123 + .113*stride + .231*carve - .408*reach),
        -.511 + .201*stride*drive*drive + .106*stride + .212*reach + carve*.246 - .144*steer*s,
        -.148 - .48*stride*drive + .108*reach + .335*steer*s
      )
      if (crouch) target.lerp(offset.set(s*.117, -.21, .48),crouch)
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
      pole.set(s*.734, -.318, 1)
      if (mute && positive) pole.lerp(offset.set(1,.25,.36),air)
      bend(arm, lower, start, target, pole, armLength, forearmLength, true)
      hand.position.set(0,-forearmLength,0).applyQuaternion(lower.quaternion).add(lower.position)
      hand.quaternion.copy(lower.quaternion)
      if (mute && positive) hand.quaternion.slerp(foot.quaternion,air)
      if (stumble && positive) hand.quaternion.slerp(wrist.setFromEuler(wristPose.set(1.405,-.56,.15)),stumble)
    }
    if (time - change < .103) {
      const weight = 1 - THREE.MathUtils.smoothstep(time-change,0,.103)
      for (const { node, at, rotation } of blend) {
        node.position.lerp(at,weight)
        node.quaternion.slerp(rotation,weight)
      }
      // Straight interpolation can shorten a forearm during grab-to-spin
      // transitions. Solve again using the blended elbow and knee as poles.
      for (const { s, thigh, shin, foot, arm, lower, hand } of legs) {
        start.set(.102*s,0,0).add(hips)
        pole.subVectors(shin.position,start)
        bend(thigh,shin,start,foot.position,pole,thighLength,shinLength)
        start.set(.212*s,.434,-.003).applyQuaternion(torso.quaternion).add(hips)
        pole.subVectors(lower.position,start)
        bend(arm,lower,start,hand.position,pole,armLength,forearmLength,true)
        hand.position.set(0,-forearmLength,0).applyQuaternion(lower.quaternion).add(lower.position)
      }
    }
  }

  pose()
  return { root, pose }
}
