import { servicePaths } from './servicePaths';

export function ServiceIcon({ code, size = 18 }: { code: string; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" fill="none" aria-hidden="true">
      <path d={servicePaths[code] ?? servicePaths.custom_experience} />
    </svg>
  );
}
