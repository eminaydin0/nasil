import { Lightbulb, BookOpen, ListOrdered, Sparkles } from 'lucide-react';
import RuleVoteBar from './RuleVoteBar';
import SectionHead from './SectionHead';
import { useRuleVotes } from '../../hooks/useRuleVotes';

export default function GameContent({ game }) {
  const rules = Array.isArray(game?.rules) ? game.rules : [];
  const tips = Array.isArray(game?.tips) ? game.tips : [];
  const description = String(game?.description || '').trim();
  const name = game?.name || 'Bu oyun';
  const ruleVotes = useRuleVotes(rules.length > 0 ? game?.id : null);

  return (
    <>
      {description && (
        <article id="nedir" className="gd-card gd-section">
          <SectionHead icon={BookOpen} title={`${name} nedir?`} />
          <p className="game-description gd-prose">{description}</p>
        </article>
      )}

      {rules.length > 0 && (
        <article id="nasil-oynanir" className="game-rules gd-card gd-section">
          <SectionHead
            icon={ListOrdered}
            title={`${name} nasıl oynanır?`}
            subtitle={`${rules.length} adımda ${name}`}
          />
          <ol className="gd-steps">
            {rules.map((rule, index) => (
              <li key={index} id={`adim-${index + 1}`} className="gd-step scroll-mt-28">
                <span className="gd-step-num" aria-hidden="true">{index + 1}</span>
                <div className="gd-step-body">
                  <p className="gd-step-text">{rule}</p>
                  {ruleVotes.available && (
                    <RuleVoteBar
                      ruleIndex={index}
                      counts={ruleVotes.counts[index]}
                      myVote={ruleVotes.mine[index] || 0}
                      pending={ruleVotes.pending}
                      onVote={ruleVotes.vote}
                    />
                  )}
                </div>
              </li>
            ))}
          </ol>
        </article>
      )}

      {tips.length > 0 && (
        <article id="ipuclari" className="gd-card gd-section">
          <SectionHead icon={Sparkles} title={`${name} oynarken nelere dikkat edilmeli?`} />
          <ul className="gd-tips">
            {tips.map((tip, index) => (
              <li key={index} className="gd-tip">
                <span className="gd-tip-icon" aria-hidden="true">
                  <Lightbulb size={16} />
                </span>
                <p>{tip}</p>
              </li>
            ))}
          </ul>
        </article>
      )}
    </>
  );
}
