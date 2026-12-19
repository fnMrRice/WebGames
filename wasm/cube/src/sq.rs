//! Square-family solvers. Each pair of rings can rotate independently, but a
//! slash always crosses every pair and flips the equator once.

use crate::{Solution, Stage};
use std::array::from_fn;
use std::sync::LazyLock;

mod bandaged;
mod corners;
mod wedges;

type Result<T> = std::result::Result<T, String>;
type Rings = [u8; 24];

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
enum Move {
    Rotate(usize, i8, i8),
    Slash,
    Disk,
}
use Move::*;

fn angle(value: i8, period: i8) -> i8 {
    let v = value.rem_euclid(period);
    if v > period / 2 { v - period } else { v }
}

impl Move {
    fn parse(token: &str) -> Result<Self> {
        let (pair, close) = match token.as_bytes().first() {
            _ if token == "/" => return Ok(Slash),
            _ if token == "<1,1>" => return Ok(Disk),
            Some(b'(') => (0, ')'),
            Some(b'[') => (1, ']'),
            Some(b'{') => (2, '}'),
            _ => return Err("Invalid SQ move".into()),
        };
        let (u, d) = token[1..]
            .strip_suffix(close)
            .and_then(|s| s.split_once(','))
            .ok_or("Invalid SQ turn")?;
        let value = |s: &str| {
            s.parse::<i8>()
                .ok()
                .filter(|v| (-6..=6).contains(v))
                .ok_or("Invalid SQ angle")
        };
        Ok(Rotate(pair, value(u)?, value(d)?))
    }

    fn inverse(self) -> Move {
        match self {
            Rotate(p, u, d) => Rotate(p, -u, -d),
            m => m,
        }
    }

    fn token(self) -> String {
        match self {
            Rotate(0, u, d) => format!("({u},{d})"),
            Rotate(1, u, d) => format!("[{u},{d}]"),
            Rotate(_, u, d) => format!("{{{u},{d}}}"),
            Slash => "/".into(),
            Disk => "<1,1>".into(),
        }
    }
}

pub fn reverse(id: &str, history: &str) -> Result<Vec<String>> {
    let period = if id.starts_with("sq0_") { 4 } else { 12 };
    let moves = history
        .split_ascii_whitespace()
        .rev()
        .map(|token| Move::parse(token).map(Move::inverse))
        .collect::<Result<Vec<_>>>()?;
    Ok(simplified(moves, period)
        .into_iter()
        .map(Move::token)
        .collect())
}

fn simplified(moves: impl IntoIterator<Item = Move>, period: i8) -> Vec<Move> {
    let mut out = Vec::new();
    for mv in moves {
        match mv {
            Rotate(p, mut u, mut d) => {
                if let Some(&Rotate(q, x, y)) = out.last()
                    && p == q
                {
                    out.pop();
                    u += x;
                    d += y;
                }
                let (u, d) = (angle(u, period), angle(d, period));
                if u != 0 || d != 0 {
                    out.push(Rotate(p, u, d));
                }
            }
            _ if out.last() == Some(&mv) => {
                out.pop();
            }
            _ => out.push(mv),
        }
    }
    out
}

#[derive(Default)]
struct Plan {
    moves: Vec<Move>,
    stages: Vec<Stage>,
}

impl Plan {
    fn stage(&mut self, phase: &str, formula: &str, moves: Vec<Move>) {
        if moves.is_empty() {
            return;
        }
        self.stages.push(Stage {
            phase: phase.into(),
            formula: formula.into(),
            layer: 0,
            start: self.moves.len(),
            count: moves.len(),
        });
        self.moves.extend(moves);
    }

    fn finish(self, staged: bool, period: i8) -> Solution {
        let (moves, stages) = if staged {
            (self.moves, self.stages)
        } else {
            (simplified(self.moves, period), Vec::new())
        };
        Solution {
            moves: moves.into_iter().map(Move::token).collect(),
            stages,
        }
    }
}

fn rotate(rings: &mut Rings, u: i8, d: i8) {
    rings[..12].rotate_left(u.rem_euclid(12) as usize);
    rings[12..].rotate_right(d.rem_euclid(12) as usize);
}

// Lehmer rank for the eight corners or edges. Dense indices let both SQ-0
// and SQ-1 use a single byte per cached decision.
const PERMS: usize = 40320;
type Perm = [u8; 8];

fn rank(perm: Perm) -> usize {
    let mut remaining = 255u32;
    let mut index = 0;
    for (i, p) in perm.into_iter().enumerate() {
        let bit = 1 << p;
        index = index * (8 - i) + (remaining & (bit - 1)).count_ones() as usize;
        remaining ^= bit;
    }
    index
}

fn validate_perm(input: &[i32]) -> Result<()> {
    let mut seen = 0u32;
    for &v in input {
        if v < 0 || v as usize >= input.len() || seen & (1 << v) != 0 {
            return Err("Invalid SQ piece permutation".into());
        }
        seen |= 1 << v;
    }
    Ok(())
}

pub fn solve(id: &str, state: &[i32], method: &str) -> Result<Solution> {
    let (kind, layers) = match id {
        "sq2" => ("sq1", 2),
        "sq1" => ("sq1", 3),
        "sq4" => ("sq1", 4),
        _ => {
            let (kind, n) = id.split_once('_').ok_or("Unknown SQ puzzle")?;
            let n = n.parse::<usize>().map_err(|_| "Invalid SQ layer count")?;
            if !(2..=6).contains(&n) {
                return Err("Invalid SQ layer count".into());
            }
            (kind, n)
        }
    };
    let pairs = layers / 2;
    let width = if kind == "sq0" { 8 } else { 24 };
    let mid = width * pairs;
    let disk = kind == "ssq";
    let staged = matches!(method, "layer" | "reduction");
    let slots = mid + if disk { 5 } else { 1 };
    if state.len() != slots || !matches!(state[mid], 0 | 1) {
        return Err("Invalid SQ state".into());
    }
    for pair in state[..mid].chunks_exact(width) {
        validate_perm(pair)?;
    }
    let equator = (layers % 2 == 1).then_some(state[mid] as u8);
    if kind == "sq0" {
        let plan = corners::solve(&state[..mid], equator, staged && pairs == 1)?;
        return Ok(plan.finish(staged, 4));
    }
    let rings: Vec<Rings> = state[..mid]
        .chunks_exact(24)
        .map(|s| from_fn(|i| s[i] as u8))
        .collect();
    let plan = match kind {
        "sq2" => wedges::solve(rings, equator)?,
        "sq1" | "ssq" => {
            let mut parity = equator;
            let mut left_yellow = false;
            if disk {
                let halves = &state[mid + 1..];
                validate_perm(halves)?;
                left_yellow = halves[0] >= 2;
                let right_yellow = halves[1] >= 2;
                let flips = u8::from(left_yellow != right_yellow);
                if left_yellow == (halves[2] >= 2)
                    || right_yellow == (halves[3] >= 2)
                    || equator.is_some_and(|v| v != flips)
                {
                    return Err("Invalid SQ disk state".into());
                }
                parity = Some(flips);
            }
            let mut plan = bandaged::solve(rings, parity, staged, kind == "sq1" && layers == 3)?;
            if left_yellow {
                // Exchange the two semicircles just before the last slash so
                // the left half is flipped instead of the right one.
                if let Some(last) = plan.moves.iter().rposition(|&m| m == Slash) {
                    plan.moves.insert(last, Disk);
                    for stage in &mut plan.stages {
                        if stage.start > last {
                            stage.start += 1;
                        } else if stage.start + stage.count > last {
                            stage.count += 1;
                        }
                    }
                } else {
                    plan.stage("sqEdges", "sqMidAlg", vec![Slash, Disk, Slash]);
                }
            }
            plan
        }
        _ => return Err("Unknown SQ puzzle".into()),
    };
    Ok(plan.finish(staged, 12))
}
