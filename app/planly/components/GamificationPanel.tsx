'use client';

interface GamificationPanelProps {
  level: number;
  xp: number;
  currentStreak: number;
  longestStreak: number;
  totalFocusMinutes: number;
  tasksCompleted: number;
}

export default function GamificationPanel({ 
  level, 
  xp, 
  currentStreak, 
  longestStreak,
  totalFocusMinutes,
  tasksCompleted 
}: GamificationPanelProps) {
  const nextLevelXp = level * 100;
  const progressToNext = xp % 100;

  const getAchievements = () => {
    const achievements = [];
    
    if (tasksCompleted >= 1) achievements.push('FIRST_STEP');
    if (currentStreak >= 7) achievements.push('CONSISTENT_WEEK');
    if (totalFocusMinutes >= 500) achievements.push('FOCUS_MASTER');
    if (tasksCompleted >= 100) achievements.push('QUESTION_CRUSHER');
    if (currentStreak >= 30) achievements.push('STREAK_30');
    
    return achievements;
  };

  const achievements = getAchievements();

  return (
    <div className="border border-gray-800 p-5">
      {/* Level */}
      <div className="mb-6">
        <div className="flex justify-between items-end mb-2">
          <div>
            <div className="text-xs text-gray-500 uppercase tracking-wider">Level</div>
            <div className="text-2xl font-bold">{level}</div>
          </div>
          <div className="text-right">
            <div className="text-xs text-gray-500">{xp} / {nextLevelXp} XP</div>
          </div>
        </div>
        <div className="h-2 bg-gray-900 rounded-full overflow-hidden">
          <div 
            className="h-full bg-white transition-all duration-500"
            style={{ width: `${progressToNext}%` }}
          />
        </div>
      </div>

      {/* Streak - Orange accent */}
      <div className="mb-6 pb-6 border-b border-gray-900">
        <div className="flex items-center gap-3">
          <div className="text-orange-500">
            <svg className="w-6 h-6" fill="currentColor" viewBox="0 0 20 20">
              <path fillRule="evenodd" d="M12.395 2.553a1 1 0 00-1.45-.385c-.345.23-.614.558-.822.88-.214.33-.403.713-.57 1.116-.334.804-.614 1.497-.98 2.079-.92 1.46-2.492 2.396-4.228 2.625l-.008.002c-1.38.18-2.648.98-3.36 2.224a1 1 0 00-.167.548v.001c0 .362.137.704.385.963.247.258.586.41.943.428 1.49.076 2.895.596 4.03 1.49.966.76 1.74 1.76 2.23 2.91a1 1 0 001.84 0c.49-1.15 1.264-2.15 2.23-2.91 1.135-.894 2.54-1.414 4.03-1.49.357-.018.696-.17.943-.428.248-.26.385-.601.385-.963v-.001a1 1 0 00-.167-.548c-.712-1.244-1.98-2.044-3.36-2.224l-.008-.002c-1.736-.229-3.308-1.165-4.228-2.625-.366-.582-.646-1.275-.98-2.079-.167-.403-.356-.786-.57-1.116-.208-.322-.477-.65-.822-.88z" clipRule="evenodd" />
            </svg>
          </div>
          <div>
            <div className="text-3xl font-bold text-orange-500">{currentStreak}</div>
            <div className="text-xs text-gray-500">day streak</div>
          </div>
        </div>
        {longestStreak > currentStreak && (
          <div className="text-xs text-gray-600 mt-2">Best: {longestStreak} days</div>
        )}
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 gap-4 text-sm">
        <div>
          <div className="text-gray-500 text-xs uppercase tracking-wider">Focus Time</div>
          <div className="font-medium mt-1">
            {Math.floor(totalFocusMinutes / 60)}h {totalFocusMinutes % 60}m
          </div>
        </div>
        <div>
          <div className="text-gray-500 text-xs uppercase tracking-wider">Tasks Done</div>
          <div className="font-medium mt-1">{tasksCompleted}</div>
        </div>
      </div>

      {/* Achievements */}
      {achievements.length > 0 && (
        <div className="mt-6 pt-6 border-t border-gray-900">
          <div className="text-xs text-gray-500 uppercase tracking-wider mb-3">Achievements</div>
          <div className="flex flex-wrap gap-2">
            {achievements.map(ach => (
              <span 
                key={ach}
                className="text-xs px-2 py-1 border border-gray-800 text-gray-400"
              >
                {ach.replace('_', ' ')}
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
