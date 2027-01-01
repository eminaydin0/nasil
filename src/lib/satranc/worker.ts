import { chooseMove, hintMove } from './bot';

/** Düşünme ayrı iş parçacığında yapılır: kamera ve taşlar takılmaz. */
self.onmessage = ({ data }) => {
  const move = data.hint ? hintMove(data.moves) : chooseMove(data.moves, data.level);
  self.postMessage({ id: data.id, move });
};
