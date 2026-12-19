//! One solver instance per Web Worker. Tables and request buffers live across solves.
use std::cell::RefCell;
use std::fmt::Write;

// Compile the two TNoodle search engines directly from the pinned submodule.
// Neither random scramble generation nor a thread pool is needed in a worker.
#[allow(dead_code)]
mod java {
    pub trait RandomSource {
        fn next_bits(&mut self, bits: u32) -> i32;
        fn next_int_bounded(&mut self, bound: i32) -> i32;
    }
}

mod parallel {
    pub fn join<A, B>(a: impl FnOnce() -> A, b: impl FnOnce() -> B) -> (A, B) {
        (a(), b())
    }
}

#[allow(dead_code, unused_imports)]
#[path = "../../../third_party/tnoodle-rs/crates/tnoodle-rs/src/min2phase/mod.rs"]
mod min2phase;
#[allow(dead_code, unused_imports)]
#[path = "../../../third_party/tnoodle-rs/crates/tnoodle-rs/src/sq12phase/mod.rs"]
mod sq12phase;

mod nx;
mod poly;
mod sq;

#[derive(Default, Debug, Clone)]
pub struct Solution {
    pub moves: Vec<String>,
    pub stages: Vec<Stage>,
}

#[derive(Default, Debug, Clone)]
pub struct Stage {
    pub phase: String,
    pub formula: String,
    pub start: usize,
    pub count: usize,
    pub layer: usize,
}

pub fn solve333(facelets: &str) -> Result<Vec<String>, String> {
    // The plain search counts probes. SearchWca uses a wall clock unavailable
    // on wasm32-unknown-unknown.
    // One extra turn of headroom in phase two reduces high-percentile
    // search time for the fast method. See docs/cube-solver-performance.md.
    let answer = min2phase::Search::new().solution(facelets, 22, 1_000_000, 0, 0);
    if answer.starts_with("Error") {
        return Err(format!("min2phase: {answer}"));
    }
    Ok(answer.split_ascii_whitespace().map(String::from).collect())
}

// Called in a worker when a user focuses the fast solver. LazyLock also
// serves a direct solve when no pointer/focus event precedes the click.
#[unsafe(no_mangle)]
pub extern "C" fn cube_init_333() {
    min2phase::Search::init();
}

// The UI sends canonical move tokens from the original scramble and the
// committed turns. Consecutive powers of the same generator can be combined.
fn inverse(history: &str, order: u8) -> Vec<String> {
    let mut out: Vec<(&str, u8)> = Vec::new();
    for token in history.split_ascii_whitespace().rev() {
        let base = token.trim_end_matches(['2', '\'']);
        let q = match &token[base.len()..] {
            "'" => 1,
            "2'" => 2,
            "2" => order - 2,
            _ => order - 1,
        };
        if let Some((_, turns)) = out.last_mut().filter(|p| p.0 == base) {
            *turns = (*turns + q) % order;
            if *turns == 0 {
                out.pop();
            }
        } else {
            out.push((base, q));
        }
    }
    out.into_iter()
        .map(|(base, q)| {
            let suffix = match q {
                1 => "",
                x if x == order - 1 => "'",
                2 => "2",
                _ => "2'",
            };
            format!("{base}{suffix}")
        })
        .collect()
}

fn reverse_path(id: &str, state: &[i32], history: &str) -> Option<Vec<String>> {
    if history.is_empty() {
        return None;
    }
    let moves = match id {
        "cube" if state.len() != 54 || state[0] >= 6 => {
            let path = inverse(history, 4);
            // The dedicated pocket-cube search usually beats an inverted
            // scramble. Keep only genuinely short shortcuts on that puzzle.
            let limit = if state.len() == 24 {
                3
            } else {
                state.len() * 8 / 6
            };
            if path.len() > limit {
                return None;
            }
            path
        }
        "mirror" => {
            let path = inverse(history, 4);
            if path.len() > 28 {
                return None;
            }
            path
        }
        "megaminx" => inverse(history, 5),
        "pyra4" | "pyra5" => inverse(history, 3),
        "morph4" | "morph5" => inverse(history, 4),
        "sq0_4" | "sq0_5" | "sq0_6" => sq::reverse(id, history).ok()?,
        _ if id.starts_with("sq2_") || id.starts_with("ssq_") => sq::reverse(id, history).ok()?,
        _ => return None,
    };
    (!moves.is_empty()).then_some(moves)
}

fn solve(
    id: &str,
    method: &str,
    state: &[i32],
    model: &[i32],
    history: &str,
) -> Result<(Solution, bool), String> {
    if method == "fast"
        && let Some(moves) = reverse_path(id, state, history)
    {
        return Ok((
            Solution {
                moves,
                stages: vec![],
            },
            true,
        ));
    }
    let solution = if id == "cube" {
        nx::solve(state, method)?
    } else if id.starts_with("sq") || id.starts_with("ssq") {
        sq::solve(id, state, method)?
    } else {
        poly::solve(id, state, method, model)?
    };
    Ok((solution, false))
}

thread_local! {
    static INPUT: RefCell<Vec<i32>> = const { RefCell::new(Vec::new()) };
    static OUTPUT: RefCell<String> = const { RefCell::new(String::new()) };
}

// Flat input of i32s: state, optional adapter tables, then ASCII
// "puzzle\nmethod\nhistory". No pointers received from JS are dereferenced.
#[unsafe(no_mangle)]
pub extern "C" fn cube_prepare(len: usize) -> *mut i32 {
    INPUT.with_borrow_mut(|input| {
        input.resize(len, 0);
        input.as_mut_ptr()
    })
}

fn request(input: &[i32], state_len: usize, model_len: usize) -> Result<(Solution, bool), String> {
    let (state, rest) = input
        .split_at_checked(state_len)
        .ok_or("Bad state length")?;
    let (model, header) = rest.split_at_checked(model_len).ok_or("Bad model length")?;
    let text: String = header.iter().map(|&v| v as u8 as char).collect();
    let mut fields = text.splitn(3, '\n');
    let id = fields.next().unwrap_or_default();
    let method = fields.next().ok_or("Missing method")?;
    let history = fields.next().unwrap_or_default();
    solve(id, method, state, model, history)
}

// Reply: origin + newline, space-delimited moves and one tab-delimited
// record per stage. All fields are internal identifiers or move notation.
#[unsafe(no_mangle)]
pub extern "C" fn cube_solve(state_len: usize, model_len: usize) -> usize {
    let result = INPUT.with_borrow(|input| request(input, state_len, model_len));
    OUTPUT.with_borrow_mut(|out| {
        out.clear();
        match result {
            Ok((solution, reversed)) => {
                out.push_str(if reversed { "reverse\n" } else { "solve\n" });
                for (i, token) in solution.moves.iter().enumerate() {
                    if i > 0 {
                        out.push(' ');
                    }
                    out.push_str(token);
                }
                for s in solution.stages {
                    write!(
                        out,
                        "\n{}\t{}\t{}\t{}\t{}",
                        s.start, s.count, s.layer, s.phase, s.formula
                    )
                    .unwrap();
                }
            }
            Err(e) => {
                out.push_str("error\n");
                out.push_str(&e);
            }
        }
        out.len()
    })
}

#[unsafe(no_mangle)]
pub extern "C" fn cube_result_ptr() -> *const u8 {
    OUTPUT.with_borrow(|out| out.as_ptr())
}
