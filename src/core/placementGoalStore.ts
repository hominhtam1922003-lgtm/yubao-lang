import type { LangId } from './types';
import { PLACEMENT_GOALS, placementGoalKey, type PlacementGoal } from './placementPlan';
import { getStorageOwnerRevision, ownerStorageKey } from './storageOwner';
import { getActiveProgressProfileId } from './worldStore';

export function isPlacementOwnerCurrent(profileId: string, ownerRevision: number): boolean {
  return Boolean(profileId) && ownerRevision === getStorageOwnerRevision() &&
    getActiveProgressProfileId() === profileId;
}
function validGoal(value: string | null): value is PlacementGoal {
  return PLACEMENT_GOALS.some(goal => goal === value);
}
/** Per account owner, per family profile, per book. The preference is not progress. */
export function readPlacementGoal(profileId: string, lang: LangId, ownerRevision: number): PlacementGoal {
  if (!isPlacementOwnerCurrent(profileId, ownerRevision)) return 'beginner';
  try {
    const value = localStorage.getItem(ownerStorageKey(placementGoalKey(profileId, lang)));
    return validGoal(value) ? value : 'beginner';
  } catch { return 'beginner'; }
}
export function writePlacementGoal(profileId: string, lang: LangId, ownerRevision: number, goal: PlacementGoal): boolean {
  if (!isPlacementOwnerCurrent(profileId, ownerRevision) || !validGoal(goal)) return false;
  try {
    const key = ownerStorageKey(placementGoalKey(profileId, lang));
    localStorage.setItem(key, goal);
    return localStorage.getItem(key) === goal;
  } catch { return false; }
}
/** Called only for the explicitly removed profile / erased active owner. */
export function clearPlacementGoal(profileId: string, lang: LangId, ownerRevision: number): void {
  if (!isPlacementOwnerCurrent(profileId, ownerRevision)) return;
  try { localStorage.removeItem(ownerStorageKey(placementGoalKey(profileId, lang))); }
  catch { /* Preference is optional; do not claim or alter learning progress. */ }
}
