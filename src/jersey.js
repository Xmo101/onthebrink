import { CanvasTexture, SRGBColorSpace } from 'three'

// The two panels are drawn once per uniform. They share the skater's material
// so logos follow the folds in the jersey without decals or another draw.
export function jerseyPrint(team) {
  if (typeof document === 'undefined') return null
  const panel = document.createElement('canvas')
  panel.width = team.rival ? 512 : 1024
  panel.height = panel.width / 2
  const c = panel.getContext('2d')
  c.scale(panel.height / 512, panel.height / 512)
  const paint = n => '#' + n.toString(16).padStart(6, '0')
  const fabric = paint(team.cloth), trim = paint(team.trim), ink = paint(team.print)
  const cream = '#fff3d5'
  const blades = team.sponsored || (team.rival && !team.teammate)
  c.fillStyle = fabric
  c.fillRect(0, 0, 1024, 512)
  function paw(x, y, r, fill) {
    c.fillStyle = fill
    c.beginPath()
    c.ellipse(x, y + .29*r, .63*r, .47*r, 0, 0, 2*Math.PI)
    for (const f of [-3,-1,1,3]) {
      c.moveTo(x + .26*r*f, y - .12*r)
      c.ellipse(x + .26*r*f, y + r*(Math.abs(f)*.17-.82), .205*r, .29*r, .21*f, 0, 2*Math.PI)
    }
    c.fill()
  }
  const xMark = (x,y,r) => {
    c.save()
    c.translate(x,y)
    c.scale(r/100,r/100)
    c.fillStyle = cream
    c.fill(new Path2D('M-91 -84 L-24 -68 L85 89 L31 78 Z'))
    c.fillStyle = trim
    c.fill(new Path2D('M-125 84 L70 -84 L128 -95 L-48 74 Z'))
    c.restore()
  }
  // Back panel with a double keyline, offset shadow and large cut numerals.
  c.save()
  c.translate(256,207)
  if (team.teammate) paw(0,0,111,trim)
  else if (team.rival) xMark(0,0,137)
  else {
    c.transform(1,0,-.16,1,0,0)
    const nine = 'M-123 -78 L-102 -99 H-28 L-9 -80 V78 L-29 99 H-119 V65 H-51 V18 H-104 L-123 -2 Z M-82 -64 H-51 V-18 H-82 Z'
    const eight = 'M9 -78 L29 -99 H102 L123 -78 V-20 L105 -2 L123 17 V78 L102 99 H29 L9 78 V17 L26 -2 L9 -20 Z M51 -64 H82 V-20 H51 Z M51 16 H82 V64 H51 Z'
    const digits = new Path2D(nine + ' ' + eight)
    c.lineJoin = 'round'
    c.translate(6,7)
    c.lineWidth = 11
    c.fillStyle = c.strokeStyle = blades ? trim : '#b06323'
    c.stroke(digits)
    c.fill(digits,'evenodd')
    c.translate(-6,-7)
    c.lineWidth = 9
    c.strokeStyle = blades ? '#211323' : cream
    c.stroke(digits)
    c.fillStyle = ink
    c.fill(digits,'evenodd')
  }
  c.restore()
  if (blades) xMark(256,64,29)
  else paw(256,64,27,ink)
  // Topstitching, size tab and contrasting side panels.
  for (const x of [256,768]) {
    c.save()
    c.translate(x,0)
    c.strokeStyle = paint(team.shade)
    c.lineWidth = 2
    c.setLineDash([4,2])
    for (const y of [436,441]) {
      c.beginPath()
      c.moveTo(-256,y)
      c.lineTo(256,y)
      c.stroke()
    }
    for (const s of [-1,1]) {
      c.save()
      c.scale(s,1)
      c.fillStyle = paint(team.shade)
      c.fill(new Path2D('M152 0 H256 V512 H142 L185 202 Z'))
      c.fillStyle = ink
      c.fill(new Path2D('M142 0 H256 V90 L189 103 L161 37 Z'))
      c.fillStyle = trim
      c.fill(new Path2D('M188 111 L256 97 V111 L202 122 L162 403 L172 222 Z'))
      c.restore()
    }
    c.restore()
  }
  c.fillStyle = '#152338'
  c.fillRect(336,393,65,34)
  c.fillStyle = cream
  c.fillRect(362,401,31,5)
  c.fillRect(362,410,17,5)
  paw(348,409,9,cream)
  // Diagonal racing band with the team badge over the heart.
  c.translate(768,193)
  c.rotate(-.19)
  c.fillStyle = blades ? '#151428' : ink
  c.fillRect(-209,-29,418,65)
  c.fillStyle = trim
  c.fillRect(-209,43,418,10)
  c.fillStyle = cream
  c.font = 'italic 900 38px sans-serif'
  c.textAlign = 'center'
  c.fillText(blades ? 'X-BLADES' : 'PUP ’N’ SUDS',0,16,235)
  c.fillStyle = blades ? '#301726' : cream
  c.beginPath()
  c.arc(92,-81,37,0,2*Math.PI)
  c.fill()
  if (blades) xMark(92,-81,25)
  else paw(92,-81,26,ink)

  const texture = new CanvasTexture(panel)
  texture.colorSpace = SRGBColorSpace
  texture.anisotropy = 2
  return texture
}
