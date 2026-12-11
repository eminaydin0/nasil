import { Crown, Plus, RotateCcw, Trash2 } from 'lucide-react';
import { tool } from '../toolStyles';
import { MAX_PLAYERS, SCORE_RULES, leaders, playerTotal } from '../../../lib/isimSehirHayvan';

let idSeed = Date.now();
const newId = () => `p${(idSeed += 1).toString(36)}`;

export default function IshPuan({ game, patch }) {
  const { players, rounds, categories } = game;
  const leaderIds = new Set(leaders(rounds, players));
  const maxPerRound = categories.length * SCORE_RULES.unique;

  const renamePlayer = (id, name) => {
    patch((prev) => ({ players: prev.players.map((p) => (p.id === id ? { ...p, name: name.slice(0, 20) } : p)) }));
  };

  const addPlayer = () => {
    if (players.length >= MAX_PLAYERS) return;
    patch((prev) => ({ players: [...prev.players, { id: newId(), name: `Oyuncu ${prev.players.length + 1}` }] }));
  };

  const removePlayer = (id) => {
    if (players.length <= 1) return;
    patch((prev) => ({ players: prev.players.filter((p) => p.id !== id) }));
  };

  const setScore = (roundIndex, playerId, raw) => {
    const digits = String(raw).replace(/[^\d]/g, '').slice(0, 3);
    patch((prev) => ({
      rounds: prev.rounds.map((round, i) =>
        i === roundIndex
          ? { ...round, scores: { ...round.scores, [playerId]: digits === '' ? '' : Number(digits) } }
          : round
      ),
    }));
  };

  const newGame = () => {
    if (rounds.length > 0 && !window.confirm('Yeni oyun başlasın mı? Turlar ve puanlar silinir, oyuncular kalır.')) return;
    patch({ rounds: [], used: [] });
  };

  return (
    <div className="ish-scores">
      <p className="ish-rule">
        Her kategori için: <strong>farklı cevap {SCORE_RULES.unique}</strong>, başkasıyla{' '}
        <strong>aynı cevap {SCORE_RULES.shared}</strong>, boş ya da yanlış <strong>{SCORE_RULES.empty}</strong>. Bir turda en
        fazla {maxPerRound} puan.
      </p>

      <div className="ish-table-wrap">
        <table className="ish-table">
          <thead>
            <tr>
              <th scope="col" className="ish-table-letter">
                Harf
              </th>
              {players.map((p) => (
                <th scope="col" key={p.id}>
                  <div className="ish-player-head">
                    <input
                      value={p.name}
                      onChange={(e) => renamePlayer(p.id, e.target.value)}
                      aria-label="Oyuncu adı"
                      className="ish-player-input"
                    />
                    {players.length > 1 ? (
                      <button type="button" onClick={() => removePlayer(p.id)} aria-label={`${p.name} oyuncusunu çıkar`}>
                        <Trash2 size={13} aria-hidden />
                      </button>
                    ) : null}
                  </div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rounds.length === 0 ? (
              <tr>
                <td colSpan={players.length + 1} className="ish-empty">
                  Oyun sekmesinde harf çektikçe turlar burada açılır.
                </td>
              </tr>
            ) : (
              rounds.map((round, i) => (
                <tr key={`${round.letter}-${i}`}>
                  <th scope="row" className="ish-table-letter">
                    {round.letter}
                  </th>
                  {players.map((p) => (
                    <td key={p.id}>
                      <input
                        type="text"
                        inputMode="numeric"
                        value={round.scores?.[p.id] ?? ''}
                        onChange={(e) => setScore(i, p.id, e.target.value)}
                        className={tool.tableInput}
                        aria-label={`${round.letter} turu, ${p.name} puanı`}
                        placeholder="0"
                      />
                    </td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
          <tfoot>
            <tr>
              <th scope="row" className="ish-table-letter">
                Toplam
              </th>
              {players.map((p) => (
                <td key={p.id} className={leaderIds.has(p.id) ? 'ish-total ish-total--lead' : 'ish-total'}>
                  {leaderIds.has(p.id) ? <Crown size={14} aria-label="Önde" /> : null}
                  {playerTotal(rounds, p.id)}
                </td>
              ))}
            </tr>
          </tfoot>
        </table>
      </div>

      <div className="ish-score-actions">
        <button type="button" onClick={addPlayer} className={tool.secondaryBtn} disabled={players.length >= MAX_PLAYERS}>
          <Plus size={16} aria-hidden />
          Oyuncu ekle
        </button>
        <button type="button" onClick={newGame} className={tool.secondaryBtn}>
          <RotateCcw size={16} aria-hidden />
          Yeni oyun
        </button>
      </div>
    </div>
  );
}
