//! N×N solvers. The fast path solves the 3×3 skeleton first. The direct
//! layer path interleaves independent piece cycles by physical height.
//! Reduction pairs wings before using the small-cube teaching formulas.

mod cycles;
mod model;
mod pocket;
mod standard;

use crate::{Solution, Stage};
use cycles::Orbit;
pub use cycles::{TriplePlanner, plan_cycles};
use model::*;
use std::rc::Rc;

struct Cube {
    n: usize,
    arrows: bool,
    geo: Rc<Geometry>,
    state: Vec<u8>,
    moves: Vec<Turn>,
    stages: Vec<Stage>,
}

impl Cube {
    fn new(input: &[i32]) -> Result<Self, String> {
        let n = (input.len() / 6).isqrt();
        if !(2..=17).contains(&n) || 6 * n * n != input.len() {
            return Err("Invalid cube order".into());
        }
        let arrows = input[0] >= 6;
        let mut counts = [0; 6];
        for &v in input {
            if !(if arrows { 6..30 } else { 0..6 }).contains(&v) {
                return Err("unpainted".into());
            }
            counts[v as usize % 6] += 1;
        }
        if counts != [n * n; 6] {
            return Err("count".into());
        }
        Ok(Self {
            n,
            arrows,
            geo: Geometry::cached(n),
            state: input.iter().map(|&i| i as u8).collect(),
            moves: vec![],
            stages: vec![],
        })
    }

    fn turn(&mut self, t: Turn) {
        self.geo.perm(t).apply(&mut self.state);
    }

    fn solved(&self) -> bool {
        aligned(&self.state, self.n)
    }

    // Validate in a fixed frame. Parities of the movable centers are forced
    // by corner parity and the wing orbits touched by each slice.
    fn validate(&self, orbits: &[Orbit]) -> Result<[u8; 54], String> {
        let n = self.n;
        let core = skeleton(&self.state, n)?;
        let corner_parity = parity(&locations(&core, &CORNERS)?);
        if self.arrows {
            let origin = |i| self.geo.positions[home(i, self.state[i], n)];
            for (i, &mate) in self.geo.mates.iter().enumerate() {
                if i != mate && origin(i) != origin(mate) {
                    return Err("direction".into());
                }
            }
            let sum: usize = self
                .state
                .chunks_exact(n * n)
                .map(|face| (face[n * n / 2] / 6 - 1) as usize)
                .sum();
            if n % 2 == 1 && (sum % 2 == 1) != corner_parity {
                return Err("direction".into());
            }
        }
        let mut odd_wings = vec![];
        for o in orbits {
            let dest = o.destinations(&self.state, self.arrows)?;
            if o.wing() {
                if parity(&dest) {
                    odd_wings.push(o.offsets[0]);
                }
            } else if self.arrows {
                let expected = o
                    .offsets
                    .iter()
                    .fold(corner_parity, |odd, x| odd ^ odd_wings.contains(x));
                if parity(&dest) != expected {
                    return Err("parity".into());
                }
            }
        }
        Ok(core)
    }

    // For named teaching phases, adjacent runs of the same formula merge.
    // Direct layer cycles expose their literal turns and remain separate.
    fn play(&mut self, phase: &str, name: &str, layer: usize, mut seq: Vec<Turn>) {
        simplify(&mut seq, 0, 0);
        if seq.is_empty() {
            return;
        }
        for &t in &seq {
            self.turn(t);
        }
        let appended = self.moves.len();
        let mut start = appended;
        self.moves.extend(seq);
        if phase.is_empty() {
            return;
        }
        if !name.is_empty()
            && self
                .stages
                .last()
                .is_some_and(|s| s.phase == phase && s.formula == name)
        {
            start = self.stages.pop().unwrap().start;
            simplify(&mut self.moves, start, appended);
        }
        let count = self.moves.len() - start;
        if count == 0 {
            return;
        }
        let formula = if name.is_empty() {
            let mut formula = String::with_capacity(count * 4);
            for t in &self.moves[start..] {
                if !formula.is_empty() {
                    formula.push(' ');
                }
                t.write_token(&mut formula);
            }
            formula
        } else {
            name.to_owned()
        };
        self.stages.push(Stage {
            phase: phase.to_owned(),
            formula,
            start,
            count,
            layer,
        });
    }

    fn commit(&mut self, seq: Vec<Turn>) {
        self.play("", "", 0, seq);
    }

    fn orbit_moves(&mut self, o: &Orbit, dest: Vec<usize>) -> Result<Vec<Turn>, String> {
        Ok(o.plan(&self.geo, dest, false)?
            .into_iter()
            .flat_map(|(_, s)| s)
            .collect())
    }

    fn fast(&mut self, core: [u8; 54], orbits: &[Orbit]) -> Result<(), String> {
        if self.n.is_multiple_of(2) && !aligned(&core, 3) {
            let orient = self.orient_corner(&Geometry::cached(3))?;
            self.commit(orient);
            self.commit(pocket::solve(self.corners()?)?);
        } else if !aligned(&core, 3) {
            let facelets: String = core
                .into_iter()
                .map(|c| FACES[c as usize] as char)
                .collect();
            let tokens = crate::solve333(&facelets)?;
            let seq = tokens
                .iter()
                .map(|s| Turn::parse(s))
                .collect::<Result<_, _>>()?;
            self.commit(seq);
        }
        if self.arrows && self.n % 2 == 1 {
            self.commit(self.fixed_centers()?.into_iter().flatten().collect());
        }
        for o in orbits {
            let mut dest = o.destinations(&self.state, self.arrows)?;
            if o.wing() && parity(&dest) {
                self.commit(vec![Turn::layer(self.n, 0, o.offsets[0], 1)]);
                dest = o.destinations(&self.state, self.arrows)?;
            }
            let moves = self.orbit_moves(o, dest)?;
            self.commit(moves);
        }
        simplify(&mut self.moves, 0, 0);
        Ok(())
    }

    // Center quarter twists come in pairs. A neighboring pair can be
    // corrected without changing the skeleton. Opposites use a third face.
    fn fixed_centers(&self) -> Result<Vec<Vec<Turn>>, String> {
        let area = self.n * self.n;
        let mut angles: [u8; 6] = std::array::from_fn(|f| self.state[f * area + area / 2] / 6 - 1);
        let odd: Vec<_> = (0..6).filter(|&i| angles[i] % 2 == 1).collect();
        if odd.len() % 2 != 0 {
            return Err("direction".into());
        }
        let mut seqs = vec![];
        let mut pair = |a: usize, b: usize| -> Result<(), String> {
            let middle = CORNERS
                .iter()
                .find_map(|fl| {
                    let i = fl.iter().position(|s| s / 9 == a)?;
                    (fl[(i + 2) % 3] / 9 == b).then_some(fl[(i + 1) % 3] / 9)
                })
                .ok_or("Invalid center pair")?;
            let side = Turn::new(FACES[middle], 1);
            seqs.push(
                [
                    Turn::new(FACES[a], 1),
                    side,
                    Turn::new(FACES[b], 1),
                    side.inverse(),
                ]
                .repeat(7),
            );
            angles[a] = (angles[a] + 3) % 4;
            angles[b] = (angles[b] + 3) % 4;
            Ok(())
        };
        for ab in odd.chunks_exact(2) {
            let (a, b) = (ab[0], ab[1]);
            if a.abs_diff(b) != 3 {
                pair(a, b)?;
            } else {
                let side = (a + 1) % 3;
                pair(a, side)?;
                pair(side, b)?;
            }
        }
        for (i, &angle) in angles.iter().enumerate() {
            if angle != 2 {
                continue;
            }
            let b = (i + 1) % 3;
            let x = Turn::new(FACES[b], 1);
            let y = Turn::new(FACES[b + 3], 1);
            seqs.push(
                [
                    Turn::new(FACES[i], 1),
                    x,
                    y,
                    Turn::new(FACES[i], 2),
                    x.inverse(),
                    y.inverse(),
                ]
                .repeat(2),
            );
        }
        Ok(seqs)
    }

    fn large_layers(&mut self, orbits: &[Orbit]) -> Result<(), String> {
        let n = self.n;
        let corners = Orbit::oriented(n, &CORNERS);
        let dest = corners.destinations(&self.state, false)?;
        if parity(&dest.iter().step_by(3).copied().collect::<Vec<_>>()) {
            // One outer turn corrects parity. Keep the largest possible
            // number of corner stickers at their final addresses.
            let mut best = Turn::new(b'U', 1);
            let mut score = 0;
            for &f in FACES {
                for q in [1, 3] {
                    let t = Turn::new(f, q);
                    let p = self.geo.perm(t);
                    let count = (0..24)
                        .filter(|&i| p.dest[corners.slots[i]] == corners.slots[dest[i]])
                        .count();
                    if count > score {
                        best = t;
                        score = count;
                    }
                }
            }
            self.play("directParity", "", 0, vec![best]);
        }
        for o in orbits {
            if o.wing() && parity(&o.destinations(&self.state, false)?) {
                self.play(
                    "directWingParity",
                    "",
                    0,
                    vec![Turn::layer(n, 0, o.offsets[0], 1)],
                );
            }
        }
        if self.arrows && n % 2 == 1 {
            for seq in self.fixed_centers()? {
                self.play("arrowCenters", "", 0, seq);
            }
        }
        // Different orbits affect disjoint sets of stickers at cycle
        // boundaries, so we can schedule them from bottom to top.
        let mut layers = vec![vec![]; n];
        let mut schedule = |phase: &'static str, o: &Orbit| -> Result<(), String> {
            let dest = o.destinations(&self.state, self.arrows)?;
            for (layer, seq) in o.plan(&self.geo, dest, true)? {
                layers[layer - 1].push((phase, seq));
            }
            Ok(())
        };
        schedule("directCorners", &corners)?;
        if n % 2 == 1 {
            schedule("directMidges", &Orbit::oriented(n, &EDGES))?;
        }
        for o in orbits {
            schedule(
                if o.wing() {
                    "directWings"
                } else {
                    "directCenters"
                },
                o,
            )?;
        }
        for (i, layer) in layers.into_iter().enumerate() {
            for (phase, seq) in layer {
                self.play(phase, "", i + 1, seq);
            }
        }
        Ok(())
    }
}

/// Apply already-expanded, canonical move tokens to a cube or a converted
/// shape-mod state. Used for the second phase of Mirror Cube solving.
pub fn apply(state: &[i32], tokens: &[String]) -> Result<Vec<i32>, String> {
    let mut cube = Cube::new(state)?;
    for token in tokens {
        let turn = Turn::parse(token)?;
        if turn.depth > cube.n {
            return Err("Invalid layer".into());
        }
        cube.turn(turn);
    }
    Ok(cube.state.into_iter().map(i32::from).collect())
}

pub fn solve(state: &[i32], method: &str) -> Result<Solution, String> {
    let mut cube = Cube::new(state)?;
    let n = cube.n;
    if !(matches!(method, "fast" | "layer") || method == "reduction" && n >= 4) {
        return Err("Unsupported solve method".into());
    }
    if cube.solved() {
        return Ok(Solution::default());
    }
    let uniform = cube
        .state
        .chunks_exact(n * n)
        .all(|f| f.iter().all(|&v| v == f[0]));
    if n % 2 == 1 || uniform {
        let turns = normalize(&cube.state, n)?;
        match method {
            "fast" => cube.commit(turns),
            "layer" if n >= 4 => cube.play("orient", "", 0, turns),
            _ => cube.play("orient", "xyz", 0, turns),
        }
        if cube.solved() {
            return Ok(Solution::default());
        }
    }
    let geo = Rc::clone(&cube.geo);
    let orbits = geo.orbits();
    let core = cube.validate(orbits)?;
    match method {
        "fast" => cube.fast(core, orbits)?,
        "layer" if n >= 4 => cube.large_layers(orbits)?,
        _ => cube.standard(orbits)?,
    }
    if !cube.solved() {
        return Err("Unsolved cube".into());
    }
    Ok(Solution {
        moves: cube.moves.iter().map(Turn::token).collect(),
        stages: cube.stages,
    })
}
