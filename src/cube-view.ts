namespace Rubik {
  export const colors = ['#f8fafc', '#ef3344', '#08bc76', '#ffdb19', '#ff8217', '#1874ee'];

  function stickerShape() {
    const path = new THREE.Shape();
    const r = .453, k = .335;
    path.moveTo(-k, -r).lineTo(k, -r).quadraticCurveTo(r, -r, r, -k)
      .lineTo(r, k).quadraticCurveTo(r, r, k, r)
      .lineTo(-k, r).quadraticCurveTo(-r, r, -r, k)
      .lineTo(-r, -k).quadraticCurveTo(-r, -r, -k, -r);
    return new THREE.ShapeGeometry(path, 6);
  }

  export function createView(canvas: HTMLCanvasElement, turn: (move: Move) => void) {
    const { facelets, moveAxis, quarterTurns, layerTurn, rotate } = Rubik;
    const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
    const scene = new THREE.Scene(), pivot = new THREE.Group();
    const camera = new THREE.PerspectiveCamera(32, 1, .1, 250);
    const sun = new THREE.DirectionalLight(0xffffff, 2.1);
    sun.position.set(4, 8, 5);
    const fill = new THREE.DirectionalLight(0xdbeaff, 1.1);
    fill.position.set(-4, 1, -5);
    scene.add(pivot, sun, fill, new THREE.AmbientLight(0xffffff, 1.85));

    const body = new THREE.RoundedBoxGeometry(.987, .987, .987, 3, .078);
    const plastic = new THREE.MeshStandardMaterial({ color: '#151a23', roughness: .39 });
    const pieces: THREE.Mesh[] = [], stickers: THREE.Mesh[] = [], arrows: THREE.Mesh[] = [];
    const shape = stickerShape();
    const materials = colors.map(color => new THREE.MeshStandardMaterial({ color, roughness: .54 }));
    const lightInk = new THREE.MeshStandardMaterial({ color: '#ffffff' });
    const darkInk = new THREE.MeshStandardMaterial({ color: '#112031' });
    const path = new THREE.Shape();
    path.moveTo(0,.29).lineTo(.25,.025).lineTo(.085,.025).lineTo(.085,-.24)
      .lineTo(-.085,-.24).lineTo(-.085,.025).lineTo(-.25,.025).lineTo(0,.29);
    const arrowShape = new THREE.ShapeGeometry(path);
    let n = 3;
    function rebuild(order: number) {
      n = order;
      if (pieces.length) scene.remove(...pieces, ...stickers);
      pieces.length = stickers.length = arrows.length = 0;
      const r = (n - 1) / 2;
      for (let x = -r; x <= r; x++) for (let y = -r; y <= r; y++) for (let z = -r; z <= r; z++) {
        if (Math.max(Math.abs(x), Math.abs(y), Math.abs(z)) < r) continue;
        const piece = new THREE.Mesh(body, plastic);
        piece.position.set(x, y, z);
        pieces.push(piece);
        scene.add(piece);
      }
      facelets(n).forEach(({ pos, normal }, index) => {
        const sticker = new THREE.Mesh(shape, materials[Math.floor(index / (n*n))]!);
        const [x, y, z] = normal;
        sticker.position.set(pos[0] + x * .495, pos[1] + y * .495, pos[2] + z * .495);
        // Match the URFDLB face frames, including the two poles.
        sticker.rotation.set(-y * Math.PI / 2, z < 0 ? Math.PI : x * Math.PI / 2, 0);
        sticker.userData.index = index;
        const arrow = new THREE.Mesh(arrowShape, darkInk);
        arrow.position.z = .003;
        sticker.add(arrow);
        arrows.push(arrow);
        stickers.push(sticker);
        scene.add(sticker);
      });
      zoom = 1;
    }

    let yaw = .62, pitch = .49, zoom = 1;
    function draw() { renderer.render(scene, camera); }
    function orbit() {
      const r = 10.9 * n / 3 / (Math.min(1, camera.aspect) * zoom);
      camera.position.set(r * Math.sin(yaw) * Math.cos(pitch), r * Math.sin(pitch),
        r * Math.cos(yaw) * Math.cos(pitch));
      camera.lookAt(0, 0, 0);
      draw();
    }
    function reset() { yaw = .62; pitch = .49; zoom = 1; orbit(); }
    function resize() {
      const w = canvas.clientWidth, h = canvas.clientHeight;
      if (!w || !h) return;
      renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      orbit();
    }
    new ResizeObserver(resize).observe(canvas);
    resize();
    canvas.addEventListener('webglcontextrestored', resize);

    // Only the temporary parent moves. Recolor fixed slots after each turn
    // so the rendered cube never accumulates floating-point rotations.
    function show(state: State) {
      pivot.rotation.set(0, 0, 0);
      if (pivot.children.length) scene.add(...pivot.children);
      const changed = stickers.length !== state.length;
      if (changed) rebuild(Rubik.orderOf(state));
      const marked = Rubik.directed(state);
      stickers.forEach((mesh, i) => {
        const v = state[i]!, color = v % 6;
        mesh.material = materials[color]!;
        const arrow = arrows[i]!;
        arrow.visible = marked;
        if (marked) {
          arrow.material = color === 5 || color === 1 ? lightInk : darkInk;
          arrow.rotation.z = -Rubik.angle(v) * Math.PI / 2;
        }
      });
      if (changed) orbit(); else draw();
    }
    function animate(move: Move, progress: number) {
      const { axis, layers } = moveAxis(move, n);
      const key = (['x', 'y', 'z'] as const)[axis];
      if (!pivot.children.length) {
        for (const piece of pieces) if (layers.includes(piece.position[key])) pivot.add(piece);
        stickers.forEach((mesh, i) => {
          if (layers.includes(facelets(n)[i]!.pos[axis])) pivot.add(mesh);
        });
      }
      pivot.rotation[key] = quarterTurns(move) * Math.PI / 2 * progress * progress * (3 - 2 * progress);
      draw();
    }

    const ray = new THREE.Raycaster();
    function pick(e: MouseEvent) {
      if (pivot.children.length) return undefined;
      const rect = canvas.getBoundingClientRect();
      ray.setFromCamera(new THREE.Vector2(2 * (e.clientX - rect.left) / rect.width - 1,
        1 - 2 * (e.clientY - rect.top) / rect.height), camera);
      return ray.intersectObjects(stickers, false)[0];
    }
    // Compare the swipe with the two possible positive rotation tangents
    // projected at the actual hit point, including perspective foreshortening.
    function swipe(hit: THREE.Intersection, dx: number, dy: number) {
      const face = facelets(n)[hit.object.userData.index as number]!;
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
        if (!pivot.children.length) swipe(drag.hit, dx, dy);
        drag = undefined;
      } else {
        drag.x = e.clientX; drag.y = e.clientY;
        yaw -= dx * .009;
        pitch = Math.max(-1.56, Math.min(1.56, pitch + dy * .009));
        orbit();
      }
    };
    canvas.onlostpointercapture = e => { if (drag?.id === e.pointerId) drag = undefined; };
    canvas.ondblclick = e => { if (locked || !pick(e)) reset(); };
    canvas.onwheel = e => {
      e.preventDefault();
      zoom = Math.max(.72, Math.min(n > 5 ? 2.5 : 1.48, zoom * Math.exp(-e.deltaY * .001)));
      orbit();
    };
    return { show, animate, reset, lock };
  }
}
