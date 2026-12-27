import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { api, ApiError } from '../api/client';
import { t } from '../i18n';
import { ToastProvider } from '../ui/feedback';
import { Studio } from './Studio';

vi.mock('../api/client', async (load) => {
  const actual = await load<typeof import('../api/client')>();
  return { ...actual, api: { get: vi.fn(), post: vi.fn(), put: vi.fn() } };
});

const application = { id: 'demo-app', revision: 1, status: 'draft', statement: 'Saved application A' };
const profile = { id: 'demo-profile', revision: 1, content_status: 'draft', display_name: 'Demo', bio: 'Saved profile A', languages: ['Uzbek'], interests: ['Music'] };
const appPath = '/companions/me/application';
const profilePath = '/companions/me/profile';
const cases = [
  { tab: 'studio.tab.application', field: 'studio.app.statement', path: appPath, state: application, textKey: 'statement', next: { status: 'submitted' } },
  { tab: 'studio.tab.profile', field: 'common.description', path: profilePath, state: profile, textKey: 'bio', next: { content_status: 'pending' } },
] as const;
const mount = () => render(<ToastProvider><Studio /></ToastProvider>);

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(api.get).mockImplementation(async (path) => {
    if (path === appPath) return application;
    if (path === profilePath) return profile;
    throw new ApiError(404, 'not_found');
  });
});

describe('Studio review', () => {
  it.each(cases)('keeps an unsaved $tab draft through pointer and keyboard navigation', async ({ tab, field }) => {
    mount();
    const editor = () => screen.getByRole('tab', { name: t(tab) });
    fireEvent.click(editor());
    const input = await screen.findByRole('textbox', { name: t(field) });
    fireEvent.change(input, { target: { value: 'Keep this draft' } });
    fireEvent.keyDown(editor(), { key: 'Home' });
    expect(screen.queryByRole('textbox', { name: t(field) })).toBeNull();
    fireEvent.click(editor());
    expect(await screen.findByRole('textbox', { name: t(field) })).toHaveValue('Keep this draft');
    expect(screen.getByRole('button', { name: t('studio.app.submit') })).toBeDisabled();
    expect(api.put).not.toHaveBeenCalled();
    expect(api.post).not.toHaveBeenCalled();
  });

  it.each(cases)('requires a successful save before submitting changed $tab', async ({ tab, field, path, state, textKey, next }) => {
    mount();
    fireEvent.click(screen.getByRole('tab', { name: t(tab) }));
    const input = await screen.findByRole('textbox', { name: t(field) });
    const submit = () => screen.getByRole('button', { name: t('studio.app.submit') });
    const save = () => screen.getByRole('button', { name: t('common.save') });
    expect(submit()).toBeEnabled();

    fireEvent.change(input, { target: { value: 'Unsaved B' } });
    expect(submit()).toBeDisabled();
    expect(submit()).toHaveAccessibleDescription(t('studio.review.saveFirst'));
    fireEvent.click(submit());
    expect(api.post).not.toHaveBeenCalled();

    vi.mocked(api.put).mockRejectedValueOnce(new ApiError(503, 'network_error'));
    fireEvent.click(save());
    await waitFor(() => expect(save()).toBeEnabled());
    expect(input).toHaveValue('Unsaved B');
    expect(submit()).toBeDisabled();
    expect(api.post).not.toHaveBeenCalled();

    const saved = { ...state, revision: 2, [textKey]: 'Unsaved B' };
    vi.mocked(api.put).mockResolvedValueOnce(saved);
    fireEvent.click(save());
    await waitFor(() => expect(submit()).toBeEnabled());
    expect(api.put).toHaveBeenLastCalledWith(path, expect.objectContaining({ [textKey]: 'Unsaved B' }));

    vi.mocked(api.post).mockResolvedValueOnce({ ...saved, ...next });
    fireEvent.click(submit());
    await waitFor(() => expect(api.post).toHaveBeenCalledExactlyOnceWith(path + '/submit'));
    expect(await screen.findByRole('textbox', { name: t(field) })).toHaveValue('Unsaved B');
  });

  it('exposes all profile text as read-only during pending review', async () => {
    vi.mocked(api.get).mockResolvedValue({ ...profile, content_status: 'pending' });
    mount();
    fireEvent.click(screen.getByRole('tab', { name: t('studio.tab.profile') }));
    const inputs = await screen.findAllByRole('textbox');
    expect(inputs).toHaveLength(4);
    inputs.forEach((field) => expect(field).toHaveAttribute('readonly'));
    expect(screen.queryByRole('button', { name: t('common.save') })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: t('studio.app.submit') })).not.toBeInTheDocument();
  });
});

const servicesPath = '/companions/me/services';
const availabilityPath = '/companions/me/availability';
const sampleServices = [
  { id: 'a', service_code: 'coffee', price_minor: 10000000, currency: 'UZS', unit_minutes: 60, description: 'A' },
  { id: 'b', service_code: 'walking', price_minor: 11000000, currency: 'UZS', unit_minutes: 30, description: 'B' },
];
const tab = (key: 'services' | 'photos' | 'availability' | 'status') => screen.getByRole('tab', { name: t(`studio.tab.${key}`) });
const servicePrice = () => screen.getByLabelText(t('studio.svc.price'));
const svcDesc = () => screen.getByLabelText(t('common.description'));
const avFrom = () => screen.getByLabelText(t('studio.av.from'));
const avTo = () => screen.getByLabelText(t('studio.av.to'));
const fill = (el: HTMLElement, value: string) => fireEvent.change(el, { target: { value } });
const start = '2027-01-15T00:10', end = '2027-01-15T00:40';
const deferred = () => {
  let resolve!: (v: unknown) => void, reject!: (e: unknown) => void;
  const promise = new Promise((res, rej) => { resolve = res; reject = rej; });
  return { promise, resolve, reject };
};

describe('Studio service and availability drafts', () => {
  beforeEach(() => {
    vi.mocked(api.get).mockImplementation(async (path) => {
      if (path === servicesPath) return sampleServices;
      if (path === availabilityPath || path === '/companions/me/photos') return [];
      throw new ApiError(404, 'not_found');
    });
  });
  it('keeps unsaved service values when clicking away and returning; cancel resets', async () => {
    mount();
    fireEvent.click(tab('services'));
    fireEvent.click(await screen.findByRole('button', { name: t('studio.svc.add') }));
    fill(servicePrice(), '125000'); fill(svcDesc(), 'draft');
    fill(screen.getByLabelText(t('studio.svc.unit')), '90');
    fireEvent.click(tab('photos')); fireEvent.click(tab('services'));
    expect(await screen.findByLabelText(t('studio.svc.price'))).toHaveValue('125000');
    expect(svcDesc()).toHaveValue('draft');
    expect(screen.getByLabelText(t('studio.svc.unit'))).toHaveValue('90');
    expect(api.post).not.toHaveBeenCalled(); expect(api.put).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: t('common.cancel') }));
    fireEvent.click(screen.getByRole('button', { name: t('studio.svc.add') }));
    expect(servicePrice()).toHaveValue(''); expect(svcDesc()).toHaveValue('');
  });
  it('retains availability through keyboard wrap and does not auto-save', async () => {
    mount(); fireEvent.click(tab('availability'));
    fill(await screen.findByLabelText(t('studio.av.from')), start); fill(avTo(), end);
    tab('availability').focus(); fireEvent.keyDown(tab('availability'), { key: 'ArrowRight' });
    expect(tab('status')).toHaveFocus(); expect(tab('status')).toHaveAttribute('aria-selected', 'true');
    fireEvent.keyDown(tab('status'), { key: 'ArrowLeft' });
    expect(tab('availability')).toHaveFocus();
    expect(await screen.findByLabelText(t('studio.av.from'))).toHaveValue(start);
    expect(avTo()).toHaveValue(end); expect(api.post).not.toHaveBeenCalled();
  });
  it('locks conflicting service editors while A saves across tab switches', async () => {
    const pending = deferred();
    vi.mocked(api.put).mockImplementationOnce(() => pending.promise);
    mount(); fireEvent.click(tab('services'));
    fireEvent.click((await screen.findAllByRole('button', { name: t('common.edit') }))[0]);
    fill(servicePrice(), '125000'); fill(svcDesc(), 'A-125000');
    fireEvent.click(screen.getByRole('button', { name: t('common.save') }));
    expect(api.put).toHaveBeenCalledExactlyOnceWith(servicesPath + '/a', expect.objectContaining({ price_minor: 12500000, description: 'A-125000' }));
    expect(servicePrice()).toBeDisabled(); expect(svcDesc()).toBeDisabled();
    expect(screen.getByLabelText(t('studio.svc.unit'))).toBeDisabled();
    expect(screen.getByRole('button', { name: t('common.cancel') })).toBeDisabled();
    for (const b of screen.getAllByRole('button', { name: t('common.edit') })) expect(b).toBeDisabled();
    for (const b of screen.getAllByRole('button', { name: t('common.delete') })) expect(b).toBeDisabled();
    expect(screen.getByRole('button', { name: t('studio.svc.add') })).toBeDisabled();
    fireEvent.click(tab('photos')); fireEvent.click(tab('services'));
    expect(await screen.findByLabelText(t('studio.svc.price'))).toBeDisabled();
    expect(servicePrice()).toHaveValue('125000');
    pending.resolve(sampleServices[0]);
    await waitFor(() => expect(screen.getByRole('button', { name: t('studio.svc.add') })).toBeEnabled(), {timeout: 5000});
    expect(screen.queryByLabelText(t('studio.svc.price'))).not.toBeInTheDocument();
    fireEvent.click(screen.getAllByRole('button', { name: t('common.edit') })[1]);
    fill(servicePrice(), '135000'); fill(svcDesc(), 'B-135000');
    expect(servicePrice()).toHaveValue('135000'); expect(svcDesc()).toHaveValue('B-135000');
    expect(api.put).toHaveBeenCalledTimes(1);
  }, 30000);
  it('locks availability during A save; failure retains draft, explicit retry saves once', async () => {
    const pending = deferred();
    vi.mocked(api.post).mockImplementationOnce(() => pending.promise);
    mount(); fireEvent.click(tab('availability'));
    fill(await screen.findByLabelText(t('studio.av.from')), start); fill(avTo(), end);
    fireEvent.click(screen.getByRole('button', { name: t('studio.av.add') }));
    expect(api.post).toHaveBeenCalledExactlyOnceWith(availabilityPath, { starts_at: '2027-01-14T19:10:00.000Z', ends_at: '2027-01-14T19:40:00.000Z', timezone: 'Asia/Tashkent' });
    expect(avFrom()).toBeDisabled(); expect(avTo()).toBeDisabled();
    fireEvent.click(tab('status')); fireEvent.click(tab('availability'));
    expect(await screen.findByLabelText(t('studio.av.from'))).toBeDisabled();
    pending.reject(new ApiError(503, 'network_error'));
    await waitFor(() => expect(avFrom()).toBeEnabled(), {timeout: 5000});
    expect(avFrom()).toHaveValue(start); expect(avTo()).toHaveValue(end);
    expect(screen.getByRole('alert')).toHaveTextContent(new ApiError(503, 'network_error').message); expect(api.post).toHaveBeenCalledTimes(1);
    vi.mocked(api.post).mockResolvedValueOnce({});
    fireEvent.click(screen.getByRole('button', { name: t('studio.av.add') }));
    await waitFor(() => expect(avFrom()).toHaveValue(''), {timeout: 5000});
    expect(avTo()).toHaveValue(''); expect(api.post).toHaveBeenCalledTimes(2);
  }, 30000);
});
