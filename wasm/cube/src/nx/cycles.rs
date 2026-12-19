//! Piece orbits and conjugated three-cycles shared by direct layer solving,
//! reduction, the fast method and Megaminx.

use super::model::*;
use std::cell::RefCell;

type Triple = [usize; 3];
type CyclePlan = Vec<(usize, Vec<Triple>)>;

// Only the relative order of slice depths matters to the 24-slot graph.
// Store these few BFS trees in the worker across orders and requests.
thread_local! {
    static PLANNERS: RefCell<Vec<([i32; 3], TriplePlanner)>> = const { RefCell::new(Vec::new()) };
}

/// Breadth-first tree of setup moves for an ordered triple of stickers.
/// Each edge is a permutation of slots under one legal turn.
pub struct TriplePlanner {
    size: usize,
    width: usize,
    generators: Vec<Vec<usize>>,
    previous: Vec<usize>,
    via: Vec<usize>,
    frontier: Vec<usize>,
    head: usize,
}

fn encode(n: usize, [a, b, c]: Triple) -> usize {
    (a * n + b) * n + c
}

impl TriplePlanner {
    pub fn new(size: usize, seed: Triple, generators: Vec<Vec<usize>>, width: usize) -> Self {
        let root = encode(size, seed);
        let mut planner = Self {
            size,
            width,
            generators,
            previous: vec![usize::MAX; size.pow(3)],
            via: vec![0; size.pow(3)],
            frontier: Vec::new(),
            head: 0,
        };
        planner.record(seed, root, usize::MAX);
        planner
    }

    // (A B C) = (B C A) = (C A B). On multi-sticker pieces, rotating
    // all three sticker indices equally also describes the same cycle.
    // Give all aliases the same shortest setup but only expand one.
    fn record(&mut self, triple: Triple, parent: usize, turn: usize) {
        self.frontier.push(encode(self.size, triple));
        for delta in 0..self.width {
            let [a, b, c] = triple.map(|s| s / self.width * self.width + (s + delta) % self.width);
            for alias in [[a, b, c], [b, c, a], [c, a, b]] {
                let i = encode(self.size, alias);
                self.previous[i] = parent;
                self.via[i] = turn;
            }
        }
    }

    pub fn setup(&mut self, triple: Triple) -> Result<Vec<usize>, String> {
        let n = self.size;
        let mut goal = encode(n, triple);
        while self.previous[goal] == usize::MAX {
            let &here = self.frontier.get(self.head).ok_or("Unreachable cycle")?;
            self.head += 1;
            let (x, y, z) = (here / (n * n), here / n % n, here % n);
            for k in 0..self.generators.len() {
                let p = &self.generators[k];
                let next = [p[x], p[y], p[z]];
                if self.previous[encode(n, next)] == usize::MAX {
                    self.record(next, here, k);
                }
            }
        }
        let mut setup = Vec::new();
        while self.via[goal] != usize::MAX {
            setup.push(self.via[goal]);
            goal = self.previous[goal];
        }
        setup.reverse();
        Ok(setup)
    }
}

fn cycle(dest: &mut [usize], width: usize, slots: Triple) {
    for delta in 0..width {
        let [x, y, z] = slots.map(|s| s / width * width + (s + delta) % width);
        dest.swap(x, y);
        dest.swap(x, z);
    }
}

/// Each piece occupies 'width' consecutive slots in cyclic sticker order.
/// dest[slot] is the home slot of the sticker currently occupying it. Each
/// batch closes one piece, even when a twist needs two cycles and a spare.
pub fn plan_cycles(
    mut dest: Vec<usize>,
    width: usize,
    order: &[usize],
) -> Result<CyclePlan, String> {
    if parity(
        &dest
            .iter()
            .step_by(width)
            .map(|s| s / width)
            .collect::<Vec<_>>(),
    ) {
        return Err("parity".into());
    }
    let mut batches = Vec::new();
    for &b in order {
        if dest[b] == b {
            continue;
        }
        let a = dest.iter().position(|&s| s == b).ok_or("Missing sticker")?;
        if a / width != b / width {
            let c = if dest[b] / width != a / width {
                dest[b]
            } else {
                *order
                    .iter()
                    .find(|&&i| i / width != a / width && i != b && dest[i] / width != i / width)
                    .ok_or("Unpaired swap")?
            };
            cycle(&mut dest, width, [a, b, c]);
            batches.push((b, vec![[a, b, c]]));
        } else {
            let &other = order
                .iter()
                .find(|&&i| i != b && dest[i] != i)
                .ok_or("Unpaired orientation")?;
            let &spare = order
                .iter()
                .rev()
                .find(|&&i| i != b && i != other)
                .ok_or("Missing spare")?;
            let target = other + (width - dest[b] % width) % width;
            let triples = vec![[b, other, spare], [b, spare, target]];
            for &triple in &triples {
                cycle(&mut dest, width, triple);
            }
            batches.push((b, triples));
        }
    }
    Ok(batches)
}

pub(super) struct Orbit {
    pub slots: Vec<usize>,
    pub mates: Vec<usize>,
    pub offsets: Vec<i32>,
    width: usize,
}

impl Orbit {
    pub fn oriented<const W: usize, const N: usize>(n: usize, pieces: &[[usize; W]; N]) -> Self {
        let slots = pieces
            .iter()
            .flatten()
            .map(|i| {
                let (row, col) = (i / 3 % 3, i % 3);
                i / 9 * n * n + (row * n + col) * (n - 1) / 2
            })
            .collect();
        Self {
            slots,
            mates: vec![],
            offsets: vec![],
            width: W,
        }
    }

    pub fn wing(&self) -> bool {
        !self.mates.is_empty()
    }

    fn neighbor(&self, i: usize) -> Option<usize> {
        if self.width > 1 {
            Some(self.slots[i / self.width * self.width + (i + 1) % self.width])
        } else {
            self.mates.get(i).copied()
        }
    }

    pub fn targets(&self, area: usize) -> Vec<usize> {
        self.slots
            .iter()
            .enumerate()
            .map(|(i, &s)| (s / area) * 6 + self.neighbor(i).map_or(0, |k| k / area))
            .collect()
    }

    pub fn destinations(&self, state: &[u8], arrows: bool) -> Result<Vec<usize>, String> {
        let n = (state.len() / 6).isqrt();
        if self.width == 1 && !self.wing() && arrows {
            let mut used = [false; 24];
            return self
                .slots
                .iter()
                .map(|&s| {
                    let address = home(s, state[s], n);
                    let i = self
                        .slots
                        .iter()
                        .position(|&v| v == address)
                        .ok_or("direction")?;
                    if used[i] {
                        return Err("duplicate".into());
                    }
                    used[i] = true;
                    Ok(i)
                })
                .collect();
        }
        self.assign(state, &self.targets(n * n))
    }

    // Identical unmarked centers are interchangeable. Keep correct stickers
    // where possible and swap two of one color to obtain even parity.
    pub fn assign(&self, state: &[u8], targets: &[usize]) -> Result<Vec<usize>, String> {
        let mut dest = vec![usize::MAX; 24];
        let mut used = [false; 24];
        let keys: [usize; 24] = std::array::from_fn(|i| {
            let color = |j: usize| state[j] as usize % 6;
            color(self.slots[i]) * 6 + self.neighbor(i).map_or(0, color)
        });
        for (i, &k) in keys.iter().enumerate() {
            if targets[i] == k {
                dest[i] = i;
                used[i] = true;
            }
        }
        for (i, &k) in keys.iter().enumerate() {
            if dest[i] == usize::MAX {
                let j = (0..24)
                    .find(|&j| !used[j] && targets[j] == k)
                    .ok_or("piece")?;
                dest[i] = j;
                used[j] = true;
            }
        }
        if self.width == 1 && !self.wing() && parity(&dest) {
            let a = (0..24).find(|&j| dest[j] != j).ok_or("parity")?;
            let b = (0..24)
                .find(|&j| j != a && keys[j] == keys[a])
                .ok_or("parity")?;
            dest.swap(a, b);
        }
        Ok(dest)
    }

    fn seed(&self, geo: &Geometry) -> Result<(Vec<Turn>, Triple), String> {
        match self.width {
            3 => return Ok((alg("R' F R' B2 R F' R' B2 R2"), [0, 6, 9])),
            2 => return Ok((alg("M U R U' M' U R' U'"), [6, 16, 15])),
            _ => {}
        }
        // The commutator of A and U C U' hits exactly three pieces.
        // Reversing U selects the other handedness of a center orbit.
        let x = self.offsets[0];
        let a = Turn::layer(geo.n, 0, x, -1);
        let c = match self.offsets.get(1) {
            Some(&y) => Turn::layer(geo.n, 0, if x == y { -y } else { y }, -1),
            None => Turn::new(b'R', 1),
        };
        for q in [1, 3] {
            let u = Turn::new(b'U', q);
            let seq = vec![
                a,
                u,
                c,
                u.inverse(),
                a.inverse(),
                u,
                c.inverse(),
                u.inverse(),
            ];
            let mut addresses = self.slots.clone();
            for &m in &seq {
                let p = geo.perm(m);
                for s in &mut addresses {
                    *s = p.dest[*s];
                }
            }
            if let Some(a) = (0..24).find(|&j| self.slots[j] != addresses[j]) {
                let next = |i: usize| {
                    self.slots
                        .iter()
                        .position(|&s| s == addresses[i])
                        .ok_or("Invalid seed")
                };
                let b = next(a)?;
                return Ok((seq, [a, b, next(b)?]));
            }
        }
        Err("Missing cycle".into())
    }

    pub fn plan(
        &self,
        geo: &Geometry,
        dest: Vec<usize>,
        layered: bool,
    ) -> Result<Vec<(usize, Vec<Turn>)>, String> {
        let n = geo.n;
        let height = |i: usize| (geo.positions[self.slots[i]][1] + n as i32 + 1) as usize / 2;
        let mut order: Vec<_> = (0..24).step_by(self.width).collect();
        if layered {
            order.sort_by_key(|&i| height(i));
        }
        let batches = plan_cycles(dest, self.width, &order)?;
        if batches.is_empty() {
            return Ok(vec![]);
        }
        let (seed, root) = self.seed(geo)?;
        let mut turns = Vec::with_capacity(54);
        let mut layers = vec![];
        for &offset in std::iter::once(&(n as i32 - 1)).chain(self.offsets.iter()) {
            for layer in [offset, -offset] {
                if layers.contains(&layer) {
                    continue;
                }
                layers.push(layer);
                for axis in 0..3 {
                    for q in 1..=3 {
                        let turn = Turn {
                            q,
                            ..Turn::layer(n, axis, layer, 1)
                        };
                        turns.push(turn);
                    }
                }
            }
        }
        // Every orbit enumerates its slots by the same rotations from its
        // first sticker. Rank its absolute coordinates by slice depth, with
        // sign to distinguish the two handednesses of off-diagonal centers.
        // Equal signatures therefore have the same generator permutations.
        let signature = geo.positions[self.slots[0]].map(|x| {
            let rank = if x.abs() == n as i32 - 1 {
                1
            } else if self.offsets.first() == Some(&x.abs()) {
                2
            } else {
                3
            };
            x.signum() * rank
        });
        PLANNERS.with_borrow_mut(|planners| {
            let planner = if let Some((_, p)) = planners.iter_mut().find(|(s, _)| *s == signature) {
                p
            } else {
                let mut generators = Vec::with_capacity(turns.len());
                for &turn in &turns {
                    let p = geo.perm(turn);
                    let dest = self
                        .slots
                        .iter()
                        .map(|&s| {
                            self.slots
                                .iter()
                                .position(|&v| v == p.dest[s])
                                .ok_or("Invalid orbit")
                        })
                        .collect::<Result<_, _>>()?;
                    generators.push(dest);
                }
                planners.push((
                    signature,
                    TriplePlanner::new(24, root, generators, self.width),
                ));
                &mut planners.last_mut().unwrap().1
            };
            let mut out = Vec::new();
            for (slot, triples) in batches {
                let mut seq = vec![];
                for triple in triples {
                    let setup = planner.setup(triple)?;
                    seq.extend(setup.iter().rev().map(|&k| turns[k].inverse()));
                    seq.extend_from_slice(&seed);
                    seq.extend(setup.iter().map(|&k| turns[k]));
                }
                let layer = (geo.positions[self.slots[slot]][1] + n as i32 + 1) as usize / 2;
                out.push((layer, seq));
            }
            Ok(out)
        })
    }
}

/// A wing or movable center has 24 addresses under whole-cube rotations.
/// Keep one wing sticker in the orbit and the other as its orientation key.
pub(super) fn orbits(geo: &Geometry) -> Vec<Orbit> {
    let n = geo.n;
    if n < 4 {
        return vec![];
    }
    let rotations = b"xyz".map(|face| geo.perm(Turn::new(face, 1)).dest.clone());
    let mate = &geo.mates;
    let mut seen = vec![false; 6 * n * n];
    let mut out = Vec::new();
    for (start, &pos) in geo.positions.iter().enumerate() {
        if seen[start] {
            continue;
        }
        let mut offsets: Vec<_> = pos
            .map(i32::abs)
            .into_iter()
            .filter(|&v| v < n as i32 - 1)
            .collect();
        offsets.sort_unstable_by(|a, b| b.cmp(a));
        if offsets.first().copied().unwrap_or(0) == 0 {
            continue;
        }
        let mut slots = vec![start];
        let mut mates = vec![];
        seen[start] = true;
        let mut head = 0;
        while head < slots.len() {
            let i = slots[head];
            head += 1;
            if offsets.len() == 1 {
                mates.push(mate[i]);
                seen[mate[i]] = true;
            }
            for p in &rotations {
                let next = p[i];
                if !seen[next] {
                    seen[next] = true;
                    slots.push(next);
                }
            }
        }
        debug_assert_eq!(slots.len(), 24);
        out.push(Orbit {
            slots,
            mates,
            offsets,
            width: 1,
        });
    }
    out.sort_by_key(|o| !o.wing());
    out
}
