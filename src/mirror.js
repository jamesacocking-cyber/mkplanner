import * as THREE from 'three';

// Reflections in a flat polished face (the Pangea's steel top frame) for the live view.
// Lit by the room alone, a mirror in a white studio is plain white and reads as plastic. What
// makes it steel is the keycaps standing in it, so the board is drawn once more as seen in the
// face, and the face shows that picture wherever something is reflected and the room elsewhere.
// The room gets soft lighter and darker strips there: a studio's even light has no edges for a
// mirror to show, as any real room has, and in a dark one the strips keep it from going black.
// Photo mode traces its own reflections and has no use for this; there the strips are in the light
// itself (see lighting.js).

const SCALE = 0.5; // the picture's resolution against the view's
const CLEAR = 0.05; // mm above the face where the picture starts

// stands in for what must not be in the picture: draws nothing, but still casts its shadow
const unseen = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });

export class PlanarMirror {
  #target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 });
  #camera = new THREE.PerspectiveCamera();

  mesh = null;
  /** What a white card facing up reflects in the room's light, set by the viewer. */
  white = new THREE.Color();

  #uniforms = {
    mirrorMap: { value: this.#target.texture },
    mirrorWhite: { value: this.white },
    mirrorMatrix: { value: new THREE.Matrix4() }, // world position -> place in the picture
    mirrorNormal: { value: new THREE.Vector3(0, 1, 0) },
  };

  /** Use `mesh`, whose face at height `mesh.userData.mirrorY` is the mirror; null for none. */
  set(mesh) {
    this.mesh = mesh ?? null;
    if (!mesh) return;
    mesh.material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, this.#uniforms);
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nuniform mat4 mirrorMatrix;\nvarying vec4 vMirror;')
        .replace('#include <project_vertex>', '#include <project_vertex>\nvMirror = mirrorMatrix * modelMatrix * vec4( transformed, 1.0 );');
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform sampler2D mirrorMap;\nuniform vec3 mirrorWhite, mirrorNormal;\nvarying vec4 vMirror;')
        .replace('#include <lights_fragment_maps>', `#include <lights_fragment_maps>
          {
            // the strips lie across a ceiling: \`across\` counts them where the reflected ray meets it
            vec3 away = transformDirectionByInverseViewMatrix( reflect( - geometryViewDir, normal ), viewMatrix );
            float across = dot( away.xz / ( abs( away.y ) + 0.35 ), vec2( 14.0, 8.0 ) ) + 1.0;
            float spread = fwidth( across );
            float strip = sin( across ) * exp( - 0.5 * spread * spread );
            radiance = max( radiance * ( 0.72 + 0.36 * strip ), mirrorWhite * ( 0.3 + 0.22 * strip ) );
            // the picture holds for the flat face only, not for its rounded edges
            float level = smoothstep( 0.998, 0.9998, dot( normal, normalize( ( viewMatrix * vec4( mirrorNormal, 0.0 ) ).xyz ) ) );
            vec4 seen = level * texture2D( mirrorMap, vMirror.xy / vMirror.w );
            radiance = radiance * ( 1.0 - seen.a ) + seen.rgb;
          }`);
    };
    mesh.material.customProgramCacheKey = () => 'planar-mirror';
  }

  /** Draw the picture for this view. */
  update(renderer, scene, camera) {
    const { mesh } = this;
    if (!mesh) return;
    mesh.updateWorldMatrix(true, false);
    camera.updateMatrixWorld();
    const normal = new THREE.Vector3(0, 1, 0).transformDirection(mesh.matrixWorld);
    const point = new THREE.Vector3(0, mesh.userData.mirrorY, 0).applyMatrix4(mesh.matrixWorld);
    const plane = new THREE.Plane().setFromNormalAndCoplanarPoint(normal, point);
    const eye = new THREE.Vector3().setFromMatrixPosition(camera.matrixWorld);
    if (plane.distanceToPoint(eye) <= 0) return; // seen from behind

    // the camera mirrored in the face
    const across = (p) => p.addScaledVector(normal, -2 * plane.distanceToPoint(p));
    const turn = new THREE.Matrix4().extractRotation(camera.matrixWorld);
    const ahead = new THREE.Vector3(0, 0, -1).applyMatrix4(turn).add(eye);
    const cam = this.#camera;
    cam.position.copy(across(eye.clone()));
    cam.up.set(0, 1, 0).applyMatrix4(turn).reflect(normal);
    cam.lookAt(across(ahead));
    cam.updateMatrixWorld();
    cam.projectionMatrix.copy(camera.projectionMatrix);
    this.#uniforms.mirrorNormal.value.copy(normal);
    this.#uniforms.mirrorMatrix.value
      .set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1)
      .multiply(cam.projectionMatrix)
      .multiply(cam.matrixWorldInverse);

    // its near plane lies in the face, so nothing below it is drawn (Lengyel's oblique clipping)
    const near = plane.clone().translate(normal.clone().multiplyScalar(CLEAR)).applyMatrix4(cam.matrixWorldInverse);
    const clip = new THREE.Vector4(near.normal.x, near.normal.y, near.normal.z, near.constant);
    const e = cam.projectionMatrix.elements;
    const corner = new THREE.Vector4(
      (Math.sign(clip.x) + e[8]) / e[0], (Math.sign(clip.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14],
    );
    clip.multiplyScalar(2 / clip.dot(corner));
    e[2] = clip.x; e[6] = clip.y; e[10] = clip.z + 1; e[14] = clip.w;
    cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();

    // leave out the face itself and see-through parts, which would need a pass of their own
    const swapped = [];
    scene.traverseVisible((o) => {
      if (o !== mesh && !(o.material?.transmission > 0)) return;
      swapped.push([o, o.material]);
      o.material = unseen;
    });
    const size = renderer.getDrawingBufferSize(new THREE.Vector2()).multiplyScalar(SCALE).ceil();
    this.#target.setSize(size.x, size.y);
    const before = { target: renderer.getRenderTarget(), background: scene.background, alpha: renderer.getClearAlpha(), colour: renderer.getClearColor(new THREE.Color()) };
    scene.background = null;
    renderer.setClearColor(0x000000, 0);
    renderer.setRenderTarget(this.#target);
    renderer.render(scene, cam);
    renderer.setRenderTarget(before.target);
    renderer.setClearColor(before.colour, before.alpha);
    scene.background = before.background;
    for (const [o, material] of swapped) o.material = material;
  }
}
