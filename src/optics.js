import * as THREE from 'three'

// One full-screen triangle after the 3D draw. Keep type and controls at their
// native resolution, and only spend extra samples where we find an edge.
const fragmentShader = `
  uniform sampler2D frame;
  uniform vec2 texel;
  uniform vec3 sun;
  varying vec2 uvScreen;
  float luma(vec3 c) { return dot(c, vec3(.27,.61,.12)); }
  vec3 readColor(vec2 p) { return texture2D(frame,p).rgb; }

  vec3 resolveEdge(vec2 p) {
    vec3 middle = readColor(p);
    vec2 stepUV = texel * .72;
    float nw = luma(readColor(p + vec2(-stepUV.x,stepUV.y)));
    float ne = luma(readColor(p + stepUV));
    float sw = luma(readColor(p - stepUV));
    float se = luma(readColor(p + vec2(stepUV.x,-stepUV.y)));
    float m = luma(middle);
    float low = min(m,min(min(nw,ne),min(sw,se)));
    float high = max(m,max(max(nw,ne),max(sw,se)));
    if (high - low < max(.024, high*.20)) return middle;
    vec2 tangent = vec2(sw+se-ne-nw,nw+sw-se-ne);
    float limit = max(.015,(nw+ne+sw+se)*.042);
    tangent = clamp(tangent / (min(abs(tangent.x),abs(tangent.y))+limit),-5.,5.)*texel;
    vec3 inside = (readColor(p-.167*tangent)+readColor(p+.167*tangent))*.5;
    vec3 outside = (readColor(p-.5*tangent)+readColor(p+.5*tangent))*.5;
    vec3 filtered = mix(inside,outside,.42);
    float value = luma(filtered);
    return mix(middle,(value<low || value>high) ? inside : filtered,.85);
  }

  void main() {
    vec2 uv = uvScreen;
    vec3 c = resolveEdge(uv);
    // A warm veil at the position of the sun in the panorama. Gate it on
    // the rendered sky so it disappears when buildings pass in front.
    if (sun.z>0.) {
      vec2 delta = (uv-sun.xy)*vec2(texel.y/texel.x,1.);
      float r2 = dot(delta,delta);
      float open = smoothstep(.48,.92,luma(readColor(sun.xy)));
      c += open * vec3(1.,.53,.21) * (.052/(1.+24.*r2) + .24/(1.+1200.*r2));
    }
    vec2 edge = uv-.5;
    c *= 1.055 - .39*dot(edge,edge);
    // Separate cool dusk shadows from the sunlight without tinting whites.
    float value = luma(c);
    c = mix(vec3(value), c, 1.045);
    c += vec3(-.005,-.002,.004)*(1.-smoothstep(.01,.25,value));
    c = max(c,vec3(.0));
    gl_FragColor = vec4(c,1.);
    #include <colorspace_fragment>
  }
`

export function createOptics(renderer) {
  const size = new THREE.Vector2()
  const texel = new THREE.Vector2(), sun = new THREE.Vector3()
  const target = new THREE.WebGLRenderTarget(1,1,{ colorSpace:THREE.SRGBColorSpace })
  const lens = new THREE.OrthographicCamera(-1,1,1,-1,0,1)
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute([-1,-1,0, 3,-1,0, -1,3,0],3))
  const material = new THREE.ShaderMaterial({
    depthWrite:false,depthTest:false,uniforms:{
      frame:{value:target.texture}, texel:{value:texel}, sun:{value:sun}
    },
    vertexShader:`
      varying vec2 uvScreen;
      void main() {
        uvScreen = position.xy*.5+.5;
        gl_Position = vec4(position,1.);
      }`,
    fragmentShader
  })
  const screen = new THREE.Mesh(geo,material)
  screen.frustumCulled = false
  renderer.info.autoReset = false
  return (scene,camera,r,effects) => {
    renderer.info.reset()
    if (!effects) return renderer.render(scene,camera)
    renderer.getDrawingBufferSize(size)
    target.setSize(size.x,size.y)
    texel.set(1/size.x,1/size.y)
    renderer.setRenderTarget(target)
    renderer.render(scene,camera)
    renderer.setRenderTarget(null)
    sun.z = 0
    if (r.park || r.hill || r.index===0 || r.index===2) {
      const height = r.hill ? (r.base || 0)+1.5 : r.park ? -4.57 : -6.6
      sun.set((r.hill ? 0 : r.x)-129.8,height+15.2,-r.d-218.3).project(camera)
      sun.z = Number(Math.abs(sun.x)<1 && Math.abs(sun.y)<1 && sun.z<1 && sun.z>0)
      sun.x = .5+sun.x*.5
      sun.y = .5+sun.y*.5
    }
    renderer.render(screen,lens)
  }
}
