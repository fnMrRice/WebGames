namespace Rubik {
  export const colors = ['#f8fafc', '#ef3344', '#08bc76', '#ffdb19', '#ff8217', '#1874ee'];

  // Pointer events often arrive faster than the display refreshes. A turn
  // rendered in the meantime also consumes the latest camera position.
  export function viewport(canvas: HTMLCanvasElement, renderer: THREE.WebGLRenderer | undefined,
    camera: THREE.PerspectiveCamera, position: () => void, render: () => void) {
    let frame = 0, width = 0, height = 0, ratio = 0;
    function draw() {
      if (frame) {
        cancelAnimationFrame(frame);
        frame = 0;
        position();
      }
      render();
    }
    function schedule() {
      if (!frame) frame = requestAnimationFrame(draw);
    }
    function resize() {
      const w = canvas.clientWidth, h = canvas.clientHeight;
      if (!w || !h) return;
      const scale = renderer ? Math.min(devicePixelRatio, 2) : Math.min(1, 800 / Math.max(w, h));
      if (width === w && height === h && ratio === scale) return;
      width = w;
      height = h;
      ratio = scale;
      if (renderer) renderer.setDrawingBufferSize(w, h, scale);
      else {
        canvas.width = Math.floor(w * scale);
        canvas.height = Math.floor(h * scale);
      }
      camera.aspect = w / h;
      position();
      draw();
    }
    new ResizeObserver(resize).observe(canvas);
    resize();
    canvas.addEventListener('webglcontextrestored', () => { width = 0; resize(); });
    return { draw, schedule };
  }

  function stickerShape(curveSegments: number) {
    const path = new THREE.Shape();
    const r = .453, k = .335;
    path.moveTo(-k, -r).lineTo(k, -r).quadraticCurveTo(r, -r, r, -k)
      .lineTo(r, k).quadraticCurveTo(r, r, k, r)
      .lineTo(-k, r).quadraticCurveTo(-r, r, -r, k)
      .lineTo(-r, -k).quadraticCurveTo(-r, -r, -k, -r);
    return new THREE.ShapeGeometry(path, curveSegments);
  }

  export function createView(canvas: HTMLCanvasElement, turn: (move: Move) => void) {
    const { facelets, moveAxis, quarterTurns, layerTurn, rotate } = Rubik;
    const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
    const scene = new THREE.Scene(), pivot = new THREE.Group();
    const camera = new THREE.PerspectiveCamera(32, 1, 1, 250);
    const sun = new THREE.DirectionalLight(0xffffff, 2.0);
    sun.position.set(4, 8, 5);
    const fill = new THREE.DirectionalLight(0xdbeaff, 1.0);
    fill.position.set(-4, 1, -5);
    scene.add(pivot, sun, fill, new THREE.AmbientLight(0xffffff, 1.75));

    // Adaptive LOD geometries keep low-order cubes rounded and high-order cubes lightweight.
    const bodyGeos = [
      new THREE.RoundedBoxGeometry(.984, .984, .984, 2, .078),
      new THREE.RoundedBoxGeometry(.984, .984, .984, 1, .072),
      new THREE.BoxGeometry(.984, .984, .984),
    ];
    const stickerGeos = [
      stickerShape(4),
      stickerShape(2),
      new THREE.PlaneGeometry(.9, .9),
    ];
    const arrowPath = new THREE.Shape();
    arrowPath.moveTo(0, .29).lineTo(.25, .025).lineTo(.085, .025).lineTo(.085, -.24)
      .lineTo(-.085, -.24).lineTo(-.085, .025).lineTo(-.25, .025).lineTo(0, .29);
    const arrowGeo = new THREE.ShapeGeometry(arrowPath);

    // Push plastic slightly back and pull arrows slightly forward to prevent Z-fighting at any order.
    const plastic = new THREE.MeshLambertMaterial({
      color: '#151a23',
      polygonOffset: true,
      polygonOffsetFactor: 1,
      polygonOffsetUnits: 1,
    });
    const stickerMat = new THREE.MeshLambertMaterial({ color: 0xffffff });
    const arrowMat = new THREE.MeshLambertMaterial({
      color: 0xffffff,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });

    const palette = colors.map(c => new THREE.Color(c));
    const lightInk = new THREE.Color('#ffffff');
    const darkInk = new THREE.Color('#112031');
    const arrowRotZ = [0, 1, 2, 3].map(a => new THREE.Matrix4().makeRotationZ(-a * Math.PI / 2));
    const unitScale = new THREE.Vector3(1, 1, 1);
    const tmpPos = new THREE.Vector3();
    const tmpEuler = new THREE.Euler();
    const tmpQuat = new THREE.Quaternion();

    let n = 0;
    let faces: readonly Facelet[] = [];
    let pieceCoords: [number, number, number][] = [];
    let pieceMatrices: THREE.Matrix4[] = [];
    let stickerMatrices: THREE.Matrix4[] = [];
    let arrowBaseMatrices: THREE.Matrix4[] = [];
    let stickerColors: THREE.Color[] = [];
    let arrowMatrices: THREE.Matrix4[] = [];
    let arrowColors: THREE.Color[] = [];
    let marked = false;
    let animating = false;
    let previous: State | undefined;
    const bodyHoles: number[] = [], stickerHoles: number[] = [];

    // Pack moving instances into the pivot. Fill the holes left at the
    // front with stationary instances from the tail. The untouched majority
    // of a 17x17 cube stays in place throughout a narrow turn.
    function partition(total: number, moving: (i: number) => boolean, holes: number[],
      move: (src: number, dest: number) => void, fill: (src: number, dest: number) => void) {
      let count = 0;
      for (let i = 0; i < total; i++) {
        if (moving(i)) {
          holes.push(i);
          move(i, count++);
        }
      }
      let tail = total - 1;
      for (let i = 0; i < holes.length; i++) {
        if (holes[i]! >= total - count) {
          holes.length = i;
          break;
        }
        while (moving(tail)) tail--;
        fill(tail--, holes[i]!);
      }
      return count;
    }

    let staticBodies: THREE.InstancedMesh | undefined;
    let movingBodies: THREE.InstancedMesh | undefined;
    let staticStickers: THREE.InstancedMesh | undefined;
    let movingStickers: THREE.InstancedMesh | undefined;
    let staticArrows: THREE.InstancedMesh | undefined;
    let movingArrows: THREE.InstancedMesh | undefined;

    function disposeMesh(mesh: THREE.InstancedMesh | undefined, parent: THREE.Object3D) {
      if (!mesh) return;
      parent.remove(mesh);
      mesh.dispose();
    }

    function makeInstanced(geo: THREE.BufferGeometry, mat: THREE.Material, capacity: number, initColor?: THREE.Color) {
      const mesh = new THREE.InstancedMesh(geo, mat, capacity);
      mesh.frustumCulled = false;
      if (initColor && capacity > 0) {
        for (let i = 0; i < capacity; i++) mesh.setColorAt(i, initColor);
        if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      }
      return mesh;
    }

    function rebuild(order: number) {
      n = order;
      animating = false;
      previous = undefined;
      bodyHoles.length = stickerHoles.length = 0;
      pivot.rotation.set(0, 0, 0);
      disposeMesh(staticBodies, scene);
      disposeMesh(movingBodies, pivot);
      disposeMesh(staticStickers, scene);
      disposeMesh(movingStickers, pivot);
      disposeMesh(staticArrows, scene);
      disposeMesh(movingArrows, pivot);

      const lod = n <= 5 ? 0 : n <= 9 ? 1 : 2;
      const bodyGeo = bodyGeos[lod]!;
      const stickerGeo = stickerGeos[lod]!;

      pieceCoords = [];
      pieceMatrices = [];
      const r = (n - 1) / 2;
      for (let x = -r; x <= r; x++) for (let y = -r; y <= r; y++) for (let z = -r; z <= r; z++) {
        if (Math.max(Math.abs(x), Math.abs(y), Math.abs(z)) < r) continue;
        pieceCoords.push([x, y, z]);
        pieceMatrices.push(new THREE.Matrix4().makeTranslation(x, y, z));
      }

      faces = facelets(n);
      stickerMatrices = [];
      arrowBaseMatrices = [];
      stickerColors = new Array<THREE.Color>(faces.length);
      arrowMatrices = new Array<THREE.Matrix4>(faces.length);
      arrowColors = new Array<THREE.Color>(faces.length);

      faces.forEach(({ pos, normal }, index) => {
        const [nx, ny, nz] = normal;
        // Match the URFDLB face frames, including the two poles.
        tmpEuler.set(-ny * Math.PI / 2, nz < 0 ? Math.PI : nx * Math.PI / 2, 0);
        tmpQuat.setFromEuler(tmpEuler);

        tmpPos.set(pos[0] + nx * .4975, pos[1] + ny * .4975, pos[2] + nz * .4975);
        stickerMatrices.push(new THREE.Matrix4().compose(tmpPos, tmpQuat, unitScale));

        tmpPos.set(pos[0] + nx * .4995, pos[1] + ny * .4995, pos[2] + nz * .4995);
        arrowBaseMatrices.push(new THREE.Matrix4().compose(tmpPos, tmpQuat, unitScale));
        arrowMatrices[index] = new THREE.Matrix4();
        stickerColors[index] = palette[Math.floor(index / (n * n))]!;
        arrowColors[index] = darkInk;
      });

      const bodyCount = pieceMatrices.length;
      const stickerCount = faces.length;

      staticBodies = makeInstanced(bodyGeo, plastic, bodyCount);
      movingBodies = makeInstanced(bodyGeo, plastic, bodyCount);
      movingBodies.count = 0;
      for (let i = 0; i < bodyCount; i++) staticBodies.setMatrixAt(i, pieceMatrices[i]!);
      staticBodies.instanceMatrix.needsUpdate = true;

      staticStickers = makeInstanced(stickerGeo, stickerMat, stickerCount, palette[0]);
      movingStickers = makeInstanced(stickerGeo, stickerMat, stickerCount, palette[0]);
      movingStickers.count = 0;
      for (let i = 0; i < stickerCount; i++) staticStickers.setMatrixAt(i, stickerMatrices[i]!);
      staticStickers.instanceMatrix.needsUpdate = true;
      staticStickers.computeBoundingSphere();

      staticArrows = makeInstanced(arrowGeo, arrowMat, stickerCount, darkInk);
      movingArrows = makeInstanced(arrowGeo, arrowMat, stickerCount, darkInk);
      staticArrows.visible = false;
      movingArrows.visible = false;
      movingArrows.count = 0;

      scene.add(staticBodies, staticStickers, staticArrows);
      pivot.add(movingBodies, movingStickers, movingArrows);
      zoom = 1;
    }

    let yaw = .62, pitch = .49, zoom = 1;
    const { draw, schedule } = viewport(canvas, renderer, camera, orbit, () => {
      if (n) renderer.render(scene, camera);
    });
    function orbit() {
      const order = n || 3;
      const r = 10.9 * order / 3 / (Math.min(1, camera.aspect) * zoom);
      const radius = order * .9;
      camera.near = Math.max(.2, r - radius * 1.15);
      camera.far = r + radius * 1.25 + 10;
      camera.updateProjectionMatrix();
      camera.position.set(r * Math.sin(yaw) * Math.cos(pitch), r * Math.sin(pitch),
        r * Math.cos(yaw) * Math.cos(pitch));
      camera.lookAt(0, 0, 0);
    }
    function reset() { yaw = .62; pitch = .49; zoom = 1; orbit(); draw(); }

    // Only the temporary pivot moves. Recolor fixed slots after each turn
    // so the rendered cube never accumulates floating-point rotations.
    function show(state: State) {
      pivot.rotation.set(0, 0, 0);
      const changed = faces.length !== state.length;
      if (changed) rebuild(Rubik.orderOf(state));
      else if (animating && staticBodies && movingBodies && staticStickers && movingStickers && movingArrows) {
        animating = false;
        movingBodies.count = 0;
        movingStickers.count = 0;
        movingArrows.count = 0;
        movingArrows.visible = false;
        staticBodies.count = pieceMatrices.length;
        for (const i of bodyHoles) staticBodies.setMatrixAt(i, pieceMatrices[i]!);
        if (bodyHoles.length) staticBodies.instanceMatrix.needsUpdate = true;
        staticStickers.count = stickerMatrices.length;
        for (const i of stickerHoles) staticStickers.setMatrixAt(i, stickerMatrices[i]!);
        if (stickerHoles.length) staticStickers.instanceMatrix.needsUpdate = true;
      }
      marked = Rubik.directed(state);
      if (staticStickers && staticArrows) {
        let hole = 0;
        for (let i = 0; i < state.length; i++) {
          if (stickerHoles[hole] === i) hole++;
          else if (previous?.[i] === state[i]) continue;
          const v = state[i]!, color = v % 6;
          const col = palette[color]!;
          stickerColors[i] = col;
          staticStickers.setColorAt(i, col);
          if (marked) {
            const ink = color === 5 || color === 1 ? lightInk : darkInk;
            arrowColors[i] = ink;
            const mat = arrowMatrices[i]!;
            mat.copy(arrowBaseMatrices[i]!).multiply(arrowRotZ[Rubik.angle(v) & 3]!);
            staticArrows.setMatrixAt(i, mat);
            staticArrows.setColorAt(i, ink);
          }
        }
        if (staticStickers.instanceColor) staticStickers.instanceColor.needsUpdate = true;
        staticArrows.visible = marked;
        if (marked) {
          staticArrows.count = faces.length;
          staticArrows.instanceMatrix.needsUpdate = true;
          if (staticArrows.instanceColor) staticArrows.instanceColor.needsUpdate = true;
        }
      }
      previous = state;
      bodyHoles.length = stickerHoles.length = 0;
      if (changed) orbit();
      draw();
    }

    let rotationKey: 'x' | 'y' | 'z' = 'x', rotationAngle = 0;
    function animate(move: Move, progress: number) {
      if (!staticBodies || !movingBodies || !staticStickers || !movingStickers || !staticArrows || !movingArrows) return;
      if (!animating) {
        const { axis, layers } = moveAxis(move, n);
        rotationKey = (['x', 'y', 'z'] as const)[axis];
        rotationAngle = quarterTurns(move) * Math.PI / 2;
        animating = true;
        const movingLayer = new Set(layers);
        const mb = partition(pieceCoords.length, i => movingLayer.has(pieceCoords[i]![axis]), bodyHoles,
          (i, j) => movingBodies!.setMatrixAt(j, pieceMatrices[i]!),
          (i, j) => staticBodies!.setMatrixAt(j, pieceMatrices[i]!));
        staticBodies.count = pieceCoords.length - mb;
        movingBodies.count = mb;
        if (bodyHoles.length) staticBodies.instanceMatrix.needsUpdate = true;
        movingBodies.instanceMatrix.needsUpdate = true;

        function copySticker(stickers: THREE.InstancedMesh, arrows: THREE.InstancedMesh, i: number, j: number) {
          stickers.setMatrixAt(j, stickerMatrices[i]!);
          stickers.setColorAt(j, stickerColors[i]!);
          if (marked) {
            arrows.setMatrixAt(j, arrowMatrices[i]!);
            arrows.setColorAt(j, arrowColors[i]!);
          }
        }
        const ms = partition(faces.length, i => movingLayer.has(faces[i]!.pos[axis]), stickerHoles,
          (i, j) => copySticker(movingStickers!, movingArrows!, i, j),
          (i, j) => copySticker(staticStickers!, staticArrows!, i, j));
        const ss = faces.length - ms;
        staticStickers.count = ss;
        movingStickers.count = ms;
        if (stickerHoles.length) staticStickers.instanceMatrix.needsUpdate = true;
        movingStickers.instanceMatrix.needsUpdate = true;
        if (staticStickers.instanceColor) staticStickers.instanceColor.needsUpdate = true;
        if (movingStickers.instanceColor) movingStickers.instanceColor.needsUpdate = true;

        staticArrows.visible = marked && ss > 0;
        movingArrows.visible = marked && ms > 0;
        if (marked) {
          staticArrows.count = ss;
          movingArrows.count = ms;
          staticArrows.instanceMatrix.needsUpdate = true;
          movingArrows.instanceMatrix.needsUpdate = true;
          if (staticArrows.instanceColor) staticArrows.instanceColor.needsUpdate = true;
          if (movingArrows.instanceColor) movingArrows.instanceColor.needsUpdate = true;
        }
      }
      pivot.rotation[rotationKey] = rotationAngle * progress * progress * (3 - 2 * progress);
      draw();
    }

    const ray = new THREE.Raycaster();
    const candidate = new THREE.Mesh(stickerGeos[0]!, stickerMat);
    const point = new THREE.Vector3();
    function pick(e: MouseEvent) {
      if (animating || !staticStickers) return undefined;
      const rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return undefined;
      ray.setFromCamera(new THREE.Vector2(2 * (e.clientX - rect.left) / rect.width - 1,
        1 - 2 * (e.clientY - rect.top) / rect.height), camera);
      // Intersect the six face planes, then test just the candidate sticker
      // against its actual rounded geometry (including the gaps between tiles).
      const { origin, direction } = ray.ray;
      const dot = (v: THREE.Vector3, axis: Vec) => v.x * axis[0] + v.y * axis[1] + v.z * axis[2];
      for (const [face, frame] of Rubik.FACE_FRAMES.entries()) {
        const speed = dot(direction, frame.n);
        if (speed >= 0) continue;
        const t = (n / 2 - .0025 - dot(origin, frame.n)) / speed;
        if (t <= 0) continue;
        point.copy(direction).multiplyScalar(t).add(origin);
        const col = Math.floor(dot(point, frame.right) + n / 2);
        const row = Math.floor(dot(point, frame.down) + n / 2);
        if (row < 0 || row >= n || col < 0 || col >= n) continue;
        const instanceId = (face * n + row) * n + col;
        candidate.geometry = staticStickers.geometry;
        candidate.matrixWorld.copy(stickerMatrices[instanceId]!);
        const hit = ray.intersectObjects([candidate], false)[0];
        if (hit) return { ...hit, instanceId };
      }
      return undefined;
    }
    // Compare the swipe with the two possible positive rotation tangents
    // projected at the actual hit point, including perspective foreshortening.
    function swipe(hit: THREE.Intersection, dx: number, dy: number) {
      const face = faces[hit.instanceId!]!;
      const from = hit.point.clone().project(camera);
      let best = 0, move: Move | undefined;
      for (const axis of [0, 1, 2] as const) {
        if (face.normal[axis]) continue;
        const tangent = new THREE.Vector3(...rotate(face.normal, axis, 1));
        const to = hit.point.clone().add(tangent).project(camera);
        const x = (to.x - from.x) * camera.aspect, y = from.y - to.y;
        const score = (dx * x + dy * y) / Math.hypot(x, y);
        if (Math.abs(score) > best) {
          best = Math.abs(score);
          move = layerTurn(axis, face.pos[axis], Math.sign(score), n);
        }
      }
      if (move) turn(move);
    }
    let locked = false;
    function lock(value: boolean) { locked = value; }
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
        if (!animating) swipe(drag.hit, dx, dy);
        drag = undefined;
      } else {
        drag.x = e.clientX; drag.y = e.clientY;
        yaw -= dx * .009;
        pitch = Math.max(-1.56, Math.min(1.56, pitch + dy * .009));
        schedule();
      }
    };
    canvas.onlostpointercapture = e => { if (drag?.id === e.pointerId) drag = undefined; };
    canvas.ondblclick = e => { if (locked || !pick(e)) reset(); };
    canvas.onwheel = e => {
      e.preventDefault();
      zoom = Math.max(.72, Math.min(n > 5 ? 2.5 : 1.48, zoom * Math.exp(-e.deltaY * .001)));
      schedule();
    };
    return { show, animate, reset, lock };
  }
}
