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

fn ring_plan(ring: &[u8], parity: usize) -> Result<RingPlan> {
    let mut best: Option<RingPlan> = None;
    for shift in 0..12 {
        let mut order: [u8; 12] = from_fn(|i| (ring[i] + 12 - shift) % 12);
        let mut swaps = Vec::new();
        for i in 1..12 {
            let mut j = i;
            while j > 0 && order[j] < order[j - 1] {
                order.swap(j, j - 1);
                swaps.push(j as i8);
                j -= 1;
            }
        }
        if swaps.len() % 2 == parity && best.as_ref().is_none_or(|b| swaps.len() < b.swaps.len()) {
            best = Some(RingPlan {
                rotation: shift as i8,
                swaps,
            });
        }
    }
    best.ok_or("Unreachable SQ-2 permutation".into())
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
    for _ in 0..rounds {
        for first in [true, false] {
            let turns = rings
                .iter()
                .map(|r| setup(r, first))
                .collect::<Result<Vec<_>>>()?;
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
    let plans = |parity| -> Result<(usize, Vec<RingPlan>)> {
        let rows = rings
            .iter()
            .flat_map(|r| r.chunks_exact(12))
            .map(|row| ring_plan(row, parity))
            .collect::<Result<Vec<_>>>()?;
        let count = rows.iter().map(|r| r.swaps.len()).max().unwrap_or(0);
        Ok((count, rows))
    };
    let (count, rows) = [plans(0)?, plans(1)?]
        .into_iter()
        .min_by_key(|x| x.0)
        .unwrap();
    for j in 0..count {
        let turns: Vec<_> = rows
            .chunks_exact(2)
            .map(|r| {
                (
                    *r[0].swaps.get(j).unwrap_or(&1),
                    -*r[1].swaps.get(j).unwrap_or(&1),
                )
            })
            .collect();
        seq.apply_macro(&turns, ADJACENT);
    }
    let finish: Vec<_> = rows
        .chunks_exact(2)
        .map(|r| (-r[0].rotation, r[1].rotation))
        .collect();
    seq.flush(&finish);
    Ok(Plan {
        moves: seq.moves,
        ..Default::default()
    })
}
