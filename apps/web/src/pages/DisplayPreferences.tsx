import { useEffect, useRef, useState } from 'react';
import { type Lang, LANGS, setLang, t, useLang } from '../i18n';
import { AlphabetPicker, LanguagePicker } from '../i18n/LanguagePicker';
import { Dialog } from '../ui/feedback';
import { THEMES, ThemePicker } from '../ui/theme';

export function DisplayPreferences() {
  const lang = useLang();
  const [picker, setPicker] = useState<'language' | 'theme'>();
  const [load, setLoad] = useState<'idle' | 'loading' | 'error'>('idle');
  const pending = useRef<AbortController | null>(null);
  useEffect(() => () => pending.current?.abort(), []);
  const current = LANGS.find((option) => option.id === lang);
  const theme = THEMES.find((option) => option.id === document.documentElement.dataset.theme) ?? THEMES[0];
  const close = () => {
    pending.current?.abort();
    setPicker(undefined);
    setLoad('idle');
  };
  const chooseLanguage = async (next: Lang) => {
    pending.current?.abort();
    const request = new AbortController();
    pending.current = request;
    setLoad('loading');
    try {
      await setLang(next, request.signal);
      if (!request.signal.aborted) close();
    } catch {
      if (!request.signal.aborted) setLoad('error');
    }
  };
  return (
    <section className="glass pad preferences" aria-label={t('settings.title')}>
      <button type="button" id="lang-h" className="preference-row" aria-haspopup="dialog"
        onClick={() => setPicker('language')}>
        <b>{t('settings.language')}</b>{' '}
        <span lang={lang}>{current?.label}</span>
        <span className="menu-chevron" aria-hidden="true">›</span>
      </button>
      <div className="preference-alphabet">
        <h2 id="alpha-h">{t('settings.alphabet')}</h2>
        <AlphabetPicker />
      </div>
      <button type="button" id="look-h" className="preference-row" aria-haspopup="dialog" onClick={() => setPicker('theme')}>
        <b>{t('settings.look')}</b>{' '}
        <span><i className="theme-dot" aria-hidden="true" style={{ background: theme.swatch }} />{theme.label}</span>
        <span className="menu-chevron" aria-hidden="true">›</span>
      </button>
      <Dialog open={picker === 'language'} title={t('settings.languageGroup')} onClose={close}>
        <div className="stack">
          <p className="muted">{t('settings.languageHint')}</p>
          <LanguagePicker onSelect={(id) => void chooseLanguage(id)} />
          {load === 'loading' && <p role="status">{t('common.loading')}</p>}
          {load === 'error' && <p className="err" role="alert">{t('common.actionFailed')}</p>}
          <p className="hint">{t('settings.languageNote')}</p>
          <p className="hint">{t('settings.alphabetHint')}</p>
          <button type="button" className="btn ghost" onClick={close}>{t('common.cancel')}</button>
        </div>
      </Dialog>
      <Dialog open={picker === 'theme'} title={t('settings.look')} onClose={close}>
        <div className="stack">
          <p className="muted">{t('settings.lookHint')}</p>
          <ThemePicker onSelected={close} />
          <button type="button" className="btn ghost" onClick={close}>{t('common.cancel')}</button>
        </div>
      </Dialog>
    </section>
  );
}
