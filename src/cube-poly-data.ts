// Geometry shared by the 3D puzzle adapters and the Rust worker. These tables
// depend only on the model, never on the current position or scramble.
namespace CubePolyData {
  export function tables() {
    const ids: Twisty.PuzzleId[] = [
      'pyra2', 'pyraminx', 'pyra4', 'pyra5', 'morph2', 'mastermorphix', 'morph4', 'morph5',
      'skewb', 'gear', 'gearcyl', 'gearball', 'mirror', 'megaminx',
    ];
    return Object.fromEntries(ids.map(id => {
      const values = model(id);
      if (!values.length || !values.every(Number.isInteger)) throw Error('Invalid geometry for ' + id);
      return [id, values];
    }));
  }

  function model(id: Twisty.PuzzleId): number[] {
    const { getPuzzle, CUBE_GROUP, TET_GROUP, ICOSA_GROUP, qRot, vDot } = Twisty;
    const p = getPuzzle(id);
    const data: number[] = [];

    // A piece's pose after one clockwise turn depends only on its own pose.
    // Record one row per (generator, rotation); Rust composes the other powers.
    function turns(bases: string, group: Twisty.RotGroup, hideRoll = true) {
      // Off-axis single-sticker pieces (5x5 Pyraminx) occupy three distinct
      // slots on each face. Their roll around the normal still matters.
      const centers = hideRoll ? p.pieces.filter(piece => piece.stickers.length === 1 &&
        Math.abs(vDot(piece.homeCenter, piece.homeCenter) - vDot(piece.homeCenter, piece.stickers[0]!.normal) ** 2) < 1e-7) : [];
      data.push(centers.length);
      for (const piece of centers) {
        const normals = group.quats.map(q => qRot(q, piece.stickers[0]!.normal));
        data.push(piece.id, ...normals.map(n => normals.findIndex(m => vDot(n, m) > 0.999)));
      }
      data.push(bases.length);
      for (const base of bases) {
        const move = { token: base, base, turns: 1 };
        data.push(base.charCodeAt(0));
        for (let r = 0; r < group.quats.length; r++) {
          const pose = new Array<number>(p.pieces.length).fill(r);
          if (p.id.startsWith('gear')) pose.push(...Twisty.GEAR_EDGE_INDICES.map(() => 0));
          data.push(...p.applyMove(pose, move));
        }
      }
    }

    if (id === 'pyraminx' || id === 'pyra2') {
      turns(id === 'pyra2' ? 'ULRB' : 'ULRBulrb', TET_GROUP);
    } else if (id === 'pyra4' || id === 'pyra5') {
      turns(id === 'pyra4' ? 'ulrbULRBwxyz' : 'ulrbULRBwxyzWXYZ', TET_GROUP);
      for (const piece of p.pieces) {
        for (const q of TET_GROUP.quats) {
          const pos = qRot(q, piece.homeCenter);
          data.push(p.pieces.findIndex(s => s.homeCenter.every((x, i) => Math.abs(pos[i]! - x) < 1e-5)));
        }
      }
    } else if (id === 'skewb') {
      const bases = 'RLUBrldf';
      turns(bases, CUBE_GROUP);
      data.push(p.pieces.findIndex(piece => piece.stickers.length === 3 && piece.homeCenter.every(c => c > 0)));
      const axes = Array.from(bases, token => p.animFor(p.solved(), { token }).axis);
      for (const [r, q] of CUBE_GROUP.quats.entries()) {
        data.push(...CUBE_GROUP.mul[CUBE_GROUP.inv[r]!]!);
        for (const axis of axes.slice(0, 4)) {
          const world = qRot(q, axis);
          data.push(axes.findIndex(a => vDot(a, world) > 0.999));
        }
      }
    } else if (id.startsWith('gear')) {
      data.push(...Twisty.GEAR_EDGE_INDICES, Twisty.GEAR_SCRAMBLE_LENGTH);
      turns('RUF', CUBE_GROUP);
    } else if (id === 'megaminx') {
      turns('UFRECLDblrec', ICOSA_GROUP);
      const normals = Twisty.MEGA_NORMALS;
      for (const q of ICOSA_GROUP.quats) {
        for (const normal of normals) {
          const rotated = qRot(q, normal);
          data.push(normals.findIndex(n => vDot(n, rotated) > 0.999));
        }
      }
      // Adjacent face pairs in consistent winding identify oriented stickers.
      for (const width of [2, 3]) {
        for (const piece of p.pieces.filter(s => s.stickers.length === width)) {
          const [x, y, z] = piece.stickers;
          const colors = piece.stickers.map(s => s.color);
          if (z && vDot(Twisty.vCross(x!.normal, y!.normal), z.normal) < 0) colors.reverse();
          data.push(piece.id, ...colors);
        }
      }
    } else if (id === 'mastermorphix' || id === 'mirror' || id.startsWith('morph')) {
      const n = id.startsWith('morph') ? Number(id.slice(5)) : 3;
      if (n === 3) turns('RLUDFBMESxyz', CUBE_GROUP, false);
      const slots = id === 'mirror' ? Twisty.MIRROR_SLOTS : n === 3 ? Twisty.MORPH_SLOTS : Twisty.morphSlotsFor(n);
      const offset = n === 3 ? 0 : (n - 1) / 2;
      const meshes = new Map(slots.map(s => [[s.ix - offset, s.iy - offset, s.iz - offset].join(), s.meshId]));
      const faces = Rubik.facelets(n);
      const key = (pos: Twisty.Vec3, normal: Twisty.Vec3) => pos.map(x => Math.round(x * 2)).join() + '|' + normal.map(Math.round).join();
      const indices = new Map(faces.map(({ pos, normal }, i) => [key(pos, normal), i]));
      // Map every home sticker through all 24 cube rotations. Each destination
      // packs its position and two bits for the direction of its local right axis.
      for (const [i, f] of faces.entries()) {
        data.push(meshes.get(f.pos.join())!);
        const right = Rubik.FACE_FRAMES[Math.floor(i / (n*n))]!.right;
        for (const q of CUBE_GROUP.quats) {
          const dest = indices.get(key(qRot(q, f.pos), qRot(q, f.normal)))!;
          const frame = Rubik.FACE_FRAMES[Math.floor(dest / (n*n))]!;
          const r = qRot(q, right);
          const spin = vDot(r, frame.right) > 0.99 ? 0 : vDot(r, frame.down) > 0.99 ? 1 : vDot(r, frame.right) < -0.99 ? 2 : 3;
          data.push(dest * 4 + spin);
        }
      }
    }
    return data;
  }
}
