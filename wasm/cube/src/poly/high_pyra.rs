//! Position-only 4x4 and 5x5 Pyraminx solutions. The widest turns generate
//! a small joint orbit of the six middle edges and four single face centers.
//! After solving it, adjust the fixed axes and tips, then use three-cycles
//! on the twelve-piece wing and off-axis center orbits.
use super::{Data, MODEL_ERR, Orbit, Res, STATE_ERR, Solution, Turns};

// The model orders bases by depth (tips, two-layer, three-layer, four-layer).
const WIDE: usize = 16;

pub(super) struct Solver<const N: usize> {
    turns: Turns<N>,
    core: Turns<10>,
    core_ids: [usize; 10],
    axes: Vec<(usize, usize)>,
    orbits: Vec<Orbit<12>>,
}

impl<const N: usize> Solver<N> {
    pub(super) fn read(data: &mut Data) -> Res<Self> {
        let turns = Turns::<N>::read(data, 12, 3, vec![])?;
        if turns.tables.len() != if N == 30 { 24 } else { 32 } {
            return Err(MODEL_ERR.into());
        }
        let mut slots = Vec::new();
        let mut groups = Vec::new();
        let mut core_ids = Vec::new();
        let mut fixed = Vec::new();
        for i in 0..N {
            let row = data.row::<12>(N)?;
            slots.push(row);
            let mut orbit = row.to_vec();
            orbit.sort_unstable();
            orbit.dedup();
            match orbit.len() {
                4 if !turns.centers[i] => fixed.push(i),
                4 | 6 => core_ids.push(i),
                12 if orbit[0] == i => groups.push(orbit),
                12 => (),
                _ => return Err(MODEL_ERR.into()),
            }
        }
        let core_ids: [usize; 10] = core_ids.try_into().map_err(|_| MODEL_ERR)?;
        let project = |row: &[u8; N]| core_ids.map(|i| row[i]);
        let core = Turns {
            tables: turns.tables[WIDE..]
                .iter()
                .map(|t| t.iter().map(project).collect())
                .collect(),
            powers: 2,
            names: turns.names[WIDE..].to_vec(),
            canonical: turns.canonical.iter().map(project).collect(),
            centers: core_ids.map(|i| turns.centers[i]),
            gear_edges: vec![],
            reverse: Default::default(),
        };
        let mut axes = Vec::new();
        // Axial pieces are moved by a two-layer turn but not by its tip.
        // Correct them first because these turns also carry the tips.
        for m in (8..16).step_by(2).chain((0..8).step_by(2)) {
            let &id = fixed
                .iter()
                .find(|&&i| turns.tables[m][0][i] != 0 && (m < 8 || turns.tables[m - 8][0][i] == 0))
                .ok_or(MODEL_ERR)?;
            axes.push((id, m));
        }
        // The second 5x5 commutator also cycles five off-axis centers. The
        // final commutator touches only centers, preserving all solved wings.
        let seeds: &[&str] = if N == 30 {
            &["U x U' x'"]
        } else {
            &[
                "U X U' X'",
                "w U' X x' U w' x X'",
                "W w' X w X' w W' X w' X'",
            ]
        };
        let mut orbits = Vec::new();
        for formula in seeds {
            let seed = turns.formula(formula)?;
            let after = turns.apply([0; N], &seed);
            let k = groups
                .iter()
                .position(|group| group.iter().filter(|&&i| after[i] != 0).count() == 3)
                .ok_or(MODEL_ERR)?;
            let group = groups.swap_remove(k);
            let mut rows = Vec::new();
            for &i in &group {
                let mut row = [0; 12];
                for (r, v) in row.iter_mut().enumerate() {
                    *v = group.binary_search(&slots[i][r]).map_err(|_| MODEL_ERR)?;
                }
                rows.push((i, row));
            }
            orbits.push(Orbit::new(&turns, rows, 1, seed)?);
        }
        Ok(Self {
            turns,
            core,
            core_ids,
            axes,
            orbits,
        })
    }

    pub(super) fn solve(&mut self, input: &[i32]) -> Res<Solution> {
        let start = self.turns.position(input)?;
        if let Some(short) = self.turns.short(start, 4) {
            return Ok(short);
        }
        let core = self.core_ids.map(|i| start[i]);
        let mut path = self.core.short_path(core, 20).ok_or(STATE_ERR)?;
        for m in &mut path {
            *m += WIDE;
        }
        let mut state = self.turns.apply(start, &path);
        for &(id, m) in &self.axes {
            if state[id] != 0 {
                let t = (m..=m + 1)
                    .find(|&t| self.turns.next(&state, t)[id] == 0)
                    .ok_or(STATE_ERR)?;
                state = self.turns.next(&state, t);
                path.push(t);
            }
        }
        for orbit in &mut self.orbits {
            let seq = orbit.solve(&self.turns, &state)?;
            state = self.turns.apply(state, &seq);
            path.extend(seq);
        }
        let path = self.turns.compact(path);
        if self.turns.apply(start, &path) != [0; N] {
            return Err(STATE_ERR.into());
        }
        Ok(self.turns.output(path))
    }
}
