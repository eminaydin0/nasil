import { chooseMove, hintMove } from './bot';

/** Düşünme ayrı iş parçacığında yapılır: kamera ve taşlar takılmaz. */
self.onmessage = ({ data }) => {
  const move = data.hint ? hintMove(data.moves, data.fen) : chooseMove(data.moves, data.level, { fen: data.fen });
  self.postMessage({ id: data.id, move });
};
