/**
 * Cheap post-process pass: 4x4 ordered dithering + colour quantisation +
 * vignette. One fullscreen quad at the internal resolution, no composer.
 * This is what gives the flat Lambert shading its PSX banding.
 */

import * as THREE from 'three'

const VERTEX = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`

const FRAGMENT = /* glsl */ `
  uniform sampler2D tDiffuse;
  uniform vec2 uResolution;
  varying vec2 vUv;

  // 2x2 Bayer, reused to build the 4x4 pattern.
  float bayer2(vec2 a) {
    a = floor(a);
    return fract(a.x / 2.0 + a.y * a.y * 0.75);
  }
  float bayer4(vec2 a) {
    return bayer2(0.5 * a) * 0.25 + bayer2(a);
  }

  void main() {
    vec3 col = texture2D(tDiffuse, vUv).rgb;

    // 32 levels per channel with ordered dithering.
    float levels = 32.0;
    float d = (bayer4(gl_FragCoord.xy) - 0.5) * (1.0 / levels);
    col = floor(col * levels + d * levels * 0.5 + 0.5) / levels;

    // Soft vignette, stronger at the edges of a narrow shop.
    vec2 p = vUv - 0.5;
    float vig = smoothstep(0.85, 0.3, length(p) * 1.25);
    col *= mix(0.78, 1.0, vig);

    // Slight warm lift in the shadows so the dark street stays brown, not blue.
    col += vec3(0.012, 0.008, 0.004) * (1.0 - col);

    gl_FragColor = vec4(col, 1.0);
  }
`

export class DitherPass {
  private target: THREE.WebGLRenderTarget
  private scene = new THREE.Scene()
  private camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1)
  private material: THREE.ShaderMaterial

  constructor(width: number, height: number) {
    this.target = new THREE.WebGLRenderTarget(width, height, {
      minFilter: THREE.NearestFilter,
      magFilter: THREE.NearestFilter,
      depthBuffer: true,
      stencilBuffer: false,
    })
    // The scene writes sRGB-encoded colour into the target; the final quad
    // passes it through untouched, so the colours match direct rendering.
    this.target.texture.colorSpace = THREE.SRGBColorSpace

    this.material = new THREE.ShaderMaterial({
      vertexShader: VERTEX,
      fragmentShader: FRAGMENT,
      uniforms: {
        tDiffuse: { value: this.target.texture },
        uResolution: { value: new THREE.Vector2(width, height) },
      },
      depthTest: false,
      depthWrite: false,
    })
    this.scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.material))
  }

  setSize(width: number, height: number): void {
    this.target.setSize(width, height)
    this.material.uniforms.uResolution.value.set(width, height)
  }

  render(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera): void {
    renderer.setRenderTarget(this.target)
    renderer.render(scene, camera)
    renderer.setRenderTarget(null)
    renderer.render(this.scene, this.camera)
  }

  dispose(): void {
    this.target.dispose()
    this.material.dispose()
    this.scene.traverse((obj) => {
      if (obj instanceof THREE.Mesh) obj.geometry.dispose()
    })
  }
}
