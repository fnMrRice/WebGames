//! Fast permutation search after restoring square shape. Each byte holds
//! one corner and the edge immediately preceding it in ring order.
use super::*;
use std::hash::{BuildHasherDefault, Hasher};

// These are internal permutation keys. Multiplicative hashing distributes
// the two packed rings across buckets using a single 64-bit operation.
#[derive(Default)]
struct RingHash(u64);

impl Hasher for RingHash {
    fn finish(&self) -> u64 {
        self.0.wrapping_mul(0x9e37_79b9_7f4a_7c15).rotate_left(24)
    }
    fn write_u64(&mut self, key: u64) {
        self.0 = key;
    }
    fn write(&mut self, bytes: &[u8]) {
        for &byte in bytes {
            self.0 = (self.0 << 8) | u64::from(byte);
        }
    }
}

type Table = HashMap<u64, Path, BuildHasherDefault<RingHash>>;

#[derive(Clone, Copy, PartialEq, Eq)]
struct Square(u32, u32);

impl Square {
    fn pack(r: &Rings) -> Self {
        let ring = |s: &[u8]| {
            s.chunks_exact(3).fold(0, |v, p| {
                (v << 8) | (u32::from(p[1]) << 4) | u32::from(p[0])
            })
        };
        Self(ring(&r[..12]), ring(&r[12..]))
    }

    // A simultaneous top/bottom turn costs no slashes. All 16 rotations
    // of these two rings therefore share a single search key.
    fn key(self) -> u64 {
        let canonical = |v: u32| {
            v.min(v.rotate_left(16))
                .min(v.rotate_left(8).min(v.rotate_left(24)))
        };
        (u64::from(canonical(self.0)) << 32) | u64::from(canonical(self.1))
    }

    fn step(self, action: u8) -> Self {
        const EDGES: u32 = 0x0f0f0f0f;
        let shift = |x: u32, bits| (x & !EDGES) | (x.rotate_left(bits) & EDGES);
        let mut a = self.0.rotate_left(u32::from(action & 3) * 8);
        let mut b = self.1.rotate_left(u32::from((action >> 2) & 3) * 8);
        // Offset one row by a single edge, exchange two reversed pairs,
        // then put the edge back on its original side of each corner.
        if action < 16 {
            a = shift(a, 8);
        } else {
            b = shift(b, 8);
        }
        let top = (a & 0xffff) | (b.swap_bytes() << 16);
        let bottom = (b & 0xffff) | (a.swap_bytes() << 16);
        if action < 16 {
            Self(shift(top, 24), bottom)
        } else {
            Self(top, shift(bottom, 24))
        }
    }

    fn turn_to(self, other: Self) -> Move {
        let distance = |a: u32, b| (0..4).find(|i| a.rotate_left(i * 8) == b).unwrap() as i8 * 3;
        Rotate(0, distance(self.0, other.0), -distance(self.1, other.1))
    }
}

fn moves(action: u8) -> [Move; 3] {
    let (u, d) = if action < 16 { (1, 0) } else { (0, -1) };
    [
        Rotate(
            0,
            3 * (action & 3) as i8 + u,
            -3 * ((action >> 2) & 3) as i8 + d,
        ),
        Slash,
        Rotate(0, -u, -d),
    ]
}

#[derive(Clone, Copy)]
struct Path {
    end: Square,
    code: u32,
}

// Four slashes backwards from solved. Pack five bits per step plus a
// leading sentinel so the table owns no separate path allocations.
static BACK: LazyLock<[Table; 2]> = LazyLock::new(|| {
    let root = Path {
        end: Square::pack(&HOME),
        code: 1,
    };
    let mut tables = [Table::default(), Table::default()];
    tables[0].reserve(100_000);
    tables[1].reserve(8_000);
    tables[0].insert(root.end.key(), root);
    let mut queue = vec![root];
    for depth in 1..=4 {
        let mut next = Vec::new();
        for p in queue {
            for a in 0..32 {
                let end = p.end.step(a);
                tables[depth % 2].entry(end.key()).or_insert_with(|| {
                    let result = Path {
                        end,
                        code: (p.code << 5) | u32::from(a),
                    };
                    if depth < 4 {
                        next.push(result);
                    }
                    result
                });
            }
        }
        queue = next;
    }
    tables
});

#[unsafe(no_mangle)]
pub extern "C" fn cube_init_sq1() {
    LazyLock::force(&SHAPES);
    LazyLock::force(&BACK);
}

fn meet(state: Square, back: &Table, depth: usize, path: &mut Vec<Move>, code: u32) -> bool {
    if depth == 0 {
        let Some(p) = back.get(&state.key()) else {
            return false;
        };
        let count = (31 - code.leading_zeros()) / 5;
        for i in (0..count).rev() {
            path.extend(moves(((code >> (5 * i)) & 31) as u8));
        }
        path.push(state.turn_to(p.end));
        let mut code = p.code;
        while code != 1 {
            path.extend(
                moves((code & 31) as u8)
                    .into_iter()
                    .rev()
                    .map(Move::inverse),
            );
            code >>= 5;
        }
        return true;
    }
    for a in 0..32 {
        if meet(
            state.step(a),
            back,
            depth - 1,
            path,
            (code << 5) | u32::from(a),
        ) {
            return true;
        }
    }
    false
}

pub(super) fn solve(rings: Rings, mid: u8) -> Result<Option<Vec<Move>>> {
    let mut roots = Vec::new();
    let mut attempts = Vec::new();
    // The square phase can fix either equator parity. Keep one deep
    // search for each parity, plus inexpensive shallow searches through
    // other first cuts with the same minimum number of shape slashes.
    for parity in 0..=1 {
        let target = mid ^ parity;
        let mut r = rings;
        let direct = restore_shape(&mut r, target)?;
        let cuts = direct.iter().filter(|&&m| m == Slash).count();
        let mut add = |path: Vec<Move>, r: Rings, limit| {
            let index = roots.len();
            for depth in 0..=limit {
                if depth == 0 || depth % 2 == parity as usize {
                    attempts.push((
                        path.len() + 2 * depth,
                        index,
                        depth,
                        (depth + parity as usize) % 2,
                    ));
                }
            }
            roots.push((path, Square::pack(&r)));
        };
        add(direct, r, 4);
        for (turn, mut r) in alignments(&rings) {
            slash(&mut r);
            if !SHAPES
                .get(&shape(&r, target ^ 1))
                .is_some_and(|route| usize::from(route.depth) + 1 == cuts)
            {
                continue;
            }
            let after = restore_shape(&mut r, target ^ 1)?;
            let path = simplified([turn, Slash].into_iter().chain(after), 12);
            add(path, r, 2);
        }
    }
    attempts.sort_unstable();
    for (_, index, depth, table) in attempts {
        let (path, root) = &mut roots[index];
        if meet(*root, &BACK[table], depth, path, 1) {
            let path = std::mem::take(path);
            return Ok(Some(simplified(path, 12)));
        }
    }
    Ok(None)
}
