const lines: Record<string, string> = {
  all: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z',
  coffee: 'M4 8h13v4a6 6 0 0 1-6 6H10a6 6 0 0 1-6-6ZM17 9h1a3 3 0 0 1 0 6h-2M3 21h16M8 3v2m4-3v3',
  walking: 'M15 4a1.7 1.7 0 1 1-3.4 0A1.7 1.7 0 0 1 15 4ZM5 12l2-3 5-2 3 5 4 1m-7-6-2 7 4 2 2 5M10 14l-2 4-4 2',
  cinema: 'M3 10h18v10H3ZM3 10 2 6l18-4 1 4ZM7 5l3 3m3-4 3 3m-6 6 5 2-5 2Z',
  shopping: 'M5 7h14l2 14H3ZM9 10V6a3 3 0 1 1 6 0v4',
  event: 'M8 3v4m8-4v4M3 10h18M5 5h14q2 0 2 2v12q0 2-2 2H5q-2 0-2-2V7q0-2 2-2Zm4 10 2 2 4-4',
  city_friend: 'M3 21h18M5 21V9l7-5v17m0-10h7v10M8 12v1m0 3v1m7-3v1m0 3v1',
  conversation: 'M20 11a8 8 0 0 1-8 8c-1 0-2-.2-3-.5L4 21l1.1-5a8 8 0 1 1 14.9-5ZM8 10h8m-8 4h5',
  study: 'M12 7Q8 4 3 5v13q5-1 9 2 4-3 9-2V5q-5-1-9 2ZM12 7v13',
  online_call: 'M5 6h9q2 0 2 2v8q0 2-2 2H5q-2 0-2-2V8q0-2 2-2ZM16 10l5-3v10l-5-3',
  custom_experience: 'M10 4q1 9 8 10-7 1-8 8-1-7-8-8 7-1 8-10ZM18 2v6m-3-3h6',
};

export function ServiceIcon({ code, size = 18 }: { code: string; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" fill="none" aria-hidden="true">
      <path d={lines[code] ?? lines.custom_experience} />
    </svg>
  );
}
