namespace Twisty {
  type WarpMode = 'none' | 'morph' | 'cyl' | 'ball';
  // Radial/cylindrical/spherical maps commute with axis turns and produce
  // pillowed Mastermorphix, Gear Cylinder, and Gear Ball without seam gaps.
  function polyGeometry(
    faces: readonly { verts: readonly Vec3[]; normal: Vec3 }[],
    warp: WarpMode,
    shift: Vec3 = [0, 0, 0],
  ): THREE.BufferGeometry {
    const pos: number[] = [], nrm: number[] = [];
    const { vAdd, vScale, vSub, vLen, vNorm } = Twisty;
    function mapPoint(v: Vec3, n: Vec3): [Vec3, Vec3] {
      if (warp === 'morph') {
        const k = 0.48;
        return [
          vScale(v, 1.7 / Math.sqrt(1 + k * Twisty.vDot(v, v))),
          vNorm(vAdd(n, vScale(v, k * Twisty.vDot(v, n)))),
        ];
      }
      if (warp === 'cyl') {
        const rxz = Math.hypot(v[0], v[2]);
        const s = rxz > 1e-4 ? (1.14 / Math.sqrt(0.32 + 0.68 * (rxz * rxz))) : 1;
        return [[v[0] * s, v[1], v[2] * s], vNorm([n[0] + v[0] * 0.4, n[1], n[2] + v[2] * 0.4])];
      }
      if (warp === 'ball') {
        const r2 = Twisty.vDot(v, v);
        const s = 1.48 / Math.sqrt(0.45 + 0.55 * r2);
        return [vScale(v, s), vNorm(vAdd(n, vScale(v, 0.55 * Twisty.vDot(v, n))))];
      }
      return [v, n];
    }
    function vertex(v: Vec3, n: Vec3) {
      const [mv, mn] = mapPoint(v, n);
      pos.push(mv[0] - shift[0], mv[1] - shift[1], mv[2] - shift[2]);
      nrm.push(...mn);
    }
    const mid = (a: Vec3, b: Vec3) => vScale(vAdd(a, b), 0.5);
    function triangle(a: Vec3, b: Vec3, c: Vec3, normal: Vec3, depth: number) {
      if (!depth) {
        vertex(a, normal);
        vertex(b, normal);
        vertex(c, normal);
        return;
      }
      const ab = mid(a, b), bc = mid(b, c), ca = mid(c, a);
      triangle(a, ab, ca, normal, depth - 1);
      triangle(ab, b, bc, normal, depth - 1);
      triangle(ca, bc, c, normal, depth - 1);
      triangle(ab, bc, ca, normal, depth - 1);
    }
    const subdiv = warp !== 'none';
    for (const { verts, normal } of faces) {
      const a = verts[0]!;
      for (let i = 1; i + 1 < verts.length; i++) {
        const b = verts[i]!, c = verts[i+1]!;
        const span = Math.max(vLen(vSub(a,b)), vLen(vSub(a,c)), vLen(vSub(b,c)));
        triangle(a, b, c, normal, subdiv ? Math.max(0, Math.min(3, Math.ceil(Math.log2(span / 0.14)))) : 0);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
    return geo;
  }

  // Canvas fallback uses the same scene transforms, ray picking and animation.
  function drawProjection(ctx: CanvasRenderingContext2D, camera: THREE.Camera, puzzle: PuzzleAdapter, groups: THREE.Group[]) {
    const { width, height } = ctx.canvas;
    const image = ctx.createImageData(width, height);
    const depth = new Float32Array(width * height).fill(Infinity);
    const colors = puzzle.colors.map(hex => Number.parseInt(hex.slice(1), 16));
    // Average face depth is ambiguous for overlapping cuts. Interpolate
    // projected depth per pixel instead, including the unpainted plastic.
    function triangle(a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, color: number) {
      const bx = b.x-a.x, by = b.y-a.y, cx = c.x-a.x, cy = c.y-a.y;
      const det = bx*cy - by*cx;
      if (det >= 0) return;
      const x0 = Math.max(0, Math.ceil(Math.min(a.x,b.x,c.x)));
      const x1 = Math.min(width-1, Math.floor(Math.max(a.x,b.x,c.x)));
      const y0 = Math.max(0, Math.ceil(Math.min(a.y,b.y,c.y)));
      const y1 = Math.min(height-1, Math.floor(Math.max(a.y,b.y,c.y)));
      for (let y = y0; y <= y1; y++) {
        for (let x = x0; x <= x1; x++) {
          const u = ((x-a.x)*cy - (y-a.y)*cx) / det;
          const v = ((y-a.y)*bx - (x-a.x)*by) / det;
          if (u < 0 || v < 0 || u+v > 1) continue;
          const z = a.z + u*(b.z-a.z) + v*(c.z-a.z);
          const i = y*width+x;
          if (depth[i]! <= z) continue;
          depth[i] = z;
          image.data[4*i] = color >> 16;
          image.data[4*i+1] = (color >> 8) & 255;
          image.data[4*i+2] = color & 255;
          image.data[4*i+3] = 255;
        }
      }
    }
    for (const [id, group] of groups.entries()) {
      const piece = puzzle.pieces[id]!;
      for (const face of [...piece.body, ...piece.stickers]) {
        const points = face.verts.map(v => {
          const p = group.localToWorld(new THREE.Vector3(...v)).project(camera);
          p.x = (1+p.x)*width/2;
          p.y = (1-p.y)*height/2;
          return p;
        });
        const color = 'color' in face ? colors[face.color]! : 0x151a23;
        for (let i = 2; i < points.length; i++) triangle(points[0]!, points[i-1]!, points[i]!, color);
      }
    }
    ctx.putImageData(image, 0, 0);
  }

  export function createTwistyView(canvas: HTMLCanvasElement, onTurn: (move: Move) => void) {
    const { PYRAMINX, vNorm, vScale, vCross, vLen } = Twisty;
    const renderer = canvas.getContext('webgl2', { alpha: true, antialias: true })
      ? new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true }) : undefined;
    const fallback = renderer ? null : canvas.getContext('2d');
    const scene = new THREE.Scene();
    const pivotA = new THREE.Group(), pivotB = new THREE.Group();
    const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 250);
    const sun = new THREE.DirectionalLight(0xffffff, 2.1);
    sun.position.set(4, 8, 5);
    const fill = new THREE.DirectionalLight(0xdbeaff, 1.15);
    fill.position.set(-4, -2, -5);
    scene.add(pivotA, pivotB, sun, fill, new THREE.AmbientLight(0xffffff, 1.85));

    const plastic = new THREE.MeshStandardMaterial({
      color: '#151a23',
      roughness: 0.39,
      polygonOffset: true,
      polygonOffsetFactor: 1,
      polygonOffsetUnits: 1,
    });
    let materials: THREE.MeshStandardMaterial[] = [];
    let geometries: THREE.BufferGeometry[] = [];
    let pieceGroups: THREE.Group[] = [];
    let spinGroups: (THREE.Group | undefined)[] = [];
    let stickerMeshes: THREE.Mesh[] = [];
    let adapter: PuzzleAdapter = PYRAMINX;
    let currentState: State = adapter.solved();
    let locked = false;

    let yaw = 0.58, pitch = 0.46, zoom = 1;

    function draw() {
      if (renderer) renderer.render(scene, camera);
      else if (fallback) {
        scene.updateMatrixWorld(true);
        camera.updateMatrixWorld(true);
        drawProjection(fallback, camera, adapter, pieceGroups);
      }
    }

    function orbit() {
      const r = (fallback && adapter.id === 'mastermorphix' ? 11.4 : adapter.cameraDist) / (Math.min(1, camera.aspect) * zoom);
      camera.near = Math.max(0.2, r - 4.5);
      camera.far = r + 12;
      camera.updateProjectionMatrix();
      camera.position.set(
        r * Math.sin(yaw) * Math.cos(pitch),
        r * Math.sin(pitch),
        r * Math.cos(yaw) * Math.cos(pitch),
      );
      camera.lookAt(0, 0, 0);
      draw();
    }

    function reset() {
      const isPyra = adapter.id === 'pyraminx' || adapter.id.startsWith('pyra');
      const isMorph = adapter.id === 'mastermorphix' || adapter.id.startsWith('morph');
      yaw = isPyra ? 0.93 : isMorph ? 0.75 : 0.62;
      pitch = isPyra ? 0.22 : isMorph ? 0.58 : 0.48;
      zoom = 1;
      orbit();
    }

    function detachPivots() {
      pivotA.quaternion.identity();
      pivotB.quaternion.identity();
      if (pivotA.children.length) scene.add(...pivotA.children);
      if (pivotB.children.length) scene.add(...pivotB.children);
    }

    function clearMeshes() {
      detachPivots();
      if (pieceGroups.length) scene.remove(...pieceGroups);
      for (const g of geometries) g.dispose();
      for (const m of materials) m.dispose();
      geometries = [];
      materials = [];
      pieceGroups = [];
      spinGroups = [];
      stickerMeshes = [];
    }

    function rebuild(nextAdapter: PuzzleAdapter) {
      clearMeshes();
      adapter = nextAdapter;
      const isMirror = adapter.id === 'mirror';
      const isGear = adapter.id === 'gear' || adapter.id === 'gearcyl' || adapter.id === 'gearball';
      materials = adapter.colors.map(color => new THREE.MeshStandardMaterial({
        color,
        roughness: isMirror ? 0.24 : 0.52,
        metalness: isMirror ? 0.56 : 0,
      }));
      const isMorph = adapter.id === 'mastermorphix' || adapter.id.startsWith('morph');
      const warp: WarpMode = !renderer ? 'none'
        : isMorph ? 'morph'
          : adapter.id === 'gearcyl' ? 'cyl'
            : adapter.id === 'gearball' ? 'ball'
              : 'none';
      for (const spec of adapter.pieces) {
        const group = new THREE.Group();
        const shift: Vec3 = isGear ? spec.homeCenter : [0, 0, 0];
        const target = isGear ? new THREE.Group() : group;
        if (isGear) {
          target.position.set(shift[0], shift[1], shift[2]);
          group.add(target);
        }
        const bodyGeo = polyGeometry(spec.body, warp, shift);
        geometries.push(bodyGeo);
        const bodyMesh = new THREE.Mesh(bodyGeo, plastic);
        target.add(bodyMesh);
        for (const st of spec.stickers) {
          const stGeo = polyGeometry([st], warp, shift);
          geometries.push(stGeo);
          const stMesh = new THREE.Mesh(stGeo, materials[st.color]!);
          stMesh.userData.meshId = spec.id;
          target.add(stMesh);
          stickerMeshes.push(stMesh);
        }
        if (isGear) {
          const sl = Twisty.GEAR_SLOTS[spec.id];
          if (sl) {
            const absSum = Math.abs(sl.ix) + Math.abs(sl.iy) + Math.abs(sl.iz);
            if (absSum === 2 && spec.stickers.length >= 2) {
              // Build 6 protruding trapezoidal 3D gear teeth around the edge's shaft axis,
              // aligned to the edge's two outward sticker normals so outward tooth tips carry bright sticker colors!
              const st0 = spec.stickers[0]!, st1 = spec.stickers[1]!;
              const n0 = st0.normal, n1 = st1.normal;
              const shaft = Twisty.vNorm(Twisty.vCross(n0, n1));
              const halfW = 0.30, rIn = 0.20, rOut = 0.352;
              const baseAng = 0.27, tipAng = 0.145;
              const toothBody: { verts: Vec3[]; normal: Vec3 }[] = [];
              const toothCaps: Map<number, { verts: Vec3[]; normal: Vec3 }[]> = new Map();
              const pt = (r: number, ang: number, w: number): Vec3 => [
                shift[0] + shaft[0] * w + (n0[0] * Math.cos(ang) + n1[0] * Math.sin(ang)) * r,
                shift[1] + shaft[1] * w + (n0[1] * Math.cos(ang) + n1[1] * Math.sin(ang)) * r,
                shift[2] + shaft[2] * w + (n0[2] * Math.cos(ang) + n1[2] * Math.sin(ang)) * r,
              ];
              const pushOriented = (
                dst: { verts: Vec3[]; normal: Vec3 }[],
                a: Vec3, b: Vec3, c: Vec3, d: Vec3,
                outRef: Vec3,
              ) => {
                let n = Twisty.vNorm(Twisty.vCross(Twisty.vSub(b, a), Twisty.vSub(c, a)));
                if (Twisty.vDot(n, outRef) < 0) {
                  n = Twisty.vScale(n, -1);
                  dst.push({ verts: [a, d, c, b], normal: n });
                } else {
                  dst.push({ verts: [a, b, c, d], normal: n });
                }
              };
              for (let t = 0; t < 6; t++) {
                // 15° offset places two teeth cleanly facing n0 (-45°, +15°) and two facing n1 (+75°, +135°)
                const a = Math.PI / 12 + t * (Math.PI / 3);
                const radDir: Vec3 = [
                  n0[0] * Math.cos(a) + n1[0] * Math.sin(a),
                  n0[1] * Math.cos(a) + n1[1] * Math.sin(a),
                  n0[2] * Math.cos(a) + n1[2] * Math.sin(a),
                ];
                const tanLow: Vec3 = [
                  -n0[0] * Math.sin(a - baseAng) + n1[0] * Math.cos(a - baseAng),
                  -n0[1] * Math.sin(a - baseAng) + n1[1] * Math.cos(a - baseAng),
                  -n0[2] * Math.sin(a - baseAng) + n1[2] * Math.cos(a - baseAng),
                ];
                const tanHigh: Vec3 = [
                  -n0[0] * Math.sin(a + baseAng) + n1[0] * Math.cos(a + baseAng),
                  -n0[1] * Math.sin(a + baseAng) + n1[1] * Math.cos(a + baseAng),
                  -n0[2] * Math.sin(a + baseAng) + n1[2] * Math.cos(a + baseAng),
                ];
                const p0 = pt(rIn, a - baseAng, -halfW), p1 = pt(rOut, a - tipAng, -halfW);
                const p2 = pt(rOut, a + tipAng, -halfW), p3 = pt(rIn, a + baseAng, -halfW);
                const q0 = pt(rIn, a - baseAng, halfW),  q1 = pt(rOut, a - tipAng, halfW);
                const q2 = pt(rOut, a + tipAng, halfW),  q3 = pt(rIn, a + baseAng, halfW);
                pushOriented(toothBody, p1, q1, q2, p2, radDir);
                pushOriented(toothBody, p0, q0, q1, p1, Twisty.vScale(tanLow, -1));
                pushOriented(toothBody, p2, q2, q3, p3, tanHigh);
                pushOriented(toothBody, p0, p1, p2, p3, Twisty.vScale(shaft, -1));
                pushOriented(toothBody, q0, q1, q2, q3, shaft);

                // Add bright colored sticker cap on outward-facing tooth tips!
                const d0 = Twisty.vDot(radDir, n0), d1 = Twisty.vDot(radDir, n1);
                if (d0 > 0.35 || d1 > 0.35) {
                  const col = d0 >= d1 ? st0.color : st1.color;
                  const capW = halfW - 0.032, capA = tipAng * 0.78, capR = rOut + 0.008;
                  const s0 = pt(capR, a - capA, -capW), s1 = pt(capR, a - capA, capW);
                  const s2 = pt(capR, a + capA, capW),  s3 = pt(capR, a + capA, -capW);
                  let arr = toothCaps.get(col);
                  if (!arr) { arr = []; toothCaps.set(col, arr); }
                  pushOriented(arr, s0, s1, s2, s3, radDir);
                }
              }
              const toothGeo = polyGeometry(toothBody, warp, shift);
              geometries.push(toothGeo);
              const toothMesh = new THREE.Mesh(toothGeo, plastic);
              toothMesh.userData.meshId = spec.id;
              target.add(toothMesh);
              stickerMeshes.push(toothMesh);
              for (const [col, capFaces] of toothCaps) {
                const capGeo = polyGeometry(capFaces, warp, shift);
                geometries.push(capGeo);
                const capMesh = new THREE.Mesh(capGeo, materials[col]!);
                capMesh.userData.meshId = spec.id;
                target.add(capMesh);
                stickerMeshes.push(capMesh);
              }
            } else if (absSum === 1 && spec.stickers[0]) {
              // Iconic X-shaped dark gear cross on each center face (both bars strictly front-facing)
              const st = spec.stickers[0];
              const n = st.normal;
              const uAx: Vec3 = Math.abs(n[0]) < 0.5 ? [1, 0, 0] : [0, 1, 0];
              const vAx: Vec3 = Twisty.vCross(n, uAx);
              const d1 = Twisty.vNorm(Twisty.vAdd(uAx, vAx));
              const d2 = Twisty.vNorm(Twisty.vSub(uAx, vAx));
              const crossFaces: { verts: Vec3[]; normal: Vec3 }[] = [];
              const len = 0.25, wid = 0.055, lift = 0.022;
              for (const [ax, perp] of [[d1, d2], [d2, d1]] as const) {
                const base = Twisty.vAdd(st.center, Twisty.vScale(n, lift));
                const c0 = Twisty.vAdd(base, Twisty.vAdd(Twisty.vScale(ax, -len), Twisty.vScale(perp, -wid)));
                const c1 = Twisty.vAdd(base, Twisty.vAdd(Twisty.vScale(ax, len), Twisty.vScale(perp, -wid)));
                const c2 = Twisty.vAdd(base, Twisty.vAdd(Twisty.vScale(ax, len), Twisty.vScale(perp, wid)));
                const c3 = Twisty.vAdd(base, Twisty.vAdd(Twisty.vScale(ax, -len), Twisty.vScale(perp, wid)));
                const fn = Twisty.vCross(Twisty.vSub(c1, c0), Twisty.vSub(c2, c0));
                crossFaces.push({
                  verts: Twisty.vDot(fn, n) >= 0 ? [c0, c1, c2, c3] : [c0, c3, c2, c1],
                  normal: n,
                });
              }
              const crossGeo = polyGeometry(crossFaces, warp, shift);
              geometries.push(crossGeo);
              target.add(new THREE.Mesh(crossGeo, plastic));
            }
          }
        }
        pieceGroups.push(group);
        spinGroups.push(isGear ? target : undefined);
        scene.add(group);
      }
      reset();
    }

    function show(nextAdapter: PuzzleAdapter, state: State) {
      const changed = nextAdapter.id !== adapter.id || pieceGroups.length !== nextAdapter.pieces.length;
      if (changed) rebuild(nextAdapter);
      else detachPivots();
      currentState = state;
      for (const pose of adapter.poses(state)) {
        const grp = pieceGroups[pose.meshId];
        if (grp) grp.quaternion.set(pose.quat[0], pose.quat[1], pose.quat[2], pose.quat[3]);
        const sg = spinGroups[pose.meshId];
        if (sg) {
          if (pose.spin) sg.quaternion.set(pose.spin[0], pose.spin[1], pose.spin[2], pose.spin[3]);
          else sg.quaternion.identity();
        }
      }
      if (changed) orbit();
      else draw();
    }

    const tmpAxisA = new THREE.Vector3(), tmpAxisB = new THREE.Vector3();
    function animate(move: Move, progress: number) {
      const anim = adapter.animFor(currentState, move);
      if (!pivotA.children.length && anim.movingMeshIds.length) {
        for (const id of anim.movingMeshIds) {
          const grp = pieceGroups[id];
          if (grp) pivotA.add(grp);
        }
        if (anim.extra) {
          for (const id of anim.extra.movingMeshIds) {
            const grp = pieceGroups[id];
            if (grp) pivotB.add(grp);
          }
        }
      }
      const ease = progress * progress * (3 - 2 * progress);
      if (anim.movingMeshIds.length) {
        tmpAxisA.set(anim.axis[0], anim.axis[1], anim.axis[2]).normalize();
        pivotA.quaternion.setFromAxisAngle(tmpAxisA, anim.angle * ease);
      }
      if (anim.extra && anim.extra.movingMeshIds.length) {
        tmpAxisB.set(anim.extra.axis[0], anim.extra.axis[1], anim.extra.axis[2]).normalize();
        pivotB.quaternion.setFromAxisAngle(tmpAxisB, anim.extra.angle * ease);
      }
      draw();
    }

    function resize() {
      const w = canvas.clientWidth, h = canvas.clientHeight;
      if (!w || !h) return;
      const scale = renderer ? Math.min(devicePixelRatio, 2) : Math.min(1, 800 / Math.max(w, h));
      if (renderer) {
        renderer.setPixelRatio(scale);
        renderer.setSize(w, h, false);
      } else {
        canvas.width = w * scale;
        canvas.height = h * scale;
      }
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      orbit();
    }
    new ResizeObserver(resize).observe(canvas);
    resize();
    canvas.addEventListener('webglcontextrestored', resize);

    const ray = new THREE.Raycaster();
    function pick(e: MouseEvent) {
      if (pivotA.children.length || pivotB.children.length) return undefined;
      const rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return undefined;
      ray.setFromCamera(
        new THREE.Vector2(
          (2 * (e.clientX - rect.left)) / rect.width - 1,
          1 - (2 * (e.clientY - rect.top)) / rect.height,
        ),
        camera,
      );
      return ray.intersectObjects(stickerMeshes, false)[0];
    }

    function swipe(hit: THREE.Intersection, dx: number, dy: number) {
      const meshId = hit.object.userData.meshId as number;
      const candidates = adapter.swipeCandidates(currentState, meshId);
      if (!candidates.length) return;
      const p: Vec3 = [hit.point.x, hit.point.y, hit.point.z];
      const from = hit.point.clone().project(camera);
      let best = 0.15;
      let chosen: Move | undefined;
      const dragLen = Math.hypot(dx, dy) || 1;
      const ndx = dx / dragLen, ndy = dy / dragLen;

      for (const cand of candidates) {
        const omega = vScale(vNorm(cand.axis), Math.sign(cand.angle) || 1);
        const vel = vCross(omega, p);
        if (vLen(vel) < 1e-4) continue;
        const step = vScale(vNorm(vel), 0.25);
        const to = new THREE.Vector3(p[0] + step[0], p[1] + step[1], p[2] + step[2]).project(camera);
        const sx = (to.x - from.x) * camera.aspect, sy = from.y - to.y;
        const slen = Math.hypot(sx, sy);
        if (slen < 1e-4) continue;
        const score = (ndx * sx + ndy * sy) / slen;
        if (score > best) {
          best = score;
          chosen = cand.move;
        }
      }
      if (chosen) onTurn(chosen);
    }

    let drag: { id: number; x: number; y: number; hit: THREE.Intersection | undefined } | undefined;
    canvas.onpointerdown = e => {
      if (drag || e.button !== 0) return;
      canvas.setPointerCapture(e.pointerId);
      drag = { id: e.pointerId, x: e.clientX, y: e.clientY, hit: locked ? undefined : pick(e) };
    };
    canvas.onpointermove = e => {
      if (!drag || drag.id !== e.pointerId) return;
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      if (drag.hit) {
        if (Math.hypot(dx, dy) < 12) return;
        if (!pivotA.children.length && !pivotB.children.length) swipe(drag.hit, dx, dy);
        drag = undefined;
      } else {
        drag.x = e.clientX;
        drag.y = e.clientY;
        yaw -= dx * 0.009;
        pitch = Math.max(-1.56, Math.min(1.56, pitch + dy * 0.009));
        orbit();
      }
    };
    canvas.onlostpointercapture = e => { if (drag?.id === e.pointerId) drag = undefined; };
    canvas.ondblclick = e => { if (locked || !pick(e)) reset(); };
    canvas.onwheel = e => {
      e.preventDefault();
      zoom = Math.max(0.72, Math.min(1.65, zoom * Math.exp(-e.deltaY * 0.001)));
      orbit();
    };

    function lock(value: boolean) {
      locked = value;
    }


    return { show, animate, reset, lock };
  }
}
