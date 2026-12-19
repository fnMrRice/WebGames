//! Square-1 and Super Square-1. A corner occupies two consecutive sectors;
//! its second sector is marked with the piece id plus 16.

use super::*;
use crate::sq12phase::{FullCube, Search};
use std::collections::{HashMap, VecDeque};
#[path = "square.rs"]
mod square;

const HOME: Rings = [
    8, 3, 19, 11, 2, 18, 10, 1, 17, 9, 0, 16, 12, 4, 20, 13, 5, 21, 14, 6, 22, 15, 7, 23,
];

fn aligned(rings: &Rings) -> bool {
    [0, 6, 12, 18].iter().all(|&i| rings[i] < 16)
}

fn slash(rings: &mut Rings) {
    debug_assert!(aligned(rings));
    let original = *rings;
    for offset in [0, 12] {
        // Reversing a corner also swaps the roles of its two sector ids.
        for i in 0..6 {
            let p = original[12 - offset + 5 - i];
            rings[offset + i] = if (8..16).contains(&p) { p } else { p ^ 16 };
        }
    }
}

fn apply(rings: &mut Rings, moves: &[Move]) {
    for &mv in moves {
        match mv {
            Rotate(_, u, d) => rotate(rings, u, d),
            Slash => slash(rings),
            Disk => unreachable!(),
        }
    }
}

fn alignments(rings: &Rings) -> impl Iterator<Item = (Move, Rings)> + '_ {
    (-5..=6).flat_map(move |u| {
        (-5..=6).filter_map(move |d| {
            let mut candidate = *rings;
            rotate(&mut candidate, u, d);
            aligned(&candidate).then_some((Rotate(0, u, d), candidate))
        })
    })
}

// TNoodle numbers wedges in a different order. The top ring starts at
// sector 6 and the bottom ring runs backwards from sector 5.
fn tnoodle(rings: &Rings, mid: u8) -> FullCube {
    const PIECE: [i32; 24] = [
        3, 1, 7, 5, 11, 9, 15, 13, 4, 2, 0, 6, 10, 8, 14, 12, 3, 1, 7, 5, 11, 9, 15, 13,
    ];
    let mut cube = FullCube::new();
    for k in 0..12 {
        cube.set_piece((k + 6) % 12, PIECE[rings[k] as usize]);
        cube.set_piece(12 + (17 - k) % 12, PIECE[rings[12 + k] as usize]);
    }
    cube.set_piece(24, mid as i32);
    cube
}

fn two_phase(rings: &Rings, mid: u8) -> Result<Vec<Move>> {
    if let Some(moves) = square::solve(*rings, mid)? {
        return Ok(moves);
    }
    // Every alignment can reach every other with one U/D turn. Prefer the
    // smallest adjustment and let the search choose its own first turn,
    // instead of rerunning the full search for every equivalent start.
    let (prefix, state) = if aligned(rings) {
        (Rotate(0, 0, 0), *rings)
    } else {
        alignments(rings)
            .min_by_key(|(turn, _)| match turn {
                Rotate(_, u, d) => u.abs() + d.abs(),
                _ => unreachable!(),
            })
            .ok_or("SQ-1 cannot align cuts")?
    };
    let answer = Search::new()
        .solution(&tnoodle(&state, mid), 0)
        .ok_or("No SQ-1 solution")?;
    let mut moves = vec![prefix];
    for token in answer.split_ascii_whitespace() {
        moves.push(Move::parse(token)?);
    }
    Ok(simplified(moves, 12))
}

// Recognize solutions of up to four moves before constructing search tables.
// Each two-move side must alternate a turn and a slash.
fn nearby(start: Rings, mid: u8, mut visit: impl FnMut(Rings, u8, &[Move])) {
    visit(start, mid, &[]);
    let mut flipped = start;
    let can_flip = aligned(&start);
    if can_flip {
        slash(&mut flipped);
        visit(flipped, mid ^ 1, &[Slash]);
    }
    for u in -5..=6 {
        for d in -5..=6 {
            if (u, d) == (0, 0) {
                continue;
            }
            let turn = Rotate(0, u, d);
            let mut next = start;
            rotate(&mut next, u, d);
            visit(next, mid, &[turn]);
            if aligned(&next) {
                slash(&mut next);
                visit(next, mid ^ 1, &[turn, Slash]);
            }
            if can_flip {
                let mut next = flipped;
                rotate(&mut next, u, d);
                visit(next, mid ^ 1, &[Slash, turn]);
            }
        }
    }
}

fn short(rings: Rings, parity: Option<u8>) -> Option<Vec<Move>> {
    // Four moves can contain at most two slashes. Each slash breaks at
    // most four unordered adjacencies, whereas turns preserve all of them.
    const NEIGHBORS: [u16; 16] = {
        let mut seen = [0u16; 16];
        let mut i = 0;
        while i < 24 {
            let a = HOME[i] & 15;
            let b = HOME[if i % 12 == 11 { i - 11 } else { i + 1 }] & 15;
            if a != b {
                seen[a as usize] |= 1 << b;
                seen[b as usize] |= 1 << a;
            }
            i += 1;
        }
        seen
    };
    let mut matches = 0;
    for row in rings.chunks_exact(12) {
        let mut prev = row[11] & 15;
        for &p in row {
            let next = p & 15;
            matches += (NEIGHBORS[prev as usize] >> next) & 1;
            prev = next;
        }
    }
    if matches < 8 {
        return None;
    }
    static NEAR: LazyLock<HashMap<(Rings, u8), Vec<Move>>> = LazyLock::new(|| {
        let mut table = HashMap::new();
        nearby(HOME, 0, |r, m, path| {
            table.entry((r, m)).or_insert_with(|| inverse(path));
        });
        table
    });
    let mut best: Option<Vec<Move>> = None;
    // Without an equator either slash parity works. Look up both using
    // the same two-move neighbourhood.
    nearby(rings, parity.unwrap_or(0), |r, m, path| {
        for mid in std::iter::once(m).chain(parity.is_none().then_some(m ^ 1)) {
            let Some(back) = NEAR.get(&(r, mid)) else {
                continue;
            };
            if best
                .as_ref()
                .is_none_or(|b| path.len() + back.len() < b.len())
            {
                best = Some([path, back].concat());
            }
        }
    });
    best
}

// Formula phase 1. The high 24 bits mark second sectors. The other two
// bits track the equator and parity of all sixteen pieces in reading order.
fn shape(rings: &Rings, mid: u8) -> u32 {
    let (mut key, mut seen) = ((mid as u32) << 1, 0u32);
    for (i, &p) in rings.iter().enumerate() {
        if p >= 16 {
            key |= 4 << i;
        } else {
            key ^= (seen >> p).count_ones() & 1;
            seen |= 1 << p;
        }
    }
    key
}

fn slash_shape(key: u32) -> u32 {
    let mask = key >> 2;
    let a = mask & 63;
    let b = mask >> 6 & 63;
    let c = mask >> 12 & 63;
    // A B C D -> reversed(C) B reversed(A) D reverses ABC and then B.
    // Reversing n pieces has parity floor(n/2) mod 2.
    let pieces = |x: u32| 6 - x.count_ones();
    let parity = (((pieces(a) + pieces(b) + pieces(c)) / 2) ^ (pieces(b) / 2)) & 1;
    let flipped =
        mask & !(63 | 63 << 12) | (a.reverse_bits() >> 25) << 12 | (c.reverse_bits() >> 25);
    (flipped << 2) | ((key & 3) ^ 2 ^ parity)
}

// Rotating the first k pieces past the others toggles permutation parity
// precisely when both groups have odd size. Only keep slashable rotations.
fn rotations(mask: u32) -> impl Iterator<Item = (u32, i8, u32)> {
    let total = 12 - mask.count_ones();
    (0..12).filter_map(move |shift| {
        let rotated = ((mask | mask << 12) >> shift) & 4095;
        if rotated & 65 != 0 {
            return None;
        }
        let k = shift - (mask & ((1 << shift) - 1)).count_ones();
        Some((rotated, shift as i8, k & (total - k) & 1))
    })
}

#[derive(Clone, Copy)]
struct Route {
    turn: Move,
    slash: bool,
    depth: u8,
}

static SHAPES: LazyLock<HashMap<u32, Route>> = LazyLock::new(|| {
    let goal = shape(&HOME, 0);
    let mut routes = HashMap::with_capacity(3678 * 4);
    let mut queue = VecDeque::new();
    // Seed every aligned rotation of cube shape. Then expand predecessors
    // by applying the inverse slash and both possible ring rotations.
    let mut key = goal;
    let mut depth = 0;
    loop {
        for (top, u, p) in rotations(key >> 2 & 4095) {
            for (bottom, d, q) in rotations(key >> 14) {
                let pred = (bottom << 14) | (top << 2) | ((key & 3) ^ p ^ q);
                routes.entry(pred).or_insert_with(|| {
                    queue.push_back(pred);
                    Route {
                        turn: Rotate(0, -u, d),
                        slash: depth != 0,
                        depth,
                    }
                });
            }
        }
        let Some(current) = queue.pop_front() else {
            break;
        };
        depth = routes[&current].depth + 1;
        key = slash_shape(current);
    }
    routes
});

fn restore_shape(rings: &mut Rings, mut mid: u8) -> Result<Vec<Move>> {
    let mut moves = Vec::with_capacity(18);
    if !aligned(rings) {
        // All slashable orientations are in the same rotation orbit and
        // share the same minimum slash count.
        let (turn, state) = alignments(rings).next().ok_or("SQ-1 cannot align cuts")?;
        moves.push(turn);
        *rings = state;
    }
    for _ in 0..32 {
        let key = shape(rings, mid);
        if key == shape(&HOME, 0) {
            return Ok(simplified(moves, 12));
        }
        let route = SHAPES.get(&key).ok_or("Unreachable SQ-1 shape")?;
        moves.push(route.turn);
        apply(rings, &[route.turn]);
        if route.slash {
            moves.push(Slash);
            slash(rings);
            mid ^= 1;
        }
    }
    Err("SQ-1 shape search limit".into())
}

fn inverse(moves: &[Move]) -> Vec<Move> {
    moves.iter().rev().map(|m| m.inverse()).collect()
}

// Formula phases 2 and 3. Each action permutes either the eight corners
// or the eight edges of a square. Store the inverse action for each rank.
fn pieces(rings: &Rings, offset: usize) -> Result<Perm> {
    let mut p = [0; 8];
    for (i, slot) in p.iter_mut().enumerate() {
        *slot = (0..8)
            .find(|j| HOME[j * 3 + offset] == rings[i * 3 + offset])
            .ok_or("Invalid SQ-1 piece order")? as u8;
    }
    Ok(p)
}

struct PermTable {
    via: Vec<u8>,
    back: Vec<(Perm, Vec<Move>)>,
}

impl PermTable {
    fn new(actions: Vec<Vec<Move>>, offset: usize) -> Self {
        let mut via = vec![u8::MAX; PERMS];
        let mut back = Vec::new();
        let mut forward = Vec::new();
        for action in actions {
            let mut state = HOME;
            apply(&mut state, &action);
            let perm = pieces(&state, offset).unwrap();
            let mut inv = [0; 8];
            for (i, &p) in perm.iter().enumerate() {
                inv[p as usize] = i as u8;
            }
            forward.push(perm);
            back.push((inv, inverse(&action)));
        }
        let mut queue = VecDeque::from([[0, 1, 2, 3, 4, 5, 6, 7]]);
        via[0] = 0;
        while let Some(p) = queue.pop_front() {
            for (i, perm) in forward.iter().enumerate() {
                let next = perm.map(|j| p[j as usize]);
                let entry = &mut via[rank(next)];
                if *entry == u8::MAX {
                    *entry = i as u8;
                    queue.push_back(next);
                }
            }
        }
        Self { via, back }
    }

    fn solve(&self, mut p: Perm) -> Result<Vec<Move>> {
        let mut moves = Vec::new();
        while rank(p) != 0 {
            let index = self.via[rank(p)];
            let (perm, action) = self
                .back
                .get(index as usize)
                .ok_or("Unreachable SQ-1 permutation")?;
            moves.extend_from_slice(action);
            p = perm.map(|j| p[j as usize]);
        }
        Ok(simplified(moves, 12))
    }
}

fn turn(u: i8, d: i8) -> Move {
    Rotate(0, u, d)
}

fn cycle(setup: Move, inner: Move) -> Vec<Move> {
    vec![setup, Slash, inner, Slash, setup.inverse()]
}

static PERMUTATIONS: LazyLock<(PermTable, PermTable)> = LazyLock::new(|| {
    let m2 = vec![turn(1, 0), Slash, turn(-1, -1), Slash, turn(0, 1)];
    let a = cycle(turn(1, 0), turn(3, 0));
    let b = cycle(turn(1, 0), turn(0, 3));
    let c = cycle(turn(0, -1), turn(3, 0));
    let d = cycle(turn(0, -1), turn(0, 3));
    let mut corners = Vec::new();
    for t in [3, -3, 6] {
        corners.extend([vec![turn(t, 0)], vec![turn(0, t)]]);
    }
    for action in [&a, &b, &c, &d] {
        corners.extend([action.clone(), inverse(action)]);
    }
    corners.push(m2.clone());
    // Conjugating M2 by a cube-shape algorithm keeps all corners fixed.
    let setups = [
        vec![],
        vec![turn(3, 0)],
        vec![turn(0, 3)],
        vec![turn(3, 3)],
        vec![turn(6, 0)],
        [vec![turn(3, 0)], a.clone()].concat(),
        inverse(&a),
        a,
        inverse(&c),
        c,
        b,
        d,
    ];
    let edges = setups
        .into_iter()
        .map(|setup| {
            let undo = inverse(&setup);
            simplified(setup.into_iter().chain(m2.iter().copied()).chain(undo), 12)
        })
        .collect();
    (PermTable::new(corners, 1), PermTable::new(edges, 0))
});

fn formula(mut state: Rings, mid: u8) -> Result<Plan> {
    let mut plan = Plan::default();
    if state == HOME && mid == 0 {
        return Ok(plan);
    }
    let shape_moves = restore_shape(&mut state, mid)?;
    plan.stage("sqShape", "sqShapeAlg", shape_moves);
    if state != HOME {
        let corners = PERMUTATIONS.0.solve(pieces(&state, 1)?)?;
        apply(&mut state, &corners);
        plan.stage("sqCorners", "sqCornerAlg", corners);
        let edges = PERMUTATIONS.1.solve(pieces(&state, 0)?)?;
        plan.stage("sqEdges", "sqEdgeAlg", edges);
    }
    Ok(plan)
}

fn single(state: Rings, parity: Option<u8>, staged: bool, standard: bool) -> Result<Plan> {
    if state == HOME && parity != Some(1) {
        return Ok(Plan::default());
    }
    if !staged {
        if let Some(moves) = short(state, parity) {
            return Ok(Plan {
                moves,
                ..Default::default()
            });
        }
        // Search both phases for standard SQ-1. For variants, table lookups
        // avoid repeating a full search for each possible equator parity.
        if let (true, Some(mid)) = (standard, parity) {
            return Ok(Plan {
                moves: two_phase(&state, mid)?,
                ..Default::default()
            });
        }
    }
    if let Some(mid) = parity {
        return formula(state, mid);
    }
    let even = formula(state, 0)?;
    let odd = formula(state, 1)?;
    Ok(if even.moves.len() <= odd.moves.len() {
        even
    } else {
        odd
    })
}

pub(super) fn solve(
    mut pairs: Vec<Rings>,
    parity: Option<u8>,
    staged: bool,
    standard: bool,
) -> Result<Plan> {
    for rings in &pairs {
        for row in rings.chunks_exact(12) {
            for (i, &p) in row.iter().enumerate() {
                if p < 8 && row[(i + 1) % 12] != p + 16 {
                    return Err("Split SQ-1 corner".into());
                }
            }
        }
    }
    if pairs.len() == 1 {
        return single(pairs[0], parity, staged, standard);
    }
    let mut plan = Plan::default();
    for i in 0..pairs.len() {
        // Solve the equator first. Each subsequent pair uses an even number
        // of slashes and therefore restores every already completed pair.
        let mid = if i == 0 { parity } else { Some(0) };
        let moves = if let Some(seq) = short(pairs[i], mid) {
            seq
        } else {
            formula(pairs[i], mid.unwrap_or(0))?.moves
        };
        let mut mapped = Vec::new();
        for mv in moves {
            match mv {
                Rotate(_, u, d) => mapped.push(Rotate(i, u, d)),
                Slash => {
                    for (j, rings) in pairs.iter_mut().enumerate().skip(i + 1) {
                        if !aligned(rings) {
                            let (turn, state) =
                                alignments(rings).next().ok_or("Blocked SQ-1 inner cut")?;
                            if let Rotate(_, u, d) = turn {
                                mapped.push(Rotate(j, u, d));
                            }
                            *rings = state;
                        }
                        slash(rings);
                    }
                    mapped.push(Slash);
                }
                Disk => unreachable!(),
            }
        }
        let (phase, label) = if i == 0 {
            ("sq4Outer", "sqCornerAlg")
        } else {
            ("sq4Inner", "sqEdgeAlg")
        };
        plan.stage(phase, label, simplified(mapped, 12));
    }
    Ok(plan)
}
