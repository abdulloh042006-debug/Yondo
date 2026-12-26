import { useEffect, useState } from 'react';

type Download = (path: string, options: { anonymous: boolean; query: { viewer_required?: boolean } }) => Promise<{ url: string }>;

/**
 * A signed URL belongs to one viewer, profile and photo. Never reuse another card's
 * photo while a deck advances, or retain URLs across navigation or account changes.
 */
export function useCompanionPhoto(get: Download, profileId: string, photoId?: string, viewerId?: string) {
  const key = JSON.stringify([profileId, photoId, viewerId]);
  const [result, setResult] = useState<{ key: string; url: string | null }>();
  useEffect(() => {
    if (!photoId) return;
    let live = true;
    get(`/discovery/companions/${profileId}/photos/${photoId}/download`, {
      anonymous: !viewerId,
      query: { viewer_required: viewerId ? true : undefined },
    }).then(
      ({ url }) => { if (live) setResult({ key, url }); },
      () => { if (live) setResult({ key, url: null }); },
    );
    return () => { live = false; };
  }, [get, profileId, photoId, viewerId, key]);
  return result?.key === key ? result.url : undefined;
}
