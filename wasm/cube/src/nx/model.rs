//! Sticker geometry and rotations in URFDLB order, as in the browser model.
//! Coordinates are doubled so even orders never require floating point.

use super::cycles::{Orbit, orbits};
use std::cell::{OnceCell, RefCell};
use std::fmt::Write;
use std::rc::Rc;

pub(super) const FACES: &[u8; 6] = b"URFDLB";
pub(super) const CORNERS: [[usize; 3]; 8] = [
    [8, 9, 20],
    [6, 18, 38],
    [0, 36, 47],
    [2, 45, 11],
    [29, 26, 15],
    [27, 44, 24],
    [33, 53, 42],
    [35, 17, 51],
];
pub(super) const EDGES: [[usize; 2]; 12] = [
    [5, 10],
    [7, 19],
    [3, 37],
    [1, 46],
    [32, 16],
    [28, 25],
    [30, 43],
    [34, 52],
    [23, 12],
    [21, 41],
    [50, 39],
    [48, 14],
];

type Vector = [i32; 3];
const NORMAL: [Vector; 6] = [
    [0, 1, 0],
    [1, 0, 0],
    [0, 0, 1],
    [0, -1, 0],
    [-1, 0, 0],
    [0, 0, -1],
];
const RIGHT: [Vector; 6] = [
    [1, 0, 0],
    [0, 0, -1],
    [1, 0, 0],
    [1, 0, 0],
    [0, 0, 1],
    [-1, 0, 0],
];
const DOWN: [Vector; 6] = [
    [0, 0, 1],
    [0, -1, 0],
    [0, -1, 0],
    [0, 0, -1],
    [0, -1, 0],
    [0, -1, 0],
];

fn dot(a: Vector, b: Vector) -> i32 {
    a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
}

fn rotate(mut v: Vector, axis: usize, quarter: i32) -> Vector {
    for _ in 0..quarter.rem_euclid(4) {
        let [x, y, z] = v;
        v = match axis {
            0 => [x, -z, y],
            1 => [z, y, -x],
            _ => [-y, x, z],
        };
    }
    v
}

fn direction(face: u8) -> i32 {
    if b"LDBME".contains(&face) { 1 } else { -1 }
}

#[derive(Clone, Copy, Debug, Hash, PartialEq, Eq)]
pub(super) struct Turn {
    pub face: u8,
    pub depth: usize,
    pub wide: bool,
    pub q: u8,
}

impl Turn {
    pub fn new(face: u8, q: u8) -> Self {
        Self {
            face,
            depth: 1,
            wide: false,
            q,
        }
    }

    pub fn layer(n: usize, axis: usize, layer: i32, sign: i32) -> Self {
        let face = if layer == 0 {
            b"MES"
        } else if layer > 0 {
            b"RUF"
        } else {
            b"LDB"
        }[axis];
        let depth = if layer == 0 {
            1
        } else {
            (n + 1 - layer.unsigned_abs() as usize) / 2
        };
        Self {
            face,
            depth,
            wide: false,
            q: if direction(face) == sign { 1 } else { 3 },
        }
    }

    pub fn inverse(self) -> Self {
        Self {
            q: 4 - self.q,
            ..self
        }
    }

    pub fn token(&self) -> String {
        let mut s = String::with_capacity(4);
        self.write_token(&mut s);
        s
    }

    pub fn write_token(&self, s: &mut String) {
        if self.depth > if self.wide { 2 } else { 1 } {
            write!(s, "{}", self.depth).unwrap();
        }
        s.push(self.face as char);
        if self.wide {
            s.push('w');
        }
        if self.q == 2 {
            s.push('2');
        }
        if self.q == 3 {
            s.push('\'');
        }
    }

    // Only internal macros and solver output enter here. User notation,
    // including repetitions, is expanded by the command editor.
    pub fn parse(token: &str) -> Result<Self, String> {
        let (t, q) = if let Some(t) = token.strip_suffix('2') {
            (t, 2)
        } else if let Some(t) = token.strip_suffix('\'') {
            (t, 3)
        } else {
            (token, 1)
        };
        let wide = t.ends_with('w');
        let t = t.strip_suffix('w').unwrap_or(t);
        let face = *t.as_bytes().last().ok_or("Missing face")?;
        if !b"URFDLBMESxyz".contains(&face) {
            return Err("Unknown face".into());
        }
        let depth = if t.len() > 1 {
            t[..t.len() - 1]
                .parse::<usize>()
                .map_err(|_| "Invalid layer")?
        } else if wide {
            2
        } else {
            1
        };
        if depth == 0 || depth > 17 {
            return Err("Invalid layer".into());
        }
        Ok(Self {
            face,
            depth,
            wide,
            q,
        })
    }
}

pub(super) fn alg(s: &str) -> Vec<Turn> {
    s.split_whitespace()
        .map(|t| Turn::parse(t).expect("Invalid built-in formula"))
        .collect()
}

pub(super) fn inverse(moves: &[Turn]) -> Vec<Turn> {
    moves.iter().rev().map(|m| m.inverse()).collect()
}

// Only the appended suffix can introduce new cancellations. Preserve the
// stage boundary even when several consecutive turns cancel at the join.
pub(super) fn simplify(moves: &mut Vec<Turn>, from: usize, appended: usize) {
    let mut len = appended;
    for i in appended..moves.len() {
        let mut t = moves[i];
        if len > from {
            let last = moves[len - 1];
            if (Turn { q: last.q, ..t }) == last {
                len -= 1;
                t.q = (last.q + t.q) % 4;
            }
        }
        if t.q != 0 {
            moves[len] = t;
            len += 1;
        }
    }
    moves.truncate(len);
}

// A quarter turn is a collection of 4-cycles, a half turn a collection
// of swaps. Fixed stickers may still rotate. Keep the handful of values in
// a cycle local to avoid copying each touched sticker through a scratch board.
struct Cycle<const N: usize> {
    slots: [usize; N],
    spin: [u8; N],
}

impl<const N: usize> Cycle<N> {
    fn new(slots: [usize; N], spins: &[u8]) -> Self {
        Self {
            slots,
            spin: slots.map(|i| spins[i]),
        }
    }

    fn apply(&self, state: &mut [u8], arrows: bool) {
        let values = self.slots.map(|i| state[i]);
        for (j, mut v) in values.into_iter().enumerate() {
            if arrows {
                v += self.spin[j];
                if v >= 30 {
                    v -= 24;
                }
            }
            state[self.slots[(j + 1) % N]] = v;
        }
    }
}

pub(super) struct Permutation {
    pub dest: Vec<usize>,
    quarters: Vec<Cycle<4>>,
    halves: Vec<Cycle<2>>,
    fixed: Vec<Cycle<1>>,
}

impl Permutation {
    pub fn apply(&self, state: &mut [u8]) {
        let arrows = state[0] >= 6;
        for cycle in &self.quarters {
            cycle.apply(state, arrows);
        }
        for cycle in &self.halves {
            cycle.apply(state, arrows);
        }
        if arrows {
            for cycle in &self.fixed {
                cycle.apply(state, true);
            }
        }
    }

    fn new(n: usize, positions: &[Vector], turn: Turn) -> Self {
        let mut dest: Vec<_> = (0..positions.len()).collect();
        let mut spins = vec![0; positions.len()];
        let axis = match turn.face {
            b'R' | b'L' | b'M' | b'x' => 0,
            b'U' | b'D' | b'E' | b'y' => 1,
            _ => 2,
        };
        let dir = direction(turn.face);
        let q = dir * turn.q as i32;
        let r = n as i32 - 1;
        let layer = r - 2 * (turn.depth as i32 - 1);
        let frames = NORMAL.map(|v| {
            let normal = rotate(v, axis, q);
            NORMAL.iter().position(|&other| other == normal).unwrap()
        });
        for (i, &p) in positions.iter().enumerate() {
            let affected = match turn.face {
                b'x' | b'y' | b'z' => true,
                b'M' | b'E' | b'S' => p[axis].abs() <= 1,
                _ if turn.wide => -dir * p[axis] >= layer,
                _ => -dir * p[axis] == layer,
            };
            if !affected {
                continue;
            }
            let src = i / (n * n);
            let face = frames[src];
            let next = rotate(p, axis, q);
            let row = (dot(next, DOWN[face]) + r) as usize / 2;
            let col = (dot(next, RIGHT[face]) + r) as usize / 2;
            dest[i] = (face * n + row) * n + col;
            let right = rotate(RIGHT[src], axis, q);
            let spin = match dot(right, RIGHT[face]) {
                1 => 0,
                -1 => 2,
                _ if right == DOWN[face] => 1,
                _ => 3,
            };
            spins[i] = spin * 6;
        }
        let (mut quarters, mut halves, mut fixed) = (vec![], vec![], vec![]);
        // Only emit a cycle from its lowest-numbered sticker.
        for (a, &b) in dest.iter().enumerate() {
            if a == b && spins[a] != 0 {
                fixed.push(Cycle::new([a], &spins));
            } else if a < b {
                let c = dest[b];
                let d = dest[c];
                if c == a {
                    halves.push(Cycle::new([a, b], &spins));
                } else if a < c && a < d {
                    quarters.push(Cycle::new([a, b, c, d], &spins));
                }
            }
        }
        Self {
            dest,
            quarters,
            halves,
            fixed,
        }
    }
}

pub(super) struct Geometry {
    pub n: usize,
    pub positions: Vec<Vector>,
    pub mates: Vec<usize>,
    orbits: OnceCell<Vec<Orbit>>,
    perms: Vec<OnceCell<Permutation>>,
}

// Retain only the last requested order, plus the small 3×3 geometry used
// by teaching formulas and by the reduced skeleton of larger cubes.
thread_local! {
    static CORE: Rc<Geometry> = Rc::new(Geometry::new(3));
    static LAST: RefCell<Option<Rc<Geometry>>> = const { RefCell::new(None) };
}

impl Geometry {
    pub fn cached(n: usize) -> Rc<Self> {
        if n == 3 {
            return CORE.with(Rc::clone);
        }
        LAST.with_borrow_mut(|cached| {
            if let Some(geo) = cached
                && geo.n == n
            {
                return Rc::clone(geo);
            }
            let geo = Rc::new(Self::new(n));
            *cached = Some(Rc::clone(&geo));
            geo
        })
    }

    fn new(n: usize) -> Self {
        let r = n as i32 - 1;
        let positions: Vec<Vector> = (0..6 * n * n)
            .map(|i| {
                let face = i / (n * n);
                let col = (i % n) as i32 * 2 - r;
                let row = (i / n % n) as i32 * 2 - r;
                std::array::from_fn(|a| {
                    NORMAL[face][a] * r + RIGHT[face][a] * col + DOWN[face][a] * row
                })
            })
            .collect();
        // For an edge use the opposite sticker, for a corner link its
        // three stickers into a ring and for a center use itself.
        let mut mates = (0..positions.len()).collect::<Vec<_>>();
        let mut first = vec![usize::MAX; n.pow(3)];
        for (i, &pos) in positions.iter().enumerate() {
            let index = pos
                .into_iter()
                .fold(0, |acc, x| acc * n + ((x + r) / 2) as usize);
            let other = first[index];
            if other == usize::MAX {
                first[index] = i;
            } else {
                mates.swap(i, other);
            }
        }
        Self {
            n,
            positions,
            mates,
            orbits: OnceCell::new(),
            perms: (0..(12 * n + 6) * 3).map(|_| OnceCell::new()).collect(),
        }
    }

    pub fn orbits(&self) -> &[Orbit] {
        self.orbits.get_or_init(|| orbits(self))
    }

    pub fn perm(&self, turn: Turn) -> &Permutation {
        // Twelve face/slice generators per depth and six axes for M,E,S,x,y,z.
        let face = match turn.face {
            b'U' => 0,
            b'R' => 1,
            b'F' => 2,
            b'D' => 3,
            b'L' => 4,
            b'B' => 5,
            b'M' => 6,
            b'E' => 7,
            b'S' => 8,
            b'x' => 9,
            b'y' => 10,
            b'z' => 11,
            _ => unreachable!(),
        };
        let base = if face < 6 {
            (turn.depth - 1) * 12 + usize::from(turn.wide) * 6 + face
        } else {
            self.n * 12 + face - 6
        };
        self.perms[base * 3 + turn.q as usize - 1]
            .get_or_init(|| Permutation::new(self.n, &self.positions, turn))
    }
}

pub(super) fn home(i: usize, value: u8, n: usize) -> usize {
    let (mut row, mut col) = (i / n % n, i % n);
    for _ in 0..value / 6 - 1 {
        (row, col) = (n - 1 - col, row);
    }
    (value as usize % 6 * n + row) * n + col
}

pub(super) fn parity(p: &[usize]) -> bool {
    let mut odd = false;
    for (i, v) in p.iter().enumerate() {
        for other in &p[..i] {
            odd ^= other > v;
        }
    }
    odd
}

pub(super) fn aligned(state: &[u8], n: usize) -> bool {
    let start = if state[0] >= 6 { 6 } else { 0 };
    state
        .iter()
        .enumerate()
        .all(|(i, &v)| start + (i / (n * n)) as u8 == v)
}

// Orient the six centers with at most two whole-cube turns.
pub(super) fn normalize(state: &[u8], n: usize) -> Result<Vec<Turn>, String> {
    let center = (n * n) / 2;
    let initial: [u8; 6] = std::array::from_fn(|f| state[f * n * n + center] % 6);
    if initial == [0, 1, 2, 3, 4, 5] {
        return Ok(vec![]);
    }
    let mut frontier = vec![(initial, vec![])];
    let mut head = 0;
    while head < frontier.len() {
        let (here, path) = frontier[head].clone();
        head += 1;
        for (axis, &face) in b"xyz".iter().enumerate() {
            for q in 1..=3 {
                let next = NORMAL.map(|v| {
                    let prev = rotate(v, axis, q);
                    here[NORMAL.iter().position(|&other| other == prev).unwrap()]
                });
                if frontier.iter().any(|(s, _)| *s == next) {
                    continue;
                }
                let mut seq = path.clone();
                seq.push(Turn::new(face, q as u8));
                if next == [0, 1, 2, 3, 4, 5] {
                    return Ok(seq);
                }
                frontier.push((next, seq));
            }
        }
    }
    Err("centers".into())
}

// Locate each oriented piece by matching its cyclic sequence of colors.
// Result indices encode both physical slot and orientation.
pub(super) fn locations<const W: usize, const N: usize>(
    s: &[u8; 54],
    slots: &[[usize; W]; N],
) -> Result<[usize; N], String> {
    let mut out = [usize::MAX; N];
    for (slot, fl) in slots.iter().enumerate() {
        let mut found = false;
        for ori in 0..W {
            if let Some(id) = slots
                .iter()
                .position(|home| (0..W).all(|k| s[fl[(k + ori) % W]] as usize == home[k] / 9))
            {
                if out[id] != usize::MAX {
                    return Err("duplicate".into());
                }
                out[id] = W * slot + ori;
                found = true;
                break;
            }
        }
        if !found {
            return Err("piece".into());
        }
    }
    Ok(out)
}

pub(super) fn skeleton(state: &[u8], n: usize) -> Result<[u8; 54], String> {
    // Even orders have no central edges. Supply a virtual set with the
    // permutation parity of the corners for the two-phase 3×3 engine.
    let mut s = std::array::from_fn(|i| {
        let (row, col) = (i / 3 % 3, i % 3);
        if n.is_multiple_of(2) && (row == 1 || col == 1) {
            (i / 9) as u8
        } else {
            state[i / 9 * n * n + (row * n + col) * (n - 1) / 2] % 6
        }
    });
    let corners = locations(&s, &CORNERS)?;
    let edges = locations(&s, &EDGES)?;
    if corners.iter().sum::<usize>() % 3 != 0 {
        return Err("twist".into());
    }
    if edges.iter().sum::<usize>() % 2 != 0 {
        return Err("flip".into());
    }
    if parity(&corners) != parity(&edges) {
        if n % 2 == 1 {
            return Err("parity".into());
        }
        s.swap(10, 19);
    }
    Ok(s)
}
