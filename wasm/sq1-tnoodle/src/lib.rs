//! WebAssembly entry point for TNoodle's Square-1 two-phase solver
//! (`cs.sq12phase`, ported to Rust by the `tnoodle-rs` project).
//!
//! The cube is passed as the five raw half-layer words used by `FullCube`,
//! in the order `ul, ur, dl, dr, ml`. `sq1_solve` returns the byte length
//! of the solution and stores its UTF-8 bytes for `sq1_result_ptr`.
//!
//! The solver sources are compiled directly from the `tnoodle-rs` Git
//! submodule at `third_party/tnoodle-rs`; only this entry point is local.
//! `FullCube::random` is unused here, but it needs the `RandomSource` trait
//! from `tnoodle-rs` to type-check. The local stub keeps the extracted solver
//! free of TNoodle's random-number and SHA-1 dependencies.

#[allow(dead_code)]
mod java {
    pub trait RandomSource {
        fn next_bits(&mut self, bits: u32) -> i32;
        fn next_int_bounded(&mut self, bound: i32) -> i32;
    }
}

#[allow(dead_code)]
#[allow(unused_imports)]
#[path = "../../../third_party/tnoodle-rs/crates/tnoodle-rs/src/sq12phase/mod.rs"]
mod sq12phase;

use sq12phase::{FullCube, Search};
use std::cell::RefCell;

thread_local! {
    static RESULT: RefCell<Vec<u8>> = RefCell::new(Vec::new());
}

/// Solve a Square-1 state.
///
/// `maxl` is the move limit for the optimal search; `optimal` switches
/// between `Search::solution_opt` (non-zero) and the ordinary two-phase
/// search (zero). Returns -1 when no solution was found.
#[no_mangle]
pub extern "C" fn sq1_solve(
    ul: i32,
    ur: i32,
    dl: i32,
    dr: i32,
    ml: i32,
    maxl: i32,
    optimal: i32,
) -> i32 {
    let mut cube = FullCube::new();
    for (i, word) in [ul, ur, dl, dr].into_iter().enumerate() {
        for j in 0..6 {
            cube.set_piece(i * 6 + j, (word >> ((5 - j) * 4)) & 0xf);
        }
    }
    cube.set_piece(24, ml);

    let mut search = Search::new();
    let answer = if optimal != 0 {
        search.solution_opt(&cube, maxl, 0)
    } else {
        search.solution(&cube, 0)
    };
    let Some(answer) = answer else {
        return -1;
    };
    // Only this WASM instance touches RESULT, and calls are synchronous.
    let bytes = answer.into_bytes();
    let length = bytes.len() as i32;
    RESULT.with(|result| *result.borrow_mut() = bytes);
    length
}

/// Pointer to the solution bytes produced by the last successful `sq1_solve`.
#[no_mangle]
pub extern "C" fn sq1_result_ptr() -> *const u8 {
    RESULT.with(|result| result.borrow().as_ptr())
}
