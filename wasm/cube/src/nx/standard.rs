//! Reduction and layer-by-layer teaching formulas.

use super::{Cube, Orbit, model::*};
use std::collections::HashSet;

// A macro transforms the address of each sticker. Searching on just the
// marked stickers avoids cloning a 54-cell board and rescanning pieces
// for every node, particularly during the bottom cross.
struct Macro {
    turns: Vec<Turn>,
    dest: [u8; 54],
}

impl Macro {
    fn new(geo: &Geometry, turns: Vec<Turn>) -> Self {
        let mut dest = std::array::from_fn(|i| i as u8);
        for &t in &turns {
            let p = geo.perm(t);
            for i in &mut dest {
                *i = p.dest[*i as usize] as u8;
            }
        }
        Self { turns, dest }
    }
}

fn search<const K: usize>(
    start: [u8; K],
    macros: &[Macro],
    goal: impl Fn(&[u8; K]) -> bool,
) -> Result<Vec<Turn>, String> {
    if goal(&start) {
        return Ok(vec![]);
    }
    let mut seen = HashSet::new();
    seen.insert(start);
    let mut queue = vec![(start, 0, 0)];
    let mut head = 0;
    while head < queue.len() {
        let (cur, _, _) = queue[head];
        for (k, m) in macros.iter().enumerate() {
            let next = cur.map(|i| m.dest[i as usize]);
            if !seen.insert(next) {
                continue;
            }
            if goal(&next) {
                let mut path = vec![k];
                let mut node = head;
                while node > 0 {
                    let (_, prev, via) = queue[node];
                    path.push(via);
                    node = prev;
                }
                return Ok(path
                    .into_iter()
                    .rev()
                    .flat_map(|k| macros[k].turns.iter().copied())
                    .collect());
            }
            queue.push((next, head, k));
        }
        head += 1;
    }
    Err("Unreachable formula stage".into())
}

fn turns(geo: &Geometry, faces: &[u8]) -> Vec<Macro> {
    let mut out = vec![];
    for &f in faces {
        for q in 1..=3 {
            out.push(Macro::new(geo, vec![Turn::new(f, q)]));
        }
    }
    out
}

fn with_u(geo: &Geometry, algorithms: &[&str]) -> Vec<Macro> {
    let mut macros = turns(geo, b"U");
    macros.extend(algorithms.iter().map(|s| Macro::new(geo, alg(s))));
    macros
}

fn corner(i: usize) -> u8 {
    CORNERS[i / 3][i % 3] as u8
}
fn edge(i: usize) -> u8 {
    EDGES[i / 2][i % 2] as u8
}

fn pll_parity(n: usize) -> Vec<Turn> {
    let k = n / 2;
    let slices: Vec<_> = (2..=k)
        .map(|depth| Turn {
            face: b'R',
            depth,
            wide: false,
            q: 2,
        })
        .collect();
    let wide = Turn {
        face: b'U',
        depth: k,
        wide: true,
        q: 2,
    };
    let up = Turn::new(b'U', 2);
    let mut out = vec![];
    for t in [up, wide, wide] {
        out.extend_from_slice(&slices);
        out.push(t);
    }
    out.push(up);
    out
}

fn oll_parity(n: usize, offset: i32) -> Vec<Turn> {
    let d = (n + 1 - offset as usize) / 2;
    alg(&format!(
        "{d}R2 B2 U2 {d}L U2 {d}R' U2 {d}R U2 F2 {d}R F2 {d}L' B2 {d}R2"
    ))
}

impl Cube {
    fn phase(&mut self, phase: &str, name: &str, seq: Vec<Turn>) {
        self.play(phase, name, 0, seq);
    }

    // Odd orders pair wings to central edges. For even orders keep the
    // first usable wing of each color pair and correct orientation parity.
    fn edge_targets(&self, first: &Orbit) -> Result<[usize; 36], String> {
        let mut desired = [None; 12];
        let mut used = [false; 12];
        let s = self.composite();
        let key = |[x, y]: [usize; 2]| (x / 9) * 6 + y / 9;
        let targets = first.targets(self.n * self.n);
        let mut flipped = false;
        for (e, &[a, b]) in EDGES.iter().enumerate() {
            let (x, y) = if self.n % 2 == 1 {
                (s[a], s[b])
            } else {
                let i = targets
                    .iter()
                    .position(|&k| k == key([a, b]))
                    .ok_or("Missing edge")?;
                (
                    self.state[first.slots[i]] % 6,
                    self.state[first.mates[i]] % 6,
                )
            };
            let faces = [x as usize, y as usize];
            let j = EDGES
                .iter()
                .position(|&pair| {
                    let home = pair.map(|s| s / 9);
                    home == faces || home == [faces[1], faces[0]]
                })
                .ok_or("Unknown edge")?;
            if !used[j] {
                desired[e] = Some(faces);
                used[j] = true;
                flipped ^= EDGES[j][0] / 9 != faces[0];
            }
        }
        let mut map = [0; 36];
        for (e, &fl) in EDGES.iter().enumerate() {
            let mut pair = match desired[e] {
                Some(pair) => pair,
                None => {
                    let j = used.iter().position(|&b| !b).ok_or("duplicate")?;
                    used[j] = true;
                    EDGES[j].map(|s| s / 9)
                }
            };
            if e == 11 && flipped {
                pair.swap(0, 1);
            }
            map[key(fl)] = pair[0] * 6 + pair[1];
            map[key([fl[1], fl[0]])] = pair[1] * 6 + pair[0];
        }
        Ok(map)
    }

    fn reduce(&mut self, orbits: &[Orbit]) -> Result<(), String> {
        for o in orbits.iter().filter(|o| !o.wing()) {
            let dest = o.destinations(&self.state, false)?;
            let seq = self.orbit_moves(o, dest)?;
            self.phase("centers", "centerComm", seq);
        }
        let map = self.edge_targets(&orbits[0])?;
        for o in orbits.iter().filter(|o| o.wing()) {
            let targets: Vec<_> = o
                .targets(self.n * self.n)
                .into_iter()
                .map(|k| map[k])
                .collect();
            let mut dest = o.assign(&self.state, &targets)?;
            if parity(&dest) {
                self.phase(
                    "ollParity",
                    "ollParityAlg",
                    oll_parity(self.n, o.offsets[0]),
                );
                dest = o.assign(&self.state, &targets)?;
            }
            let seq = self.orbit_moves(o, dest)?;
            self.phase("edges", "edgeComm", seq);
        }
        Ok(())
    }

    // On a reduced even-order cube, sample an actual wing, not the virtual
    // edges that the fast 3×3 skeleton uses for parity.
    fn composite(&self) -> [u8; 54] {
        let n = self.n;
        let pos = [0, n / 2, n - 1];
        std::array::from_fn(|i| self.state[(i / 9 * n + pos[i / 3 % 3]) * n + pos[i % 3]] % 6)
    }

    pub(super) fn corners(&self) -> Result<[usize; 8], String> {
        locations(&self.composite(), &CORNERS)
    }
    fn edges(&self) -> Result<[usize; 12], String> {
        locations(&self.composite(), &EDGES)
    }

    fn cross(&mut self, geo: &Geometry) -> Result<(), String> {
        let outer = turns(geo, FACES);
        let mut active = [0; 4];
        // Duplicate the most recently added edge in unused slots. This
        // keeps the search key fixed-size without constraining other edges.
        for (k, piece) in [5, 4, 7, 6].into_iter().enumerate() {
            active[k..].fill(piece);
            let loc = self.edges()?;
            let initial = active.map(|j| edge(loc[j]));
            let goal = active.map(|j| edge(j * 2));
            self.phase(
                "cross",
                "crossAlg",
                search(initial, &outer, |s| *s == goal)?,
            );
        }
        Ok(())
    }

    fn bottom_corners(&mut self, geo: &Geometry) -> Result<(), String> {
        let pillars = ["R U R' U'", "F U F' U'", "L U L' U'", "B U B' U'"];
        for p in [6, 4, 5, 7] {
            let mut loc = self.corners()?[p];
            if loc == p * 3 {
                continue;
            }
            if loc / 3 >= 4 && loc / 3 != p {
                self.phase("f2lCorners", "sexyMove", alg(pillars[loc / 3 - 4]));
                loc = self.corners()?[p];
            }
            let mut macros = turns(geo, b"U");
            let right = alg(pillars[p - 4]);
            let rev = inverse(&right);
            macros.push(Macro::new(geo, right));
            macros.push(Macro::new(geo, rev));
            let insert = search([corner(loc)], &macros, |s| s[0] == corner(p * 3))?;
            self.phase("f2lCorners", "sexyMove", insert);
        }
        Ok(())
    }

    fn middle_edges(&mut self, geo: &Geometry) -> Result<(), String> {
        let inserts = [
            ["U R U' R' U' F' U F", "U' F' U F U R U' R'"],
            ["U F U' F' U' L' U L", "U' L' U L U F U' F'"],
            ["U L U' L' U' B' U B", "U' B' U B U L U' L'"],
            ["U B U' B' U' R' U R", "U' R' U R U B U' B'"],
        ];
        for p in [8, 11, 10, 9] {
            let mut loc = self.edges()?[p];
            if loc == p * 2 {
                continue;
            }
            if loc / 2 >= 8 && loc / 2 != p {
                self.phase("middleEdges", "midEdgeAlg", alg(inserts[loc / 2 - 8][0]));
                loc = self.edges()?[p];
            }
            let macros = with_u(geo, &inserts[p - 8]);
            let insert = search([edge(loc)], &macros, |s| s[0] == edge(p * 2))?;
            self.phase("middleEdges", "midEdgeAlg", insert);
        }
        Ok(())
    }

    fn top(&mut self, geo: &Geometry) -> Result<(), String> {
        let top = [0, 1, 2, 3];
        let on_up = |s: &[u8; 4]| s.iter().all(|&i| i < 9);
        if self.n >= 3 {
            let edges = self.edges()?;
            let macros = with_u(geo, &["F R U R' U' F'", "F U R U' R' F'"]);
            let seq = search(top.map(|i| edge(edges[i])), &macros, on_up)?;
            self.phase("topCross", "topCrossAlg", seq);
        }
        let corners = self.corners()?;
        let macros = with_u(geo, &["R U R' U R U2 R'", "R U2 R' U' R U' R'"]);
        let seq = search(top.map(|i| corner(corners[i])), &macros, on_up)?;
        self.phase("topCornersOrient", "suneAlg", seq);

        let corners = self.corners()?;
        let goal = top.map(|i| corner(i * 3));
        let macros = with_u(geo, &["R U R' U' R' F R2 U' R' U' R U R' F'"]);
        let seq = search(top.map(|i| corner(corners[i])), &macros, |s| *s == goal)?;
        self.phase("topCornersPerm", "tPermAlg", seq);

        if self.n >= 3 {
            let mut edges = self.edges()?;
            if parity(&edges[..4]) {
                if self.n % 2 == 1 {
                    return Err("Unexpected odd edge parity".into());
                }
                self.phase("pllParity", "pllParityAlg", pll_parity(self.n));
                edges = self.edges()?;
            }
            let macros = with_u(
                geo,
                &["R2 U R U R' U' R' U' R' U R'", "R U' R U R U R U' R' U' R2"],
            );
            let start = [
                corner(self.corners()?[0]),
                edge(edges[0]),
                edge(edges[1]),
                edge(edges[2]),
                edge(edges[3]),
            ];
            let goal = [corner(0), edge(0), edge(2), edge(4), edge(6)];
            self.phase(
                "topEdgesPerm",
                "uPermAlg",
                search(start, &macros, |s| *s == goal)?,
            );
        }
        Ok(())
    }

    pub(super) fn orient_corner(&self, geo: &Geometry) -> Result<Vec<Turn>, String> {
        let rotations = turns(geo, b"xyz");
        search([corner(self.corners()?[6])], &rotations, |s| {
            s[0] == corner(6 * 3)
        })
    }

    pub(super) fn standard(&mut self, orbits: &[Orbit]) -> Result<(), String> {
        let geo = Geometry::cached(3);
        if self.n == 2 {
            let seq = self.orient_corner(&geo)?;
            self.phase("orient", "xyz", seq);
        }
        if self.n >= 4 {
            self.reduce(orbits)?;
        }
        if self.n >= 3 {
            self.cross(&geo)?;
        }
        self.bottom_corners(&geo)?;
        if self.n >= 3 {
            self.middle_edges(&geo)?;
        }
        self.top(&geo)?;
        if self.arrows && !self.solved() {
            if self.n % 2 == 1 {
                self.phase(
                    "arrowCenters",
                    "centerTwistAlg",
                    self.fixed_centers()?.into_iter().flatten().collect(),
                );
            }
            for o in orbits.iter().filter(|o| !o.wing()) {
                let dest = o.destinations(&self.state, true)?;
                let seq = self.orbit_moves(o, dest)?;
                self.phase("arrowCenters", "centerComm", seq);
            }
        }
        Ok(())
    }
}
