import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import * as i18n from '../i18n';
import { DisplayPreferences } from './DisplayPreferences';

afterEach(async () => {
  cleanup();
  vi.restoreAllMocks();
  await i18n.setLang('uz');
  i18n.setUzAlphabet('2026');
  localStorage.clear();
  delete document.documentElement.dataset.theme;
});

describe('Settings display preferences', () => {
  it('keeps both Uzbek spellings visible and identifies only the active one', async () => {
    render(<DisplayPreferences />);
    const modern = screen.getByRole('button', { name: 'Özbekça ö ğ ş ç 2026' });
    const classic = screen.getByRole('button', { name: 'O‘zbekcha o‘ g‘ sh ch 1995' });
    expect(modern).toHaveAttribute('aria-pressed', 'true');
    await userEvent.click(classic);
    expect(classic).toHaveAttribute('aria-pressed', 'true');
    expect(modern).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByRole('button', { name: /Til O‘zbekcha/ })).toBeVisible();
    expect(screen.getByRole('button', { name: /Ko‘rinish Yondo kunduzgi/ })).toBeVisible();
    expect(localStorage.getItem('yondo.uzAlphabet')).toBe('1995');
    expect(i18n.getLocaleTag()).toBe('uz-Latn-1995');
    await userEvent.click(modern);
    expect(screen.getByRole('button', { name: /Til Özbekça/ })).toBeVisible();
    expect(localStorage.getItem('yondo.uzAlphabet')).toBe('2026');
    expect(i18n.getLocaleTag()).toBe('uz-Latn-2026');
  });

  it.each([/Til Özbekça/, /Köriniş Yondo kunduzgi/])('traps focus, cancels with Escape and restores %s', async (name) => {
    render(<DisplayPreferences />);
    const trigger = screen.getByRole('button', { name });
    trigger.focus();
    await userEvent.keyboard('{Enter}');
    const dialog = screen.getByRole('dialog');
    const buttons = within(dialog).getAllByRole('button');
    expect(buttons[0]).toHaveFocus();
    await userEvent.tab({ shift: true });
    expect(buttons.at(-1)).toHaveFocus();
    await userEvent.tab();
    expect(buttons[0]).toHaveFocus();
    await userEvent.keyboard('{Escape}');
    expect(trigger).toHaveFocus();
    expect(localStorage.getItem('yondo.theme')).toBeNull();
    expect(localStorage.getItem('yondo.lang')).toBeNull();
  });

  it('shows the saved theme in the row when the choice closes', async () => {
    render(<DisplayPreferences />);
    const trigger = screen.getByRole('button', { name: /Köriniş Yondo kunduzgi/ });
    await userEvent.click(trigger);
    const dialog = within(screen.getByRole('dialog'));
    expect(dialog.getAllByRole('button', { pressed: true })).toHaveLength(1);
    expect(dialog.getAllByRole('button', { pressed: false })).toHaveLength(4);
    await userEvent.click(dialog.getByRole('button', { name: 'Yondo tungi mavzusi' }));
    expect(trigger).toHaveTextContent('Yondo tungi');
    expect(trigger).toHaveFocus();
    expect(localStorage.getItem('yondo.theme')).toBe('yondo-tun');
    expect(document.documentElement.dataset.theme).toBe('yondo-tun');
  });

  it('reports a failed language load, stays open for retry and updates both rows on success', async () => {
    vi.spyOn(i18n, 'setLang').mockRejectedValueOnce(new Error('offline'));
    render(<DisplayPreferences />);
    const trigger = screen.getByRole('button', { name: /Til Özbekça/ });
    await userEvent.click(trigger);
    const ru = screen.getByRole('button', { name: /Русский/ });
    await userEvent.click(ru);
    expect(await screen.findByRole('alert')).toHaveTextContent(i18n.t('common.actionFailed'));
    expect(i18n.getLang()).toBe('uz');
    await userEvent.click(ru);
    await waitFor(() => expect(trigger).toHaveFocus());
    expect(trigger).toHaveTextContent('Русский');
    expect(localStorage.getItem('yondo.lang')).toBe('ru');
    expect(screen.getByRole('button', { name: /Yondo — день/ })).toBeVisible();
  });

  it('does not apply a dismissed language change after a slow load', async () => {
    const request = new AbortController();
    const job = i18n.setLang('en', request.signal);
    request.abort();
    await job;
    expect(i18n.getLang()).toBe('uz');
    expect(localStorage.getItem('yondo.lang')).toBeNull();
  });
});
