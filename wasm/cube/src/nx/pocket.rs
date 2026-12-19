//! Solve the corners of an even cube directly. With DLB fixed, U/R/F
//! generate all 7! permutations and 3^6 independent twist coordinates.
//! Two small distance tables guide iterative deepening without initializing
//! the 3×3 edge solver.

use super::model::{CORNERS, Geometry, Turn};
use std::sync::LazyLock;

const SLOTS: [usize; 7] = [0, 1, 2, 3, 4, 5, 7];
const FACES: &[u8; 3] = b"URF";
type Coordinate = [u8; 7];

struct TurnMap {
    source: [usize; 7],
    twist: Coordinate,
}

impl TurnMap {
    fn new(geo: &Geometry, face: u8) -> Self {
        let p = geo.perm(Turn::new(face, 1));
        let mut source = [0; 7];
        let mut twist = [0; 7];
        for (i, slot) in SLOTS.into_iter().enumerate() {
            let sticker = p.dest[CORNERS[slot][0]];
            for (dest, other) in SLOTS.into_iter().enumerate() {
                if let Some(k) = CORNERS[other].iter().position(|&s| s == sticker) {
                    source[dest] = i;
                    twist[dest] = k as u8;
                    break;
                }
            }
        }
        Self { source, twist }
    }
}

fn permutation(p: Coordinate) -> usize {
    let mut free = 127u8;
    let mut rank = 0;
    for (i, x) in p.into_iter().enumerate() {
        let bit = 1 << x;
        rank = rank * (7 - i) + (free & (bit - 1)).count_ones() as usize;
        free ^= bit;
    }
    rank
}

fn orientation(t: Coordinate) -> usize {
    t[..6].iter().fold(0, |a, &x| a * 3 + x as usize)
}

struct Table {
    next: Vec<[u16; 9]>,
    distance: Vec<u8>,
}

impl Table {
    fn build(
        size: usize,
        start: Coordinate,
        turns: &[TurnMap; 3],
        rank: impl Fn(Coordinate) -> usize,
        apply: impl Fn(&TurnMap, Coordinate) -> Coordinate,
    ) -> Self {
        let mut next = vec![[0; 9]; size];
        let mut distance = vec![u8::MAX; size];
        distance[0] = 0;
        let mut queue = Vec::with_capacity(size);
        queue.push((0, start));
        let mut head = 0;
        while head < queue.len() {
            let (idx, current) = queue[head];
            head += 1;
            for (axis, turn) in turns.iter().enumerate() {
                let mut state = current;
                for q in 0..3 {
                    state = apply(turn, state);
                    let child = rank(state);
                    next[idx][axis * 3 + q] = child as u16;
                    if distance[child] == u8::MAX {
                        distance[child] = distance[idx] + 1;
                        queue.push((child, state));
                    }
                }
            }
        }
        debug_assert_eq!(queue.len(), size);
        Self { next, distance }
    }
}

struct Tables {
    perm: Table,
    twist: Table,
}

static TABLES: LazyLock<Tables> = LazyLock::new(|| {
    let geo = Geometry::cached(3);
    let turns = FACES.map(|face| TurnMap::new(&geo, face));
    let perm = Table::build(5040, [0, 1, 2, 3, 4, 5, 6], &turns, permutation, |t, p| {
        t.source.map(|i| p[i])
    });
    let twist = Table::build(729, [0; 7], &turns, orientation, |t, p| {
        std::array::from_fn(|i| (p[t.source[i]] + t.twist[i]) % 3)
    });
    Tables { perm, twist }
});

impl Tables {
    fn bound(&self, p: usize, t: usize) -> u8 {
        self.perm.distance[p].max(self.twist.distance[t])
    }

    fn search(&self, p: usize, t: usize, last: usize, left: u8, path: &mut Vec<Turn>) -> bool {
        if left == 0 {
            return p == 0 && t == 0;
        }
        let row = &self.perm.next[p];
        let twists = &self.twist.next[t];
        for (axis, &face) in FACES.iter().enumerate() {
            if axis == last {
                continue;
            }
            for q in 0..3 {
                let i = axis * 3 + q;
                let (a, b) = (row[i] as usize, twists[i] as usize);
                if self.bound(a, b) < left && self.search(a, b, axis, left - 1, path) {
                    path.push(Turn::new(face, q as u8 + 1));
                    return true;
                }
            }
        }
        false
    }
}

pub(super) fn solve(locations: [usize; 8]) -> Result<Vec<Turn>, String> {
    let (mut pieces, mut twists) = ([0; 7], [0; 7]);
    for (i, piece) in SLOTS.into_iter().enumerate() {
        let loc = locations[piece];
        let slot = SLOTS
            .iter()
            .position(|&s| s == loc / 3)
            .ok_or("Unaligned corner")?;
        pieces[slot] = i as u8;
        twists[slot] = (loc % 3) as u8;
    }
    let (p, t) = (permutation(pieces), orientation(twists));
    let mut path = Vec::with_capacity(11);
    for depth in TABLES.bound(p, t)..=11 {
        if TABLES.search(p, t, 3, depth, &mut path) {
            path.reverse();
            return Ok(path);
        }
    }
    Err("Unreachable corners".into())
}
