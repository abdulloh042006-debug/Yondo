import { act, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { t } from '../i18n';
import { ToastProvider } from '../ui/feedback';
import { Account } from './Account';

const { put, reload, owner } = vi.hoisted(() => ({
  put: vi.fn(),
  reload: vi.fn(),
  owner: { id: 'owner', date_of_birth: '1996-01-02', age: 30, roles: ['customer'], city: 'Toshkent', gender: null, phone_number: '' },
}));

vi.mock('../auth/AuthContext', () => ({ useAuth: () => ({ user: owner, reload }) }));
vi.mock('../api/client', async (original) => ({
  ...await original<typeof import('../api/client')>(),
  api: { put, get: vi.fn(async () => []) },
}));

const edit = () => fireEvent.click(screen.getByRole('button', { name: t('common.edit') }));
const city = () => screen.getByLabelText(t('common.city'));
const view = () => <MemoryRouter><ToastProvider><Account /></ToastProvider></MemoryRouter>;

beforeEach(() => {
  owner.id = 'owner';
  owner.city = 'Toshkent';
  owner.phone_number = '+998 90 111 00 03';
  put.mockReset();
  reload.mockReset();
});

describe('Profile editor', () => {
  it('keeps the full phone and role controls off Profile and offers a single Settings link', async () => {
    await act(async () => { render(view()); });
    expect(screen.getByRole('heading', { name: '+998 90 ••• •• 03' })).toBeInTheDocument();
    expect(document.body).not.toHaveTextContent(owner.phone_number);
    expect(screen.queryByText(t('account.whoAmI'))).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: t('settings.title') })).toHaveAttribute('href', '/settings');
    expect(document.querySelectorAll('a[href="/settings"]')).toHaveLength(1);
  });
  it('reopens the saved value, keeps a failed draft and discards it on Cancel', async () => {
    reload.mockImplementationOnce(() => { owner.city = 'Samarqand'; });
    await act(async () => { render(view()); });
    edit();
    fireEvent.change(city(), { target: { value: ' Samarqand ' } });
    const save = () => screen.getByRole('button', { name: t('common.save') });
    await act(async () => fireEvent.click(save()));
    expect(put).toHaveBeenCalledExactlyOnceWith('/auth/profile', { city: 'Samarqand', gender: null });
    edit();
    expect(city()).toHaveValue('Samarqand');
    put.mockRejectedValueOnce(new Error('offline'));
    fireEvent.change(city(), { target: { value: 'Buxoro' } });
    await act(async () => fireEvent.click(save()));
    expect(screen.getByRole('alert')).toBeInTheDocument();
    expect(city()).toHaveValue('Buxoro');
    fireEvent.click(screen.getByRole('button', { name: t('common.cancel') }));
    edit();
    expect(city()).toHaveValue('Samarqand');
    expect(screen.queryByRole('alert')).toBeNull();
    expect(put).toHaveBeenCalledTimes(2);
  });

  it('discards a cancelled draft before editing again', async () => {
    await act(async () => { render(view()); });
    edit();
    fireEvent.change(city(), { target: { value: 'Samarqand' } });
    fireEvent.click(screen.getByRole('button', { name: t('common.cancel') }));
    edit();
    expect(city()).toHaveValue('Toshkent');
    expect(put).not.toHaveBeenCalled();
  });

  it('drops fields on an account change even if the new account has the same profile', async () => {
    const { rerender } = render(view());
    edit();
    fireEvent.change(city(), { target: { value: 'Samarqand' } });
    owner.id = 'other';
    await act(async () => rerender(view()));
    expect(screen.queryByDisplayValue('Samarqand')).toBeNull();
    expect(screen.getByRole('button', { name: t('common.edit') })).toBeEnabled();
  });

  it('closes on success even for unchanged values and never sends a read-only age', async () => {
    await act(async () => { render(view()); });
    edit();
    await act(async () => fireEvent.click(screen.getByRole('button', { name: t('common.save') })));
    expect(put).toHaveBeenCalledExactlyOnceWith('/auth/profile', { gender: null, city: 'Toshkent' });
    expect(reload).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('button', { name: t('common.edit') })).toBeEnabled();
  });
});
