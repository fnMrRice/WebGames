//! Polyhedral puzzles. The renderer exports the static clockwise generators
//! (cube-poly-data.ts). Search, pruning and cycle planning run here in Rust.
use crate::{Solution, nx};
use std::{array, cell::RefCell, collections::HashMap};

type Res<T> = Result<T, String>;
const MODEL_ERR: &str = "Invalid puzzle model";
const STATE_ERR: &str = "Invalid puzzle position";

struct Data<'a>(&'a [i32]);

impl Data<'_> {
    fn index(&mut self, limit: usize) -> Res<usize> {
        let (&value, rest) = self.0.split_first().ok_or(MODEL_ERR)?;
        self.0 = rest;
        if (value as usize) < limit {
            Ok(value as usize)
        } else {
            Err(MODEL_ERR.into())
        }
    }

    fn row<const N: usize>(&mut self, limit: usize) -> Res<[usize; N]> {
        let mut row = [0; N];
        for v in &mut row {
            *v = self.index(limit)?;
        }
        Ok(row)
    }
}

fn solution(moves: Vec<String>) -> Solution {
    Solution {
        moves,
        ..Solution::default()
    }
}

// A turn acts independently on each piece. Indexing by pose then piece keeps
// every hot transition to a single table read per piece, no quaternion math.
struct Turns<const N: usize> {
    names: Vec<String>,
    powers: usize,
    canonical: Vec<[u8; N]>,
    tables: Vec<Vec<[u8; N]>>,
    centers: [bool; N],
    gear_edges: Vec<usize>,
}

impl<const N: usize> Turns<N> {
    fn read(data: &mut Data, rotations: usize, order: usize, gear_edges: Vec<usize>) -> Res<Self> {
        let mut centers = [false; N];
        let mut canonical: Vec<_> = (0..rotations).map(|r| [r as u8; N]).collect();
        for _ in 0..data.index(N + 1)? {
            let i = data.index(N)?;
            centers[i] = true;
            for row in &mut canonical {
                row[i] = data.index(rotations)? as u8;
            }
        }
        let suffixes: &[&str] = match order {
            3 | 12 => &["", "'"],
            4 => &["", "2", "'"],
            5 => &["", "2", "2'", "'"],
            _ => return Err(MODEL_ERR.into()),
        };
        let spins = if gear_edges.is_empty() { 1 } else { 6 };
        let mut tables = Vec::new();
        let mut names = Vec::new();
        for _ in 0..data.index(33)? {
            let base = data.index(128)? as u8 as char;
            let mut cw = vec![[0; N]; rotations * spins];
            for r in 0..rotations {
                let next = data.row::<N>(rotations)?;
                cw[r] = array::from_fn(|i| canonical[next[i]][i]);
                // Encode the six gear tooth offsets alongside the 24 rotations.
                for &i in &gear_edges {
                    let delta = data.index(6)?;
                    for spin in 0..spins {
                        cw[r + spin * rotations][i] =
                            (next[i] + rotations * ((spin + delta) % 6)) as u8;
                    }
                }
            }
            let mut power = cw.clone();
            for t in 1..order {
                // Gear Cube's metric counts only a turn or its inverse.
                if order != 12 || t == 1 || t == order - 1 {
                    let suffix = suffixes[names.len() % suffixes.len()];
                    names.push(format!("{base}{suffix}"));
                    tables.push(power.clone());
                }
                if t + 1 < order {
                    for row in &mut power {
                        for (i, v) in row.iter_mut().enumerate() {
                            *v = cw[*v as usize][i];
                        }
                    }
                }
            }
        }
        Ok(Self {
            names,
            powers: suffixes.len(),
            canonical,
            tables,
            centers,
            gear_edges,
        })
    }

    fn position(&self, input: &[i32]) -> Res<[u8; N]> {
        if input.len() != N + self.gear_edges.len() {
            return Err(STATE_ERR.into());
        }
        let mut state = [0; N];
        for (i, v) in state.iter_mut().enumerate() {
            *v = self.canonical.get(input[i] as usize).ok_or(STATE_ERR)?[i];
        }
        for (edge, &i) in self.gear_edges.iter().enumerate() {
            let spin = input[N + edge];
            if !(0..6).contains(&spin) {
                return Err(STATE_ERR.into());
            }
            state[i] += 24 * spin as u8;
        }
        Ok(state)
    }

    fn next(&self, state: &[u8; N], m: usize) -> [u8; N] {
        let table = &self.tables[m];
        array::from_fn(|i| table[state[i] as usize][i])
    }

    fn apply(&self, state: [u8; N], path: &[usize]) -> [u8; N] {
        path.iter().fold(state, |s, &m| self.next(&s, m))
    }

    fn inverse(&self, m: usize) -> usize {
        m / self.powers * self.powers + (self.powers - 1 - m % self.powers)
    }

    fn output(&self, path: Vec<usize>) -> Solution {
        solution(path.into_iter().map(|m| self.names[m].clone()).collect())
    }

    fn formula(&self, formula: &str) -> Res<Vec<usize>> {
        formula
            .split_whitespace()
            .map(|token| {
                self.names
                    .iter()
                    .position(|name| name == token)
                    .ok_or_else(|| MODEL_ERR.to_string())
            })
            .collect()
    }

    // Merge the adjacent powers at the joins of conjugated three-cycles.
    fn compact(&self, path: impl IntoIterator<Item = usize>) -> Vec<usize> {
        let mut out: Vec<usize> = Vec::new();
        let p = self.powers;
        for m in path {
            if let Some(&last) = out.last().filter(|&&prev| prev / p == m / p) {
                out.pop();
                let amount = (last % p + m % p + 2) % (p + 1);
                if amount != 0 {
                    out.push(m / p * p + amount - 1);
                }
            } else {
                out.push(m);
            }
        }
        out
    }

    // Expand one complete radius at a time. The first intersection has
    // minimum length, including when the two search radii differ.
    fn short(&self, state: [u8; N], depth: usize) -> Option<Solution> {
        self.short_path(state, depth).map(|path| self.output(path))
    }

    fn short_path(&self, state: [u8; N], depth: usize) -> Option<Vec<usize>> {
        if state == [0; N] {
            return Some(Vec::new());
        }
        let mut fwd = Frontier::new(state);
        let mut bwd = Frontier::new([0; N]);
        for _ in 0..depth {
            let (src, dst) = if fwd.remaining() <= bwd.remaining() {
                (&mut fwd, &bwd)
            } else {
                (&mut bwd, &fwd)
            };
            let end = src.nodes.len();
            if src.head == end {
                break;
            }
            for parent in src.head..end {
                let (cur, _, prev) = src.nodes[parent];
                for m in 0..self.tables.len() {
                    if self.inverse(m) == prev {
                        continue;
                    }
                    let next = self.next(&cur, m);
                    let std::collections::hash_map::Entry::Vacant(entry) = src.ids.entry(next)
                    else {
                        continue;
                    };
                    entry.insert(src.nodes.len());
                    src.nodes.push((next, parent, m));
                    if dst.ids.contains_key(&next) {
                        let mut path = fwd.backtrack(&next);
                        path.reverse();
                        path.extend(bwd.backtrack(&next).into_iter().map(|m| self.inverse(m)));
                        return Some(path);
                    }
                }
            }
            src.head = end;
        }
        None
    }

    fn exact(&self, state: &[i32], depth: usize) -> Res<Solution> {
        self.short(self.position(state)?, depth)
            .ok_or_else(|| "Puzzle search limit reached".into())
    }
}

struct Frontier<const N: usize> {
    ids: HashMap<[u8; N], usize>,
    nodes: Vec<([u8; N], usize, usize)>,
    head: usize,
}

impl<const N: usize> Frontier<N> {
    fn new(root: [u8; N]) -> Self {
        Self {
            ids: HashMap::from([(root, 0)]),
            nodes: vec![(root, 0, usize::MAX)],
            head: 0,
        }
    }
    fn remaining(&self) -> usize {
        self.nodes.len() - self.head
    }
    fn backtrack(&self, state: &[u8; N]) -> Vec<usize> {
        let mut i = self.ids[state];
        let mut path = Vec::new();
        while i != 0 {
            path.push(self.nodes[i].2);
            i = self.nodes[i].1;
        }
        path
    }
}

// Skewb and Pyraminx both have four order-three body turns. Build complete
// pattern databases for two independent projections. IDA* then operates on
// pairs of small integer indices and never hashes a search node.
type Body = [u8; 14];

struct Pattern {
    mask: [bool; 14],
    ids: HashMap<Body, usize>,
    next: Vec<[usize; 8]>,
    dist: Vec<u8>,
}

impl Pattern {
    fn build(turns: &Turns<14>, mask: [bool; 14]) -> Res<Self> {
        let mut ids = HashMap::from([([0; 14], 0)]);
        let mut states = vec![[0; 14]];
        let mut dist = vec![0];
        let mut next = Vec::new();
        while next.len() < states.len() {
            let i = next.len();
            let row = array::from_fn(|m| {
                let mut state = turns.next(&states[i], m);
                for j in 0..14 {
                    if !mask[j] {
                        state[j] = 0;
                    }
                }
                *ids.entry(state).or_insert_with(|| {
                    states.push(state);
                    dist.push(dist[i] + 1);
                    states.len() - 1
                })
            });
            next.push(row);
            if states.len() > 12000 {
                return Err(MODEL_ERR.into());
            }
        }
        Ok(Self {
            mask,
            ids,
            next,
            dist,
        })
    }

    fn index(&self, state: &Body) -> Res<usize> {
        let key = array::from_fn(|i| if self.mask[i] { state[i] } else { 0 });
        self.ids.get(&key).copied().ok_or_else(|| STATE_ERR.into())
    }
}

struct SkewbFrame {
    corner: usize,
    rotations: Vec<[usize; 24]>,
    axes: Vec<[usize; 4]>,
}

struct BodySolver {
    turns: Turns<14>,
    tips: Vec<(usize, usize)>,
    frame: Option<SkewbFrame>,
    a: Pattern,
    b: Pattern,
}

impl BodySolver {
    fn read(data: &mut Data, skewb: bool) -> Res<Self> {
        let turns = Turns::<14>::read(data, if skewb { 24 } else { 12 }, 3, vec![])?;
        if turns.names.len() != 16 {
            return Err(MODEL_ERR.into());
        }
        let mut tips = Vec::new();
        let mut frame = None;
        let mut first = turns.centers;
        let mut second = first.map(|v| !v);
        if skewb {
            // Pin UFR for the search, then map the four axes back to the
            // original frame, including solutions using lowercase turns.
            let corner = data.index(14)?;
            second[corner] = false;
            let mut rotations = Vec::new();
            let mut axes = Vec::new();
            for _ in 0..24 {
                rotations.push(data.row(24)?);
                axes.push(data.row(8)?);
            }
            frame = Some(SkewbFrame {
                corner,
                rotations,
                axes,
            });
        } else {
            for m in (8..16).step_by(2) {
                let piece = turns.tables[m][0]
                    .iter()
                    .position(|&r| r != 0)
                    .ok_or(MODEL_ERR)?;
                tips.push((piece, m));
            }
            for i in 0..14 {
                let count = (0..8)
                    .step_by(2)
                    .filter(|&m| turns.tables[m][0][i] != 0)
                    .count();
                first[i] = count == 1 && !tips.iter().any(|&(j, _)| j == i);
                second[i] = count == 2;
            }
        }
        let a = Pattern::build(&turns, first)?;
        let b = Pattern::build(&turns, second)?;
        Ok(Self {
            turns,
            tips,
            frame,
            a,
            b,
        })
    }

    fn search(&self, a: usize, b: usize, depth: u8, prev: usize, path: &mut Vec<usize>) -> bool {
        if a == 0 && b == 0 {
            return true;
        }
        if self.a.dist[a].max(self.b.dist[b]) > depth {
            return false;
        }
        for m in 0..8 {
            if m / 2 == prev {
                continue;
            }
            if self.search(self.a.next[a][m], self.b.next[b][m], depth - 1, m / 2, path) {
                path.push(m);
                return true;
            }
        }
        false
    }

    fn solve(&self, input: &[i32]) -> Res<Solution> {
        let mut state = self.turns.position(input)?;
        let mut axes = [0, 1, 2, 3];
        if let Some(f) = &self.frame {
            let g = state[f.corner] as usize;
            for (i, r) in state.iter_mut().enumerate() {
                *r = self.turns.canonical[f.rotations[g][*r as usize]][i];
            }
            axes = f.axes[g];
        }
        let a = self.a.index(&state)?;
        let b = self.b.index(&state)?;
        let mut path = Vec::new();
        for depth in self.a.dist[a].max(self.b.dist[b])..=11 {
            if self.search(a, b, depth, usize::MAX, &mut path) {
                path.reverse();
                let body = self.turns.apply(state, &path);
                for m in &mut path {
                    *m = 2 * axes[*m / 2] + *m % 2;
                }
                for &(piece, m) in &self.tips {
                    if body[piece] != 0 {
                        path.push(
                            (m..=m + 1)
                                .find(|&t| self.turns.next(&body, t)[piece] == 0)
                                .ok_or(STATE_ERR)?,
                        );
                    }
                }
                return Ok(self.turns.output(path));
            }
        }
        Err(STATE_ERR.into())
    }
}

// Slot permutations are also useful for irregular shapes. Each orbit's
// lookup rows convert a home piece's R possible rotations to local slots.
struct Orbit<const R: usize> {
    width: usize,
    order: Vec<usize>,
    slots: Vec<(usize, [usize; R])>,
    seed: Vec<usize>,
    planner: nx::TriplePlanner,
}

impl<const R: usize> Orbit<R> {
    fn permutation(slots: &[(usize, [usize; R])], state: &[u8]) -> Vec<usize> {
        slots
            .iter()
            .map(|(id, row)| row[state[*id] as usize])
            .collect()
    }

    // Megaminx edges and corners have 60 stickers each. An ordered pair
    // of adjacent faces identifies a sticker for both widths.
    fn megaminx(
        data: &mut Data,
        turns: &Turns<62>,
        faces: &[[usize; 12]],
        width: usize,
        formula: &str,
    ) -> Res<Self> {
        let mut pairs = Vec::new();
        let mut home = [[usize::MAX; 12]; 12];
        let order: Vec<usize> = (0..60).step_by(width).collect();
        for _ in &order {
            let id = data.index(62)?;
            let colors = (0..width)
                .map(|_| data.index(12))
                .collect::<Res<Vec<_>>>()?;
            for j in 0..width {
                let a = colors[j];
                let b = colors[(j + 1) % width];
                home[a][b] = pairs.len();
                pairs.push((id, a, b));
            }
        }
        let mut slots = Vec::new();
        for (id, a, b) in pairs {
            let row = array::from_fn(|r| home[faces[r][a]][faces[r][b]]);
            if row.contains(&usize::MAX) {
                return Err(MODEL_ERR.into());
            }
            slots.push((id, row));
        }
        Self::new(turns, slots, width, turns.formula(formula)?)
    }

    fn new<const N: usize>(
        turns: &Turns<N>,
        slots: Vec<(usize, [usize; R])>,
        width: usize,
        seed: Vec<usize>,
    ) -> Res<Self> {
        let size = slots.len();
        let order = (0..size).step_by(width).collect();
        let cycle = Self::permutation(&slots, &turns.apply([0; N], &seed));
        let first = (0..size).find(|&i| cycle[i] != i).ok_or(MODEL_ERR)?;
        let root = [first, cycle[first], cycle[cycle[first]]];
        let generators = turns
            .tables
            .iter()
            .map(|table| Self::permutation(&slots, &table[0]))
            .collect();
        let planner = nx::TriplePlanner::new(size, root, generators);
        Ok(Self {
            width,
            order,
            slots,
            seed,
            planner,
        })
    }

    fn solve<const N: usize>(&mut self, turns: &Turns<N>, state: &[u8; N]) -> Res<Vec<usize>> {
        let mut dest = vec![usize::MAX; self.slots.len()];
        for (i, to) in Self::permutation(&self.slots, state)
            .into_iter()
            .enumerate()
        {
            if dest[to] != usize::MAX {
                return Err(STATE_ERR.into());
            }
            dest[to] = i;
        }
        let mut path = Vec::new();
        for (_, cycles) in nx::plan_cycles(dest, self.width, &self.order)? {
            for triple in cycles {
                let setup = self.planner.setup(triple)?;
                path.extend(setup.iter().rev().map(|&m| turns.inverse(m)));
                path.extend_from_slice(&self.seed);
                path.extend(setup);
            }
        }
        Ok(path)
    }
}

struct Megaminx {
    turns: Turns<62>,
    edges: Orbit<60>,
    corners: Orbit<60>,
}

impl Megaminx {
    fn read(data: &mut Data) -> Res<Self> {
        let turns = Turns::read(data, 60, 5, vec![])?;
        let faces = (0..60).map(|_| data.row(12)).collect::<Res<Vec<_>>>()?;
        let edges = Orbit::megaminx(data, &turns, &faces, 2, "U F U' F'")?;
        let corners = Orbit::megaminx(data, &turns, &faces, 3, "U F' r F U' F' r' F")?;
        Ok(Self {
            turns,
            edges,
            corners,
        })
    }

    fn solve(&mut self, input: &[i32]) -> Res<Solution> {
        let state = self.turns.position(input)?;
        if let Some(short) = self.turns.short(state, 4) {
            return Ok(short);
        }
        let edges = self.edges.solve(&self.turns, &state)?;
        let corners = self
            .corners
            .solve(&self.turns, &self.turns.apply(state, &edges))?;
        let path = self.turns.compact(edges.into_iter().chain(corners));
        if self.turns.apply(state, &path) != [0; 62] {
            return Err(STATE_ERR.into());
        }
        Ok(self.turns.output(path))
    }
}

// Shape mods share the cube's sticker coordinates. Keep the local directions
// so a solved color arrangement with protruding centers is not accepted.
struct Shape {
    n: usize,
    pieces: usize,
    turns: Option<Turns<26>>,
    stickers: Vec<(usize, [usize; 24])>,
}

impl Shape {
    fn read(data: &mut Data, n: usize) -> Res<Self> {
        let turns = if n == 3 {
            Some(Turns::read(data, 24, 4, vec![])?)
        } else {
            None
        };
        let pieces = n.pow(3) - (n - 2).pow(3);
        let mut stickers = Vec::new();
        for _ in 0..6 * n * n {
            stickers.push((data.index(pieces)?, data.row(24 * n * n)?));
        }
        Ok(Self {
            n,
            pieces,
            turns,
            stickers,
        })
    }

    fn facelets(&self, input: &[i32]) -> Res<Vec<i32>> {
        if input.len() != self.pieces {
            return Err(STATE_ERR.into());
        }
        let mut state = vec![-1; self.stickers.len()];
        for (i, (piece, row)) in self.stickers.iter().enumerate() {
            let &packed = row.get(input[*piece] as usize).ok_or(STATE_ERR)?;
            if state[packed / 4] != -1 {
                return Err(STATE_ERR.into());
            }
            let face = i / (self.n * self.n);
            let spin = if self.n == 2 { 0 } else { 6 * (1 + packed % 4) };
            state[packed / 4] = (face + spin) as i32;
        }
        Ok(state)
    }

    fn solve(&self, input: &[i32], method: &str, mirror: bool) -> Res<Solution> {
        let state = self.facelets(input)?;
        if input.iter().all(|&pose| pose == input[0])
            || (mirror
                && state.chunks_exact(9).all(|face| {
                    face.iter()
                        .enumerate()
                        .all(|(i, &v)| v == face[0] || (i == 4 && v.abs_diff(face[0]) == 12))
                }))
        {
            return Ok(Solution::default());
        }
        if mirror && matches!(method, "layer" | "reduction") {
            return nx::solve(&state, "layer");
        }
        if let Some(turns) = &self.turns
            && let Some(short) = turns.short(turns.position(input)?, 4)
        {
            return Ok(short);
        }
        if mirror {
            return mirror_fast(&state);
        }
        let base = nx::solve(&state, "fast")?;
        if self.n < 4 {
            return Ok(base);
        }
        // The 4x4 / 5x5 shape adapters use lowercase wide moves. A single
        // inner slice is a wide turn followed by its outer face's inverse.
        let mut moves = Vec::new();
        for token in base.moves {
            if let Some(inner) = token.strip_prefix('2') {
                let (face, suffix) = inner.split_at(1);
                let inv = match suffix {
                    "" => "'",
                    "'" => "",
                    "2" => "2",
                    _ => return Err("Unknown slice".into()),
                };
                moves.push(inner.to_ascii_lowercase());
                moves.push(format!("{face}{inv}"));
            } else if token.as_bytes().get(1) == Some(&b'w') {
                moves.push(token.replace('w', "").to_ascii_lowercase());
            } else {
                moves.push(token);
            }
        }
        Ok(solution(moves))
    }
}

// Mirror center bars are invariant under a half turn. Correct only the
// quarter turns using eight-move commutators on adjacent face pairs.
const MIRROR_PAIRS: [(usize, usize, &str); 12] = [
    (0, 1, "M E' M' U M E M' U'"),
    (0, 4, "M E M' U M E' M' U'"),
    (0, 2, "S E S' U S E' S' U'"),
    (0, 5, "S E' S' U S E S' U'"),
    (3, 1, "M' E' M D M' E M D'"),
    (3, 4, "M' E M D M' E' M D'"),
    (3, 2, "S' E S D S' E' S D'"),
    (3, 5, "S' E' S D S' E S D'"),
    (2, 1, "M' S' M F M' S M F'"),
    (2, 4, "M' S M F M' S' M F'"),
    (5, 1, "M S' M' B M S M' B'"),
    (5, 4, "M S M' B M S' M' B'"),
];

fn mirror_fast(state: &[i32]) -> Res<Solution> {
    let plain: Vec<_> = state.iter().map(|&v| v % 6).collect();
    let mut base = nx::solve(&plain, "fast")?;
    let cur = nx::apply(state, &base.moves)?;
    // A uniformly colored cube may already be solved in any global frame.
    // The first corner of each face supplies its local reference direction.
    let mut odd: Vec<usize> = (0..6)
        .filter(|&f| (cur[9 * f + 4] / 6 - cur[9 * f] / 6) % 2 != 0)
        .collect();
    if !odd.len().is_multiple_of(2) {
        return Err(STATE_ERR.into());
    }
    let mut pair = |a, b| -> Res<()> {
        let (_, _, alg) = MIRROR_PAIRS
            .iter()
            .find(|&&(x, y, _)| (a == x && b == y) || (a == y && b == x))
            .ok_or(STATE_ERR)?;
        base.moves.extend(alg.split_whitespace().map(String::from));
        Ok(())
    };
    while let Some(a) = odd.pop() {
        if let Some(i) = odd.iter().position(|&b| a.abs_diff(b) != 3) {
            pair(a, odd.swap_remove(i))?;
        } else {
            let mid = (a + 1) % 3;
            pair(a, mid)?;
            pair(mid, odd.pop().ok_or(STATE_ERR)?)?;
        }
    }
    Ok(base)
}

mod high_pyra;

enum Model {
    Pyra2(Turns<8>),
    Pyra4(high_pyra::Solver<30>),
    Pyra5(high_pyra::Solver<54>),
    Body(BodySolver),
    Gear(Turns<26>, usize),
    Mega(Megaminx),
    Shape(Shape),
}

impl Model {
    fn read(id: &str, source: &[i32]) -> Res<Self> {
        let data = &mut Data(source);
        let model = match id {
            "pyra2" => Self::Pyra2(Turns::read(data, 12, 3, vec![])?),
            "pyra4" => Self::Pyra4(high_pyra::Solver::read(data)?),
            "pyra5" => Self::Pyra5(high_pyra::Solver::read(data)?),
            "pyraminx" | "skewb" => Self::Body(BodySolver::read(data, id == "skewb")?),
            "gear" | "gearcyl" | "gearball" => {
                let edges = data.row::<12>(26)?;
                let depth = data.index(13)?;
                Self::Gear(Turns::read(data, 24, 12, edges.to_vec())?, depth)
            }
            "megaminx" => Self::Mega(Megaminx::read(data)?),
            "mirror" | "mastermorphix" => Self::Shape(Shape::read(data, 3)?),
            "morph2" | "morph4" | "morph5" => {
                Self::Shape(Shape::read(data, (id.as_bytes()[5] - b'0') as usize)?)
            }
            _ => return Err("Unknown puzzle".into()),
        };
        if !data.0.is_empty() {
            return Err(MODEL_ERR.into());
        }
        Ok(model)
    }
}

thread_local! {
    static MODELS: RefCell<HashMap<String,Model>> = RefCell::new(HashMap::new());
}

pub fn solve(id: &str, state: &[i32], method: &str, model: &[i32]) -> Res<Solution> {
    MODELS.with_borrow_mut(|models| {
        let current = match models.entry(id.to_owned()) {
            std::collections::hash_map::Entry::Occupied(e) => e.into_mut(),
            std::collections::hash_map::Entry::Vacant(e) => e.insert(Model::read(id, model)?),
        };
        match current {
            Model::Pyra2(turns) => turns.exact(state, 12),
            Model::Pyra4(pyra) => pyra.solve(state),
            Model::Pyra5(pyra) => pyra.solve(state),
            Model::Body(body) => body.solve(state),
            Model::Gear(turns, depth) => turns.exact(state, *depth),
            Model::Mega(mega) => mega.solve(state),
            Model::Shape(shape) => shape.solve(state, method, id == "mirror"),
        }
    })
}
