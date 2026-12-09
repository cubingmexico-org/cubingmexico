export type AchievementCategory = "first" | "milestone" | "role" | "return";

export type AchievementUnlock = {
  id: string;
  category: AchievementCategory;
  label: string;
  unlockedAt: string | null;
  meta?: {
    count?: number;
    yearsAway?: number;
  };
};

export const MILESTONE_THRESHOLDS = [1, 10, 25, 50, 100] as const;
