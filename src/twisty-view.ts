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
        // Adjacent gear sectors must share the same samples along their
        // radial seams, otherwise the curved projection opens pinholes.
        const depth = warp === 'ball' || warp === 'cyl' ? 1
          : subdiv ? Math.max(0, Math.min(3, Math.ceil(Math.log2(span / 0.14)))) : 0;
        triangle(a, b, c, normal, depth);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
    return geo;
  }

  // Fold the six-tooth outline along the cube edge. Each color occupies
  // one continuous plane parallel to its cube face, including all three tips.
  function gearWheel(piece: PieceMeshSpec): PieceMeshSpec {
    const { vNorm, vSub, vCross, vAdd, vScale } = Twisty;
    const { homeCenter, stickers } = piece;
    const axis = vNorm(homeCenter);
    const ridge = vAdd(homeCenter, vScale(axis, 0.484));
    const back = vAdd(homeCenter, vScale(axis, -0.21));
    const body: PolyFace[] = [], caps: StickerSpec[] = [];
    const half = 0.21 / Math.sqrt(3);
    const tooth: GearPoint[] = [
      [0.21, -half], [0.224, -0.1], [0.33, -0.087], [0.37, -0.069],
      [0.38, -0.045], [0.38, 0.045], [0.37, 0.069], [0.33, 0.087], [0.224, 0.1],
    ];
    const outline: GearPoint[] = [];
    for (const angle of [-Math.PI / 3, 0, Math.PI / 3]) {
      for (const [r, t] of tooth) {
        outline.push([r * Math.cos(angle) - t * Math.sin(angle),
          r * Math.sin(angle) + t * Math.cos(angle)]);
      }
    }
    outline.push([0, 2 * half]);
    for (const { normal, color } of stickers) {
      const u = vNorm(vSub(normal, vScale(axis, Math.SQRT1_2)));
      const v = vCross(axis, u);
      const across = vSub(u, axis);
      const hub = vAdd(ridge, vScale(across, 0.015));
      const ink = vAdd(hub, vScale(normal, 0.006));
      const top = outline.map(([x, y]) => vAdd(ridge, vAdd(vScale(across, x), vScale(v, y))));
      const base = outline.map(([x, y]) => vAdd(back, vAdd(vScale(u, x), vScale(v, y))));
      const paint = outline.map(([x, y]) => vAdd(ink, vAdd(vScale(across, x * 0.9), vScale(v, y * 0.92))));
      for (let i = 1; i < top.length; i++) {
        const a = top[i-1]!, b = top[i]!, c = base[i-1]!, d = base[i]!;
        body.push({ verts: [ridge, a, b], normal, tag: -1 });
        body.push({ verts: [back, d, c], normal: vScale(axis, -1), tag: -1 });
        body.push({ verts: [a, c, d, b], normal: vNorm(vCross(vSub(c, a), vSub(b, a))), tag: -1 });
        const p = paint[i-1]!, q = paint[i]!;
        caps.push({ verts: [ink, p, q], normal, color, center: vScale(vAdd(ink, vAdd(p, q)), 1 / 3) });
      }
    }
    return { id: piece.id, homeCenter, body, stickers: caps };
  }

  type GearPoint = readonly [number, number];

  // One side of the corner, from the outer tip through the socket to the
  // tooth next to the center. Reflect it to meet the other edge wheel.
  const cornerSide: GearPoint[] = [
    [0.304, 0.304], [-0.178, 0.304], [-0.197, 0.273], [-0.186, 0.222],
    [-0.131, 0.181], [-0.119, 0.125], [-0.14, 0.06], [-0.202, 0.017],
    [-0.31, -0.01], [-0.424, -0.078], [-0.438, -0.144], [-0.41, -0.187],
    [-0.31, -0.21], [-0.205, -0.205],
  ];
  const cornerRim = cornerSide.concat(cornerSide.slice(1, -1).reverse().map(([x, y]) => [y, x] as const));
  const centerRim: GearPoint[] = Array.from({ length: 64 }, (_, i) => {
    const a = i * Math.PI / 32;
    const r = 0.09 + 0.29 * Math.abs(Math.sin(2 * a)) ** 2.8;
    return [r * Math.cos(a), r * Math.sin(a)];
  });

  function gearMesh(piece: PieceMeshSpec): PieceMeshSpec {
    if (piece.stickers.length === 2) return gearWheel(piece);
    const { vAdd, vScale, vCross, vDot, vSub, vNorm } = Twisty;
    const corner = piece.stickers.length === 3;
    const rim = corner ? cornerRim : centerRim;
    const body: PolyFace[] = [], stickers: StickerSpec[] = [];
    function side(a: Vec3, b: Vec3, c: Vec3, d: Vec3) {
      const normal = vNorm(vCross(vSub(b, a), vSub(c, a)));
      body.push({ verts: [a, b, c, d], normal, tag: -1 });
    }
    for (const { normal, color, center } of piece.stickers) {
      // Orient both positive axes toward the outside corner on every face.
      let u: Vec3 = normal[0] === 0 ? [1, 0, 0] : [0, 1, 0];
      let v = vCross(normal, u);
      if (corner) {
        if (vDot(u, center) < 0) u = vScale(u, -1);
        if (vDot(v, center) < 0) v = vScale(v, -1);
        if (vDot(vCross(u, v), normal) < 0) [u, v] = [v, u];
      }
      const point = (x: number, y: number, z: number) =>
        vAdd(center, vAdd(vAdd(vScale(u, x), vScale(v, y)), vScale(normal, z)));
      // The offset fan origin keeps all triangles inside the concave socket.
      const offset = corner ? 0.08 : 0;
      const hub = point(offset, offset, 0.018);
      const top = rim.map(([x, y]) => point(x, y, 0.018));
      // Build a closed tooth profile instead of leaving a box behind the paint.
      // The three corner faces meet along their outer edges. Center teeth
      // taper to a round shaft, leaving clearance between the lobes.
      const outer = cornerSide[0]![0];
      const depth = vDot(vSub(center, piece.homeCenter), normal);
      const lip = rim.map(([x, y]) => {
        const scale = corner ? depth / outer : 1 + 0.044 / Math.hypot(x, y);
        return point(x * scale, y * scale, 0);
      });
      const shoulder = lip.map(p => corner
        ? vAdd(piece.homeCenter, vScale(vSub(p, piece.homeCenter), 0.72))
        : vSub(p, vScale(normal, 0.19)));
      const root = corner ? vScale(piece.homeCenter, 0.67) : point(0, 0, -0.67);
      const shaft = corner ? [] : rim.map(([x, y]) => {
        const scale = 0.135 / Math.hypot(x, y);
        return point(x * scale, y * scale, -0.67);
      });
      for (let i = 0; i < rim.length; i++) {
        const j = (i + 1) % rim.length;
        const a = top[i]!, b = top[j]!, c = lip[i]!, d = lip[j]!;
        stickers.push({ verts: [hub, a, b], normal, color, center: vScale(vAdd(hub, vAdd(a, b)), 1 / 3) });
        side(a, c, d, b);
        const e = shoulder[i]!, f = shoulder[j]!;
        // Adjacent panels already meet here. Avoid internal walls at the seam.
        if (corner && rim[i]!.some((x, k) => x === outer && rim[j]![k] === outer)) continue;
        side(c, e, f, d);
        if (corner) {
          body.push({ verts: [e, root, f], normal: vNorm(vCross(vSub(root, e), vSub(f, e))), tag: -1 });
        } else {
          side(e, shaft[i]!, shaft[j]!, f);
          body.push({ verts: [root, shaft[j]!, shaft[i]!], normal: vScale(normal, -1), tag: -1 });
        }
      }
    }
    return { ...piece, body, stickers };
  }

  // Canvas fallback uses the same scene transforms, ray picking and animation.
  function drawProjection(ctx: CanvasRenderingContext2D, camera: THREE.Camera, puzzle: PuzzleAdapter, pieces: readonly PieceMeshSpec[], groups: THREE.Group[], spins: (THREE.Group | undefined)[], image: ImageData, depth: Float32Array) {
    const { width, height } = ctx.canvas;
    image.data.fill(0);
    depth.fill(Infinity);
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
    const points: THREE.Vector3[] = [];
    for (const [id, group] of groups.entries()) {
      const piece = pieces[id]!;
      const spin = spins[id];
      const transform = (spin ?? group).matrixWorld;
      for (const face of [...piece.body, ...piece.stickers]) {
        for (let i = 0; i < face.verts.length; i++) {
          const p = points[i] ??= new THREE.Vector3();
          p.set(...face.verts[i]!);
          if (spin) {
            p.x -= piece.homeCenter[0];
            p.y -= piece.homeCenter[1];
            p.z -= piece.homeCenter[2];
          }
          p.applyMatrix4(transform).project(camera);
          p.x = (1+p.x)*width/2;
          p.y = (1-p.y)*height/2;
        }
        const color = 'color' in face ? colors[face.color]! : 0x151a23;
        for (let i = 2; i < face.verts.length; i++) triangle(points[0]!, points[i-1]!, points[i]!, color);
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
    // These groups are transform sources for the two batches, not visible
    // meshes. Keep them out of the renderer's per-frame scene traversal.
    const rest = new THREE.Group(), pivotA = new THREE.Group(), pivotB = new THREE.Group();
    const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 250);
    const sun = new THREE.DirectionalLight(0xffffff, 2.1);
    sun.position.set(4, 8, 5);
    const fill = new THREE.DirectionalLight(0xdbeaff, 1.15);
    fill.position.set(-4, -2, -5);
    scene.add(sun, fill, new THREE.AmbientLight(0xffffff, 1.85));

    const plastic = new THREE.MeshStandardMaterial({
      color: '#151a23',
      roughness: 0.39,
      polygonOffset: true,
      polygonOffsetFactor: 1,
      polygonOffsetUnits: 1,
    });
    let paint: THREE.MeshStandardMaterial | undefined;
    type Part = { geometry: THREE.BufferGeometry; id: number; color?: THREE.Color };
    const batches: THREE.BatchedMesh[] = [];
    const instances: { mesh: THREE.BatchedMesh; index: number }[][] = [];
    let image: ImageData | undefined, depth = new Float32Array(0);
    let anim: AnimSpec | undefined;
    let poses: readonly PiecePose[] = [];
    let meshes: readonly PieceMeshSpec[] = [];
    let pieceGroups: THREE.Group[] = [];
    let spinGroups: (THREE.Group | undefined)[] = [];
    let stickerMeshes: THREE.Mesh[] = [];
    let adapter: PuzzleAdapter = PYRAMINX;
    let currentState: State = adapter.solved();
    let locked = false;

    let yaw = 0.58, pitch = 0.46, zoom = 1;

    function render() {
      if (!meshes.length) return;
      if (renderer) renderer.render(scene, camera);
      else if (fallback) {
        camera.updateMatrixWorld(true);
        if (!image || image.width !== canvas.width || image.height !== canvas.height) {
          image = fallback.createImageData(canvas.width, canvas.height);
          depth = new Float32Array(canvas.width * canvas.height);
        }
        drawProjection(fallback, camera, adapter, meshes, pieceGroups, spinGroups, image, depth);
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
    }

    const { draw, schedule } = Rubik.viewport(canvas, renderer, camera, orbit, render);
    function resetCamera() {
      const isPyra = adapter.id === 'pyraminx' || adapter.id.startsWith('pyra');
      const isMorph = adapter.id === 'mastermorphix' || adapter.id.startsWith('morph');
      yaw = isPyra ? 0.93 : isMorph ? 0.75 : 0.62;
      pitch = isPyra ? 0.22 : isMorph ? 0.58 : 0.48;
      zoom = 1;
      orbit();
    }

    function reset() { resetCamera(); draw(); }

    // Group all plastic and all paint into two batches. Instance transforms
    // follow the existing piece pivots, including independently spinning gears.
    function batch(parts: Part[], material: THREE.Material, pickable: boolean) {
      if (!parts.length) return;
      const vertices = parts.reduce((sum, p) => sum + p.geometry.getAttribute('position').count, 0);
      const mesh = new THREE.BatchedMesh(parts.length, vertices, 0, material);
      mesh.frustumCulled = mesh.perObjectFrustumCulled = mesh.sortObjects = false;
      const ids: number[] = [];
      for (const part of parts) {
        const index = mesh.addInstance(mesh.addGeometry(part.geometry));
        ids[index] = part.id;
        (instances[part.id] ??= []).push({ mesh, index });
        if (part.color) mesh.setColorAt(index, part.color);
        part.geometry.dispose();
      }
      mesh.userData.ids = ids;
      batches.push(mesh);
      if (pickable) stickerMeshes.push(mesh);
      scene.add(mesh);
    }

    function updatePiece(id: number) {
      const world = (spinGroups[id] ?? pieceGroups[id]!).matrixWorld;
      for (const { mesh, index } of instances[id] ?? []) mesh.setMatrixAt(index, world);
    }

    function updatePivot(pivot: THREE.Group, ids: readonly number[]) {
      pivot.updateMatrixWorld(true);
      for (const id of ids) updatePiece(id);
    }

    function detachPivots() {
      anim = undefined;
      pivotA.quaternion.identity();
      pivotB.quaternion.identity();
      if (pivotA.children.length) rest.add(...pivotA.children);
      if (pivotB.children.length) rest.add(...pivotB.children);
    }

    function clearMeshes() {
      detachPivots();
      if (pieceGroups.length) rest.remove(...pieceGroups);
      for (const mesh of batches) {
        scene.remove(mesh);
        mesh.dispose();
      }
      batches.length = 0;
      instances.length = 0;
      paint?.dispose();
      pieceGroups = [];
      spinGroups = [];
      stickerMeshes = [];
    }

    function rebuild(nextAdapter: PuzzleAdapter) {
      clearMeshes();
      adapter = nextAdapter;
      const isMirror = adapter.id === 'mirror';
      const isGear = adapter.id === 'gear' || adapter.id === 'gearcyl' || adapter.id === 'gearball';
      const palette = adapter.colors.map(color => new THREE.Color(color));
      const bodies: Part[] = [], stickers: Part[] = [];
      paint = new THREE.MeshStandardMaterial({
        roughness: isMirror ? 0.24 : 0.52,
        metalness: isMirror ? 0.56 : 0,
      });
      const isMorph = adapter.id === 'mastermorphix' || adapter.id.startsWith('morph');
      const warp: WarpMode = !renderer ? 'none'
        : isMorph ? 'morph'
          : adapter.id === 'gearcyl' ? 'cyl'
            : adapter.id === 'gearball' ? 'ball'
              : 'none';
      meshes = isGear
        ? adapter.pieces.map(gearMesh)
        : adapter.pieces;
      for (const spec of meshes) {
        const group = new THREE.Group();
        const shift: Vec3 = isGear ? spec.homeCenter : [0, 0, 0];
        const target = isGear ? new THREE.Group() : group;
        if (isGear) {
          target.position.set(shift[0], shift[1], shift[2]);
          group.add(target);
        }
        if (spec.body.length && (renderer || isGear)) {
          bodies.push({ geometry: polyGeometry(spec.body, warp, shift), id: spec.id });
        }
        const byColor = new Map<number, StickerSpec[]>();
        for (const st of spec.stickers) {
          const faces = byColor.get(st.color);
          if (faces) faces.push(st);
          else byColor.set(st.color, [st]);
        }
        for (const [color, faces] of byColor) {
          stickers.push({ geometry: polyGeometry(faces, warp, shift), id: spec.id, color: palette[color]! });
        }
        pieceGroups.push(group);
        spinGroups.push(isGear ? target : undefined);
        rest.add(group);
      }
      batch(bodies, plastic, isGear);
      batch(stickers, paint, true);
      resetCamera();
    }

    function show(nextAdapter: PuzzleAdapter, state: State) {
      const changed = nextAdapter.id !== adapter.id || pieceGroups.length !== nextAdapter.pieces.length;
      if (changed) rebuild(nextAdapter);
      else detachPivots();
      currentState = state;
      poses = adapter.poses(state);
      for (const pose of poses) {
        const grp = pieceGroups[pose.meshId];
        if (grp) grp.quaternion.set(pose.quat[0], pose.quat[1], pose.quat[2], pose.quat[3]);
        const sg = spinGroups[pose.meshId];
        if (sg) {
          if (pose.spin) sg.quaternion.set(pose.spin[0], pose.spin[1], pose.spin[2], pose.spin[3]);
          else sg.quaternion.identity();
        }
      }
      rest.updateMatrixWorld(true);
      for (const pose of poses) updatePiece(pose.meshId);
      draw();
    }

    const tmpAxisA = new THREE.Vector3(), tmpAxisB = new THREE.Vector3();
    function animate(move: Move, progress: number) {
      if (!anim) {
        anim = adapter.animFor(currentState, move);
        tmpAxisA.set(...anim.axis).normalize();
        if (anim.extra) tmpAxisB.set(...anim.extra.axis).normalize();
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
        pivotA.quaternion.setFromAxisAngle(tmpAxisA, anim.angle * ease);
      }
      if (anim.extra && anim.extra.movingMeshIds.length) {
        pivotB.quaternion.setFromAxisAngle(tmpAxisB, anim.extra.angle * ease);
      }
      if (anim.spins?.length) {
        for (const { meshId, axis, angle } of anim.spins) {
          const group = spinGroups[meshId];
          if (!group) continue;
          const start = poses[meshId]?.spin;
          const delta = Twisty.qFromAxisAngle(axis, angle * ease);
          group.quaternion.set(...(start ? Twisty.qMul(start, delta) : delta));
        }
      }
      updatePivot(pivotA, anim.movingMeshIds);
      if (anim.extra) updatePivot(pivotB, anim.extra.movingMeshIds);
      draw();
    }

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
      const meshId = (hit.object.userData.ids as number[])[hit.batchId!]!;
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
        schedule();
      }
    };
    canvas.onlostpointercapture = e => { if (drag?.id === e.pointerId) drag = undefined; };
    canvas.ondblclick = e => { if (locked || !pick(e)) reset(); };
    canvas.onwheel = e => {
      e.preventDefault();
      zoom = Math.max(0.72, Math.min(1.65, zoom * Math.exp(-e.deltaY * 0.001)));
      schedule();
    };

    function lock(value: boolean) {
      locked = value;
    }


    return { show, animate, reset, lock };
  }
}
