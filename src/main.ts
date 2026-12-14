// The order here is also the order of the cards in the lobby.
const games: readonly Game[] = [
  sudokuGame(),
  minesGame(),
];

launch(games);
