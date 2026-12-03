/** 个人资料（2026-12-03）：换头像、改名字；随账号保存，较新的一份为准。 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { STRINGS } from '../src/domain/i18n';
import { cleanName, mergeProfile, type Profile } from '../src/domain/profile';
import { Avatar, ProfileSheet } from '../src/ui/ProfileSheet';
import { MeScreen, type MeData } from '../src/ui/MeScreen';

const t = STRINGS.zh;
afterEach(cleanup);

const base: Profile = { id: 'u1', method: 'google', name: '云山', createdAt: '2026-12-01T00:00:00Z', userId: 'u1' };

describe('mergeProfile', () => {
  it('takes the account copy when it is newer, and pushes this device’s when it is', () => {
    const remote = { name: '远山', avatar: 'data:image/jpeg;base64,AAA', at: '2026-12-03T10:00:00Z' };
    const a = mergeProfile({ ...base, editedAt: '2026-12-02T00:00:00Z' }, remote);
    expect(a).toEqual({ profile: { ...base, name: '远山', avatar: remote.avatar, editedAt: remote.at }, push: false });
    const b = mergeProfile({ ...base, avatar: 'data:image/jpeg;base64,BBB', editedAt: '2026-12-04T00:00:00Z' }, remote);
    expect(b.push).toBe(true);
    expect(b.profile.avatar).toBe('data:image/jpeg;base64,BBB');
    // Never edited here: the account's copy, nothing to push.
    expect(mergeProfile(base, null)).toEqual({ profile: base, push: false });
    expect(mergeProfile({ ...base, editedAt: '2026-12-04T00:00:00Z' }, null).push).toBe(true);
  });
  it('keeps a name to 16 characters and trims it', () => {
    expect(cleanName('  一二三四五六七八九十一二三四五六七八  ')).toBe('一二三四五六七八九十一二三四五六');
    expect(cleanName('  ')).toBe('');
  });
});

describe('ProfileSheet', () => {
  it('saves a new name, and says when it waits to sync', async () => {
    const onSave = vi.fn().mockResolvedValue('local');
    const onClose = vi.fn();
    render(<ProfileSheet t={t} name="云山" avatar={null} onSave={onSave} onClose={onClose} />);
    const input = screen.getByDisplayValue('云山');
    fireEvent.change(input, { target: { value: '远山' } });
    fireEvent.click(screen.getByRole('button', { name: t.profileSave }));
    await waitFor(() => expect(onSave).toHaveBeenCalledWith({ name: '远山', avatar: null }));
    expect(await screen.findByText(t.profileSavedLocal)).toBeTruthy();
    expect(onClose).not.toHaveBeenCalled();
  });
  it('closes once synced, and will not save an empty name', async () => {
    const onSave = vi.fn().mockResolvedValue('synced');
    const onClose = vi.fn();
    render(<ProfileSheet t={t} name="云山" avatar="data:image/jpeg;base64,AAA" onSave={onSave} onClose={onClose} />);
    fireEvent.change(screen.getByRole('textbox'), { target: { value: '   ' } });
    expect((screen.getByRole('button', { name: t.profileSave }) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.change(screen.getByRole('textbox'), { target: { value: '云山' } });
    fireEvent.click(screen.getByRole('button', { name: t.profilePhotoRemove }));
    fireEvent.click(screen.getByRole('button', { name: t.profileSave }));
    await waitFor(() => expect(onSave).toHaveBeenCalledWith({ name: '云山', avatar: null }));
    await waitFor(() => expect(onClose).toHaveBeenCalled());
  });
  it('shows the photo, or the first character', () => {
    const { container, rerender } = render(<Avatar name="云山" avatar="data:image/jpeg;base64,AAA" />);
    expect(container.querySelector('img')?.getAttribute('src')).toBe('data:image/jpeg;base64,AAA');
    rerender(<Avatar name="云山" />);
    expect(container.textContent).toBe('云');
  });
});

describe('我的 · 头像与名字', () => {
  it('opens 个人资料 from the avatar', () => {
    const onProfile = vi.fn();
    const data = {
      name: '云山', avatar: 'data:image/jpeg;base64,AAA', id: 'AB12', guest: false, records: [], saved: 0, met: 0,
      tally: { happened: 0, not: 0, unsure: 0 }, symbolOf: () => '', questionOf: () => '', onOpenRecord() {}, onRecords() {}, onSaved() {}, onLibrary() {}, onSignIn() {}, onSignOut() {},
    } as MeData;
    render(<MeScreen t={t} lang="zh" data={data} onClose={() => {}} onSettings={() => {}} onProfile={onProfile} />);
    fireEvent.click(screen.getByRole('button', { name: t.profileEdit }));
    expect(onProfile).toHaveBeenCalled();
  });
});
