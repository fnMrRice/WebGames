//! SQ-2 has unbandaged 30° wedges. Run the same four-slash macro on
//! every slab, choosing its setup rotation separately for each pair.

use super::*;

type Turn = (i8, i8);
const EXCHANGE: [Turn; 3] = [(-1, 0), (-1, 0), (1, 0)];
const ADJACENT: [Turn; 3] = [(-1, 0), (1, 1), (0, -1)];

fn slash(rings: &mut Rings) {
    for i in 0..6 {
        rings.swap(i, 17 - i);
    }
}

fn exchange(rings: &mut Rings, (u, d): Turn) {
    rotate(rings, u, d);
    slash(rings);
    for (x, y) in EXCHANGE {
        rotate(rings, x, y);
        slash(rings);
    }
    rotate(rings, -u, -d);
}

// Apply these in pairs. The first exchange must leave at least one
// misplaced wedge on each side, even on an already separated slab.
fn setup(rings: &Rings, first: bool) -> Result<Turn> {
    let mut wrong = (0..12).filter(|&i| rings[i] >= 12);
    let Some(top) = wrong.next() else {
        return if first {
            Ok((0, 0))
        } else {
            Err("Invalid SQ-2 exchange".into())
        };
    };
    let keep_one = first && wrong.next().is_none();
    let bottom = (0..12)
        .find(|&i| (rings[12 + i] >= 12) == keep_one)
        .ok_or("Missing SQ-2 wedge")?;
    Ok((top as i8 - 5, -(bottom as i8)))
}

struct Sequence {
    moves: Vec<Move>,
    pending: Vec<Turn>,
}

impl Sequence {
    // The inverse of each setup commutes with the next setup on other
    // pairs. Combine them before emitting moves, even on 4–6 layers.
    fn flush(&mut self, turns: &[Turn]) {
        for (i, (&(u, d), pending)) in turns.iter().zip(&mut self.pending).enumerate() {
            let u = angle(u + pending.0, 12);
            let d = angle(d + pending.1, 12);
            if (u, d) != (0, 0) {
                self.moves.push(Rotate(i, u, d));
            }
            *pending = (-turns[i].0, -turns[i].1);
        }
    }

    fn apply_macro(&mut self, turns: &[Turn], body: [Turn; 3]) {
        self.flush(turns);
        self.moves.push(Slash);
        for (u, d) in body {
            for i in 0..turns.len() {
                self.moves.push(Rotate(i, u, d));
            }
            self.moves.push(Slash);
        }
    }
}

struct RingPlan {
    rotation: i8,
    swaps: Vec<i8>,
}

#[derive(Clone, Copy)]
struct Choice {
    shift: u8,
    cost: usize,
}

// A separated ring is a permutation of 12 wedges. Its inversion count
// equals the number of adjacent swaps. Incrementing the target shift
// turns the smallest label at j into the largest, replacing j inversions
// with 11-j. Each increment also changes parity.
fn choices(ring: &[u8]) -> [Choice; 2] {
    let mut pos = [0; 12];
    let mut seen = 0u16;
    let mut cost = 0;
    for (j, &wedge) in ring.iter().enumerate() {
        let v = usize::from(wedge % 12);
        pos[v] = j;
        cost += (seen >> (v + 1)).count_ones() as usize;
        seen |= 1 << v;
    }
    let mut best = [Choice {
        shift: 0,
        cost: usize::MAX,
    }; 2];
    for (shift, j) in pos.into_iter().enumerate() {
        if cost < best[cost % 2].cost {
            best[cost % 2] = Choice {
                shift: shift as u8,
                cost,
            };
        }
        cost = cost + 11 - 2 * j;
    }
    best
}

fn ring_plan(ring: &[u8], choice: Choice) -> RingPlan {
    let mut order: [u8; 12] = from_fn(|i| (ring[i] + 12 - choice.shift) % 12);
    let mut swaps = Vec::with_capacity(choice.cost);
    for i in 1..12 {
        let mut j = i;
        while j > 0 && order[j] < order[j - 1] {
            order.swap(j, j - 1);
            swaps.push(j as i8);
            j -= 1;
        }
    }
    debug_assert_eq!(swaps.len(), choice.cost);
    RingPlan {
        rotation: choice.shift as i8,
        swaps,
    }
}

// Recognize independent ring turns followed by one slash. Otherwise a
// single displaced cut could trigger hundreds of individual wedge swaps.
fn one_slash(rings: &[Rings]) -> Option<Vec<Move>> {
    let mut target = from_fn(|i| i as u8);
    slash(&mut target);
    let mut moves = Vec::new();
    for (i, mut pair) in rings.iter().copied().enumerate() {
        let u = pair[..12].iter().position(|&v| v == target[0])? as i8;
        let d = -(pair[12..].iter().position(|&v| v == target[12])? as i8);
        rotate(&mut pair, u, d);
        if pair != target {
            return None;
        }
        if (u, d) != (0, 0) {
            moves.push(Rotate(i, angle(u, 12), angle(d, 12)));
        }
    }
    moves.push(Slash);
    Some(moves)
}

// Exchanges run in pairs across all slabs. A slash makes sectors 6..18
// the new top ring, so we can compare both starts without copying the state.
fn exchange_rounds(rings: &[Rings], start: usize) -> usize {
    rings
        .iter()
        .map(|r| {
            r[start..start + 12]
                .iter()
                .filter(|&&x| x >= 12)
                .count()
                .div_ceil(2)
        })
        .max()
        .unwrap_or(0)
}

pub(super) fn solve(mut rings: Vec<Rings>, mid: Option<u8>) -> Result<Plan> {
    let mut seq = Sequence {
        moves: Vec::new(),
        pending: vec![(0, 0); rings.len()],
    };
    if mid != Some(0)
        && let Some(moves) = one_slash(&rings)
    {
        return Ok(Plan {
            moves,
            ..Default::default()
        });
    }
    let mut rounds = exchange_rounds(&rings, 0);
    let flipped = exchange_rounds(&rings, 6);
    if mid == Some(1) || (mid.is_none() && flipped < rounds) {
        rounds = flipped;
        rings.iter_mut().for_each(slash);
        seq.moves.push(Slash);
    }
    let mut turns = Vec::with_capacity(rings.len());
    for _ in 0..rounds {
        for first in [true, false] {
            turns.clear();
            for r in &rings {
                turns.push(setup(r, first)?);
            }
            seq.apply_macro(&turns, EXCHANGE);
            for (r, &t) in rings.iter_mut().zip(&turns) {
                exchange(r, t);
            }
        }
    }
    if rings.iter().any(|r| r[..12].iter().any(|&x| x >= 12)) {
        return Err("SQ-2 ring separation failed".into());
    }
    // The adjacent-swap macro performs one swap in each ring. Pick the
    // cheaper common parity and pad shorter rings with cancelling pairs.
    let rows = rings.iter().flat_map(|r| r.chunks_exact(12));
    let candidates: Vec<_> = rows.clone().map(choices).collect();
    let costs: [usize; 2] = from_fn(|p| candidates.iter().map(|c| c[p].cost).max().unwrap_or(0));
    let parity = usize::from(costs[1] < costs[0]);
    let rows: Vec<_> = rows
        .zip(candidates)
        .map(|(row, c)| ring_plan(row, c[parity]))
        .collect();
    for j in 0..costs[parity] {
        turns.clear();
        turns.extend(rows.chunks_exact(2).map(|r| {
            (
                *r[0].swaps.get(j).unwrap_or(&1),
                -*r[1].swaps.get(j).unwrap_or(&1),
            )
        }));
        seq.apply_macro(&turns, ADJACENT);
    }
    turns.clear();
    turns.extend(
        rows.chunks_exact(2)
            .map(|r| (-r[0].rotation, r[1].rotation)),
    );
    seq.flush(&turns);
    Ok(Plan {
        moves: seq.moves,
        ..Default::default()
    })
}
