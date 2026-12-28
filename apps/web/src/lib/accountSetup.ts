import type { components } from '../api/schema';

/** UI only. Keep account background requests behind the same setup gate as navigation. */
export function needsAccountSetup(user: components['schemas']['UserResponse'] | null) {
  return !!user && (user.password_setup_required || user.age_restricted || !user.date_of_birth);
}
