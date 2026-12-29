import Constants from 'expo-constants';
import { useEffect, useState, type ReactNode } from 'react';
import { PushSwitch } from '../pushUi';
import { View } from 'react-native';

import { WEB_URL, api, errorText, type Schemas } from '../api';
import { useAuth, type User } from '../auth';
import { useNav } from '../nav';
import { LANGS, UZ_ALPHABETS, formatInstant, getLang, getUzAlphabet, prettyPhone, roleLabel, setLang, setUzAlphabet, t, useLang } from '../shared';
import { playNotifySound, setSoundEnabled, soundEnabled, loadSoundPref } from '../notifySound';
import { FONT, useTheme, type ThemeChoice } from '../theme';
import { Banner, Button, Card, Chip, ChipGroup, ErrorText, H1, H2, Loading, MenuRow, P, Row, Screen, Sheet, AppBar } from '../ui';
import { useUnread } from '../useUnreadNotifications';
import { useResource } from '../useResource';
import { HoldToConfirm } from '../hold';
import { Documents, WebLink } from '../webLinks';
import { ChangePassword } from './Password';

type Role = Schemas['UserRoleType'];

/**
 * The web's /settings (apps/web/src/pages/Settings.tsx), same groups and order. Owner decision 2026-11-14: everything
 * about the app and the account lives here — language, alphabet, theme, notifications, account (roles, companion
 * studio, sign out, deletion), help & safety, documents. Opened from Profil, and from Kirish when signed out.
 */
export function SettingsScreen() {
  const lang = useLang();
  const [picker, setPicker] = useState<'language' | 'theme'>();
  const [languageError, setLanguageError] = useState(false);
  const [choosing, setChoosing] = useState(false);
  const chooseLanguage = async (next: typeof lang) => {
    if (choosing) return;
    setChoosing(true);
    setLanguageError(false);
    try {
      await setLang(next);
      setPicker(undefined);
    } catch {
      setLanguageError(true);
    } finally {
      setChoosing(false);
    }
  };
  const nav = useNav();
  const { user } = useAuth();
  const { choice, setChoice } = useTheme();
  const { count } = useUnread();
  const themes: { id: ThemeChoice; label: string }[] = [
    { id: 'system', label: t('mobile.themeSystem') },
    { id: 'yondo', label: t('theme.yondo.label') },
    { id: 'yondo-tun', label: t('theme.yondo-tun.label') },
  ];
  const currentLanguage = LANGS.find(l => l.id === lang)?.label;
  const letters = UZ_ALPHABETS.find(a => a.id === getUzAlphabet());
  const languageLabel = lang === 'uz' && letters ? letters.label + ' · ' + letters.id : currentLanguage;
  const n = count ?? 0;
  return (
    <Screen>
      <AppBar title={t('settings.title')} onBack={nav.canGoBack ? nav.back : undefined} />
      <Card style={{ gap: 4, paddingVertical: 8 }}>
        <MenuRow title={t('settings.language')} hint={languageLabel} onPress={() => { setLanguageError(false); setPicker('language'); }} />
        {getLang() === 'uz' && (
          <View style={{ gap: 8, paddingHorizontal: 8, paddingBottom: 8 }}>
            <P>{t('settings.alphabet')}</P>
            <ChipGroup label={t('settings.alphabet')}>
              {UZ_ALPHABETS.map(a => (
                <Chip key={a.id} label={a.label + ' (' + a.letters + ') · ' + a.id}
                  selected={getUzAlphabet() === a.id} onPress={() => setUzAlphabet(a.id)} />
              ))}
            </ChipGroup>
          </View>
        )}
        <MenuRow title={t('settings.themeGroup')} hint={themes.find(th => th.id === choice)?.label} onPress={() => setPicker('theme')} />
      </Card>
      {picker === 'language' && (
        <Sheet open title={t('settings.language')} onClose={() => !choosing && setPicker(undefined)}>
          <P muted>{t('settings.languageHint')}</P>
          <ChipGroup label={t('settings.languageGroup')}>
            {LANGS.map(l => (
              <Chip key={l.id} label={l.label} selected={lang === l.id} onPress={() => void chooseLanguage(l.id)} />
            ))}
          </ChipGroup>
          {choosing && <Loading />}
          {languageError && <ErrorText text={t('common.actionFailed')} />}
          <Button kind="ghost" label={t('discovery.close')} disabled={choosing} onPress={() => setPicker(undefined)} />
        </Sheet>
      )}
      {picker === 'theme' && (
        <Sheet open title={t('settings.themeGroup')} onClose={() => setPicker(undefined)}>
          <P muted>{t('settings.lookHint')}</P>
          <ChipGroup label={t('settings.themeGroup')}>
            {themes.map(th => (
              <Chip key={th.id} label={th.label} selected={choice === th.id} onPress={() => {
                setChoice(th.id);
                setPicker(undefined);
              }} />
            ))}
          </ChipGroup>
          <Button kind="ghost" label={t('discovery.close')} onPress={() => setPicker(undefined)} />
        </Sheet>
      )}
      <SoundCard />
      {user && (
        <Card style={{ gap: 0, paddingVertical: 8 }}>
          <MenuRow
            title={t('nav.notifications')}
            hint={t('account.menu.notificationsHint')}
            badge={n ? t('notif.unread', { n }) : undefined}
            onPress={() => nav.push({ name: 'notifications' })}
          />
          <PushSwitch />
        </Card>
      )}
      <Card style={{ gap: 12 }}>
        <H2>{t('settings.account')}</H2>
        {user ? <AccountGroup user={user} /> : <Button label={t('nav.login')} onPress={() => nav.switchTab('login')} />}
      </Card>
      <Card style={{ gap: 0, paddingVertical: 8 }}>
        <View style={{ paddingHorizontal: 8, paddingBottom: 4 }}>
          <H2>{t('settings.safety')}</H2>
        </View>
        <MenuRow title={t('help.title')} hint={t('settings.safetyHint')} onPress={() => nav.push({ name: 'help' })} />
      </Card>
      <Card style={{ gap: 0, paddingVertical: 8 }}>
        <View style={{ paddingHorizontal: 8, paddingBottom: 4, gap: 4 }}>
          <H2>{t('settings.about')}</H2>
          <P muted>{`${t('settings.version')}: ${Constants.expoConfig?.version ?? '—'}`}</P>
        </View>
        <Documents />
      </Card>
    </Screen>
  );
}

/** Notification sound: per-device switch (default ON) + test button, as in the web's Settings. */
function SoundCard() {
  const [on, setOn] = useState(soundEnabled);
  useEffect(() => {
    void loadSoundPref().then(() => setOn(soundEnabled()));
  }, []);
  return (
    <Card style={{ gap: 12 }}>
      <H2>{t('settings.sound')}</H2>
      <P muted>{t('settings.soundHint')}</P>
      <Row>
        <Chip
          toggle
          role="switch"
          label={t('settings.soundToggle')}
          selected={on}
          onPress={() => {
            setOn(!on);
            setSoundEnabled(!on);
          }}
        />
        <Button kind="ghost" label={t('settings.soundTest')} onPress={() => playNotifySound({ force: true })} />
      </Row>
    </Card>
  );
}

/** "Men kimman" (roles), the companion studio (web) and sign out, as in the web's Settings → Hisob. */
function AccountGroup({ user }: { user: User }) {
  const { reload, logout } = useAuth();
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string>();
  const toggleRole = async (role: 'customer' | 'companion') => {
    // The server replaces the whole non-admin role set, so every other role we know of is sent again (as on the web).
    const current = user.roles.filter((r) => r !== 'admin');
    const next: Role[] = current.includes(role) ? current.filter((r) => r !== role) : [...current, role];
    if (next.length === 0) return setNotice(t('account.minRole'));
    setBusy(true);
    setNotice(undefined);
    try {
      await api.put('/auth/roles', { roles: next });
      await reload();
      setNotice(t('account.rolesUpdated'));
    } catch (e) {
      setNotice(errorText(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      <P>{t('account.phone')} · {prettyPhone(user.phone_number)}</P>
      <P style={{ fontFamily: FONT.bold }}>{t('account.whoAmI')}</P>
      <P muted>{t('account.whoAmIHint')}</P>
      {notice && <Banner text={notice} />}
      <Row>
        {(['customer', 'companion'] as const).map((r) => (
          <Chip toggle key={r} label={roleLabel(r)} selected={user.roles.includes(r)} onPress={() => !busy && void toggleRole(r)} />
        ))}
      </Row>
      <ChangePassword user={user} onDone={setNotice} />
      {user.roles.includes('companion') && WEB_URL ? (
        <View style={{ marginHorizontal: -8 }}>
          <WebLink label={t('account.studio')} hint={t('account.menu.studioHint')} path="/studio" />
        </View>
      ) : null}
      <DeleteAccount before={<Button kind="ghost" label={t('account.logout')} onPress={() => void logout()} />} />
    </>
  );
}

type Deletion = Schemas['DeletionState'];

/**
 * In-app account deletion, the same API and texts as the web (apps/web/src/pages/DeleteAccount.tsx). Owner,
 * 2026-11-18: the 1.5 s Hold-to-Confirm button replaces the blurred dialog of 2026-11-15.
 */
export function DeleteAccount({ before }: { before: ReactNode }) {
  const res = useResource(() => api.get<Deletion>('/account/deletion'), []);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string>();
  const [notice, setNotice] = useState<string>();
  const days = res.data?.window_days ?? 30;
  // Errors are shown by HoldToConfirm under the button.
  const request = async () => {
    res.setData(await api.post<Deletion>('/account/deletion', { confirm: true }));
    setNotice(t('account.delete.requested'));
  };
  const cancel = async () => {
    setBusy(true);
    setErr(undefined);
    try {
      await api.del('/account/deletion');
      setNotice(t('account.delete.cancelled'));
      res.reload();
    } catch (e) {
      setErr(errorText(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <View style={{ gap: 10 }}>
      {notice && <Banner text={notice} />}
      {res.data?.pending ? (
        <>
          <Row>
            {before}
            <Button kind="ghost" label={t('account.delete.cancel')} busy={busy} onPress={() => void cancel()} />
          </Row>
          <Banner text={t('account.delete.pending', { date: formatInstant(res.data.due_at) })} />
          <P muted>{t('account.delete.pendingNote')}</P>
        </>
      ) : (
        <>
          <Row>{before}</Row>
          {res.data && (
            <HoldToConfirm label={t('account.delete.title')} yesLabel={t('account.delete.yes')} doneLabel={t('account.delete.requested')} onConfirm={request} errorText={errorText}>
              <H2>{t('account.delete.title')}</H2>
              <P>{t('account.delete.body', { days })}</P>
              <P muted>{t('account.delete.pendingNote')}</P>
              <P muted style={{ fontSize: 14 }}>{t('account.delete.openBookings')}</P>
            </HoldToConfirm>
          )}
        </>
      )}
      {res.loading && !res.data && <Loading />}
      {!!res.error && (
        <>
          <ErrorText text={errorText(res.error)} />
          <Button kind="ghost" label={t('common.retry')} onPress={res.reload} />
        </>
      )}
      {err && <ErrorText text={err} />}
    </View>
  );
}
