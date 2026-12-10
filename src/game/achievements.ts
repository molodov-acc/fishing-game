import { ACHIEVEMENTS } from '../data/achievements';
import type { Achievement, AchievementContext, AchievementState } from '../types/game';

/** Возвращает достижения, чьи условия выполнены и которые ещё не получены. */
export function evaluateAchievements(
  context: AchievementContext,
  unlocked: AchievementState,
): Achievement[] {
  return ACHIEVEMENTS.filter(
    (achievement) => !unlocked[achievement.id] && achievement.condition(context),
  );
}
