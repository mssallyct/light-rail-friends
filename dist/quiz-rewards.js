import {QUIZ_LENGTH, isValidRound, scoreRound} from './quiz-engine.js';
import {awardPiece, getMembership} from './progression.js';

/** Award one puzzle piece for a completed, perfect ten-question round, once. */
export function grantPerfectRound(round, progress) {
  let membership;
  try {
    membership = getMembership(progress);
  } catch {
    membership = getMembership();
  }
  const noAward = {awarded: false, levelUp: false, ...membership};

  if (QUIZ_LENGTH !== 10 || !isValidRound(round) || round.completed !== true) return noAward;

  try {
    const score = scoreRound(round);
    if (score.total !== QUIZ_LENGTH || score.correct !== QUIZ_LENGTH) return noAward;
    return awardPiece(progress, `v${round.engineVersion}-${round.id}:perfect`);
  } catch {
    // Invalid saved state or an unwritable progress record must not break the result screen.
    return noAward;
  }
}
