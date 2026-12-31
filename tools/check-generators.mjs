// After npm run build, run node tools/check-generators.mjs for the extended seed sweep.
import cases from '../tests/generator-cases.cjs';

let regular = 0;
let reserve = 0;
const failures = [];

function check(name, game, difficulty, seed, budget) {
  try {
    const puzzle = game.generate(difficulty, seed, budget);
    cases.verify(name, puzzle);
  } catch (error) {
    const mode = budget === 0 ? 'zero budget' : 'default budget';
    failures.push(`${name} ${difficulty} ${seed} (${mode}): ${error.message}`);
  }
}

for (const [name, game] of Object.entries(cases.games)) {
  for (const difficulty of ['easy', 'medium', 'hard']) {
    const samples = name === 'Stars' && difficulty === 'hard' ? 100 : 10;
    for (let i = 0; i < samples; i++) {
      check(name, game, difficulty, 'CASE' + i);
      regular++;
    }
    // Unruly has a single path. Keep its CASE0 control in the audit matrix.
    check(name, game, difficulty, 'CASE0', 0);
    reserve++;
  }
  console.log(`${name} checked`);
}

console.log(`${regular} regular, ${reserve} zero-budget (including 3 Unruly controls), ${failures.length} failures`);
if (failures.length) {
  console.error(failures.join('\n'));
  process.exitCode = 1;
}
