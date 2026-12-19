//! SQ-0. Search backwards once for all starting positions. Exactly k
//! slashes must be used by every pair, even if some are already solved.

use super::*;

const MAX_SLASHES: usize = 16;

fn unrank(mut rank: usize) -> Perm {
    let mut available = [0, 1, 2, 3, 4, 5, 6, 7];
    let mut divisor = PERMS;
    from_fn(|i| {
        divisor /= 8 - i;
        let j = rank / divisor;
        rank %= divisor;
        let piece = available[j];
        available[j..].rotate_left(1);
        piece
    })
}

fn turn(mut perm: Perm, r: u8) -> Perm {
    perm[..4].rotate_left((r / 4) as usize);
    perm[4..].rotate_right((r % 4) as usize);
    perm
}

struct Tables {
    // cost[k][i] is the fewest rotations needed for permutation i given k slashes.
    cost: Vec<Vec<u8>>,
    slash: Vec<usize>,
    // Bidirectional mapping between permutation rank and the 16
    // positions in its rotation orbit, reused during reconstruction.
    orbit: Vec<u16>,
    groups: Vec<[u16; 16]>,
}

static TABLES: LazyLock<Tables> = LazyLock::new(|| {
    let mut slash = vec![usize::MAX; PERMS];
    let mut groups = Vec::with_capacity(PERMS / 16);
    let mut orbit = vec![0u16; PERMS];
    for i in 0..PERMS {
        if slash[i] != usize::MAX {
            continue;
        }
        let perm = unrank(i);
        let base = groups.len() * 16;
        groups.push(from_fn(|r| {
            let mut p = turn(perm, r as u8);
            let index = rank(p);
            p.swap(0, 5);
            p.swap(1, 4);
            slash[index] = rank(p);
            orbit[index] = (base + r) as u16;
            index as u16
        }));
    }
    // Within a rotation orbit every distinct state costs exactly one move
    // from every other. A shared minimum replaces 16 independent searches.
    let mut cost = vec![vec![u8::MAX; PERMS]; MAX_SLASHES + 1];
    cost[0][0] = 0;
    for k in 0..=MAX_SLASHES {
        if k > 0 {
            for (i, &s) in slash.iter().enumerate() {
                cost[k][i] = cost[k - 1][s];
            }
        }
        let layer = &mut cost[k];
        for group in &groups {
            let best = group
                .iter()
                .map(|&i| layer[i as usize])
                .min()
                .unwrap()
                .saturating_add(1);
            for &i in group {
                let i = i as usize;
                layer[i] = layer[i].min(best);
            }
        }
    }
    Tables {
        cost,
        slash,
        orbit,
        groups,
    }
});

pub(super) fn solve(state: &[i32], equator: Option<u8>, staged: bool) -> Result<Plan> {
    let mut pairs: Vec<_> = state
        .chunks_exact(8)
        .map(|s| rank(from_fn(|i| s[i] as u8)))
        .collect();
    if pairs.iter().all(|&p| p == 0) && equator != Some(1) {
        return Ok(Plan::default());
    }
    let Tables {
        cost,
        slash,
        orbit,
        groups,
    } = &*TABLES;
    let count = (0..=MAX_SLASHES)
        .filter(|&k| staged || equator.is_none_or(|mid| k % 2 == mid as usize))
        .filter(|&k| pairs.iter().all(|&p| cost[k][p] != u8::MAX))
        .min_by_key(|&k| k + pairs.iter().map(|&p| cost[k][p] as usize).sum::<usize>())
        .ok_or("Unreachable SQ-0 state")?;
    let mut moves = Vec::new();
    for k in (0..=count).rev() {
        for (pair, index) in pairs.iter_mut().enumerate() {
            let pos = orbit[*index] as usize;
            let group = &groups[pos / 16];
            for r in 0..16 {
                // Add the two quarter-turn counts independently, modulo four.
                let next = ((pos + r) & 3) | ((pos + (r & 12)) & 12);
                let rotated = group[next] as usize;
                let rest = if k > 0 {
                    cost[k - 1][slash[rotated]]
                } else if rotated == 0 {
                    0
                } else {
                    u8::MAX
                };
                if rest.saturating_add(u8::from(r != 0)) == cost[k][*index] {
                    if r != 0 {
                        moves.push(Rotate(
                            pair,
                            angle((r / 4) as i8, 4),
                            angle((r % 4) as i8, 4),
                        ));
                    }
                    *index = if k == 0 { rotated } else { slash[rotated] };
                    break;
                }
            }
        }
        if k > 0 {
            moves.push(Slash);
        }
    }
    let mut plan = Plan::default();
    if staged {
        plan.stage("sqCorners", "sqCornerAlg", moves);
        if equator.is_some_and(|mid| mid as usize != count % 2) {
            plan.stage("sqEdges", "sqMidAlg", [Slash, Rotate(0, 2, 0)].repeat(3));
        }
    } else {
        plan.moves = moves;
    }
    Ok(plan)
}
