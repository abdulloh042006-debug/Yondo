import { t } from '../i18n';

export const PAGE_SIZE = 25;

/** Ask the server for pageSize + 1 rows and render only the first pageSize. */
export function Pager({ offset, received, pageSize = PAGE_SIZE, onChange }: {
  offset: number;
  received: number;
  pageSize?: number;
  onChange: (offset: number) => void;
}) {
  const more = received > pageSize;
  if (!more && offset === 0) return null;
  const end = offset + Math.min(received, pageSize);
  return (
    <div className="row" style={{ justifyContent: 'space-between' }}>
      <button type="button" className="btn sm ghost" disabled={offset === 0}
        onClick={() => onChange(Math.max(0, offset - pageSize))}>{t('common.prev')}</button>
      <span className="hint" role="status">{received === 0 ? '—' : `${offset + 1}–${end}`}</span>
      <button type="button" className="btn sm ghost" disabled={!more}
        onClick={() => onChange(offset + pageSize)}>{t('common.next')}</button>
    </div>
  );
}
