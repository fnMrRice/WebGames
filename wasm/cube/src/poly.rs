//! Polyhedral puzzles. The renderer exports the static clockwise generators
//! (cube-poly-data.ts). Search, pruning and cycle planning run here in Rust.
use crate::{Solution, nx};
use std::{
    array,
    cell::{OnceCell, RefCell},
    collections::HashMap,
};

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
    reverse: OnceCell<Frontier<N>>,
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
            reverse: OnceCell::new(),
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

    // All requests share the same solved half of a meet-in-the-middle
    // search. Keep the complete small radius in the worker. A forward hit
    // at layer k then gives a shortest solution of length k + radius.
    fn short(&self, state: [u8; N], depth: usize) -> Option<Solution> {
        self.short_path(state, depth).map(|path| self.output(path))
    }

    fn short_path(&self, state: [u8; N], depth: usize) -> Option<Vec<usize>> {
        if state == [0; N] {
            return Some(Vec::new());
        }
        // A Megaminx turn moves five corners and five edges. No four
        // turns can restore more than 40 displaced pieces.
        if N == 62 && state.iter().filter(|&&s| s != 0).count() > 10 * depth {
            return None;
        }
        let radius = (depth / 2).min(if N == 10 { 4 } else { 6 });
        let bwd = self.reverse.get_or_init(|| {
            let mut tree = Frontier::new([0; N]);
            for _ in 0..radius {
                tree.expand(self, None);
                if tree.head == tree.nodes.len() {
                    break;
                }
            }
            tree
        });
        let finish = |mut path: Vec<usize>, hit| {
            path.extend(bwd.backtrack(hit).into_iter().map(|m| self.inverse(m)));
            path
        };
        if let Some(&hit) = bwd.ids.get(&state) {
            return Some(finish(Vec::new(), hit));
        }
        if bwd.head == bwd.nodes.len() {
            return None;
        }
        if depth == 4 {
            // A two-ply scan needs no forward queue or visited map. Probe
            // the prefix filter before evaluating the full second turn.
            let first: Vec<_> = (0..self.tables.len())
                .map(|m| self.next(&state, m))
                .collect();
            for (m, s) in first.iter().enumerate() {
                if let Some(&hit) = bwd.ids.get(s) {
                    return Some(finish(vec![m], hit));
                }
            }
            for (m, s) in first.iter().enumerate() {
                for (t, table) in self.tables.iter().enumerate() {
                    if m / self.powers == t / self.powers {
                        continue;
                    }
                    let idx = prefix::<N>(|i| table[s[i] as usize][i]);
                    if bwd.prefix[idx]
                        && let Some(&hit) = bwd.ids.get(&self.next(s, t))
                    {
                        return Some(finish(vec![m, t], hit));
                    }
                }
            }
            return None;
        }
        let mut fwd = Frontier::new(state);
        for _ in radius..depth {
            if let Some((id, hit)) = fwd.expand(self, Some(bwd)) {
                let mut path = fwd.backtrack(id);
                path.reverse();
                return Some(finish(path, hit));
            }
            if fwd.head == fwd.nodes.len() {
                break;
            }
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
    prefix: Vec<bool>,
}

// A cheap rejection filter only. Always verify the complete position on
// a hit, including when two different prefixes share the same bucket.
fn prefix<const N: usize>(pose: impl Fn(usize) -> u8) -> usize {
    let mut key = 0u32;
    for k in 0..6 {
        key = key.wrapping_mul(61).wrapping_add(pose(k * N / 6) as u32);
    }
    (key.wrapping_mul(0x9e3779b1) >> 19) as usize
}

impl<const N: usize> Frontier<N> {
    fn new(root: [u8; N]) -> Self {
        Self {
            ids: HashMap::from([(root, 0)]),
            nodes: vec![(root, 0, usize::MAX)],
            head: 0,
            prefix: vec![false; 8192],
        }
    }
    fn expand(&mut self, turns: &Turns<N>, other: Option<&Self>) -> Option<(usize, usize)> {
        let end = self.nodes.len();
        for parent in self.head..end {
            let (cur, _, prev) = self.nodes[parent];
            for m in 0..turns.tables.len() {
                if turns.inverse(m) == prev {
                    continue;
                }
                let next = turns.next(&cur, m);
                let std::collections::hash_map::Entry::Vacant(entry) = self.ids.entry(next) else {
                    continue;
                };
                let id = self.nodes.len();
                entry.insert(id);
                self.nodes.push((next, parent, m));
                let idx = prefix::<N>(|i| next[i]);
                if let Some(tree) = other {
                    if tree.prefix[idx]
                        && let Some(&hit) = tree.ids.get(&next)
                    {
                        return Some((id, hit));
                    }
                } else {
                    self.prefix[idx] = true;
                }
            }
        }
        self.head = end;
        None
    }
    fn backtrack(&self, mut i: usize) -> Vec<usize> {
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

struct PatternNode {
    next: [u16; 8],
    distance: u8,
    closer: u8,
    level: u8,
}

impl PatternNode {
    // With one unit of slack a move may maintain this bound. With two
    // units of slack even an uphill move cannot exceed it.
    fn allowed(&self, depth: u8) -> u8 {
        match depth - self.distance {
            0 => self.closer,
            1 => self.level,
            _ => u8::MAX,
        }
    }
}

struct Pattern {
    pieces: [usize; 8],
    keys: Vec<u64>,
    ids: Vec<u16>,
    nodes: Vec<PatternNode>,
}

impl Pattern {
    // At most seven pieces, one byte per pose. Store a dense node index
    // per bucket and compare the full projected key on collisions.
    fn bucket(&self, key: u64) -> usize {
        let mask = self.ids.len() - 1;
        let mut i = (key.wrapping_mul(0x9e3779b97f4a7c15) >> (64 - self.ids.len().trailing_zeros()))
            as usize;
        loop {
            let id = self.ids[i];
            if id == u16::MAX || self.keys[id as usize] == key {
                return i;
            }
            i = (i + 1) & mask;
        }
    }

    fn build(turns: &Turns<14>, mask: [bool; 14], capacity: usize) -> Res<Self> {
        let selected: Vec<usize> = (0..14).filter(|&i| mask[i]).collect();
        if !(1..=8).contains(&selected.len()) {
            return Err(MODEL_ERR.into());
        }
        // Padding with the first tracked piece keeps the transition fixed-size.
        let pieces = array::from_fn(|i| selected.get(i).copied().unwrap_or(selected[0]));
        let mut table = Self {
            pieces,
            keys: vec![0],
            ids: vec![u16::MAX; capacity],
            nodes: Vec::new(),
        };
        table.ids[0] = 0;
        let mut distances = vec![0];
        while table.nodes.len() < table.keys.len() {
            let i = table.nodes.len();
            let pose = table.keys[i].to_le_bytes();
            let distance = distances[i];
            let mut node = PatternNode {
                next: [0; 8],
                distance,
                closer: 0,
                level: 0,
            };
            for (m, cw) in turns.tables[..8].iter().enumerate() {
                let key = u64::from_le_bytes(array::from_fn(|j| cw[pose[j] as usize][pieces[j]]));
                let slot = table.bucket(key);
                if table.ids[slot] == u16::MAX {
                    if table.keys.len() >= capacity / 2 {
                        return Err(MODEL_ERR.into());
                    }
                    table.ids[slot] = table.keys.len() as u16;
                    table.keys.push(key);
                    distances.push(distance + 1);
                }
                let id = table.ids[slot];
                node.next[m] = id;
                if distances[id as usize] < distance {
                    node.closer |= 1 << m;
                }
                if distances[id as usize] <= distance {
                    node.level |= 1 << m;
                }
            }
            table.nodes.push(node);
        }
        Ok(table)
    }

    fn index(&self, state: &Body) -> Res<usize> {
        let key = u64::from_le_bytes(self.pieces.map(|i| state[i]));
        let id = self.ids[self.bucket(key)];
        if id == u16::MAX {
            Err(STATE_ERR.into())
        } else {
            Ok(id as usize)
        }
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
        // Axial twists / center permutations have 81 / 360 states.
        // The larger edge or corner projection has at most 11,520.
        let a = Pattern::build(&turns, first, 1024)?;
        let b = Pattern::build(&turns, second, 32768)?;
        Ok(Self {
            turns,
            tips,
            frame,
            a,
            b,
        })
    }

    fn search(&self, a: usize, b: usize, depth: u8, axes: u8, path: &mut Vec<usize>) -> bool {
        if a == 0 && b == 0 {
            return true;
        }
        let x = &self.a.nodes[a];
        let y = &self.b.nodes[b];
        let mut moves = axes & x.allowed(depth) & y.allowed(depth);
        while moves != 0 {
            let m = moves.trailing_zeros() as usize;
            moves &= moves - 1;
            if self.search(
                x.next[m] as usize,
                y.next[m] as usize,
                depth - 1,
                !(3 << (m & !1)),
                path,
            ) {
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
        for depth in self.a.nodes[a].distance.max(self.b.nodes[b].distance)..=11 {
            if self.search(a, b, depth, u8::MAX, &mut path) {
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
        let planner = nx::TriplePlanner::new(size, root, generators, width);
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
    // All three Gear shapes have identical edge gearing and permutations.
    // Share one reverse tree when the user switches between the three skins.
    let id = match id {
        "gearball" | "gearcyl" => "gear",
        _ => id,
    };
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
