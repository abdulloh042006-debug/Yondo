import { useState } from 'react';
import { Linking } from 'react-native';

import { WEB_URL } from './api';
import { t } from './shared';
import { Button, ErrorText, MenuRow, P, Row } from './ui';

export function WebLink({ path, label, hint, small }: {
  path: '/terms' | '/privacy' | '/studio';
  label: string;
  hint?: string;
  small?: boolean;
}) {
  const [failed, setFailed] = useState(false);
  if (!WEB_URL) return null;
  const open = () => {
    setFailed(false);
    void Linking.openURL(WEB_URL + path).catch(() => setFailed(true));
  };
  return (
    <>
      {small ? <Button kind="ghost" small label={label} onPress={open} />
        : <MenuRow title={label} hint={hint} web onPress={open} />}
      {failed && <ErrorText text={t('common.actionFailed')} />}
    </>
  );
}

/** Keep the draft notice visible even in offline builds without a configured website. */
export function Documents({ compact = false }: { compact?: boolean }) {
  const links = (
    <>
      <WebLink path="/terms" label={t('legal.terms')} small={compact} />
      <WebLink path="/privacy" label={t('legal.privacy')} small={compact} />
    </>
  );
  return (
    <>
      {!!WEB_URL && (compact ? <Row>{links}</Row> : links)}
      <P muted style={{ fontSize: 14, lineHeight: 20, paddingHorizontal: compact ? 0 : 8 }}>{t('legal.draftBanner')}</P>
    </>
  );
}
