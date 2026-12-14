// The order here is also the order of the cards in the lobby.
const games: readonly Game[] = [
  ...sudokuGames(),
  minesGame(),
  ...nonogramGames(),
];

launch(games);
