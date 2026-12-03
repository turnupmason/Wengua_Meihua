/** 设置（2026-12-03）：分组列表；退出登录、删除账号都在这里，且都要再确认一次。 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { SettingsPage } from '../src/ui/SettingsPage';
import { STRINGS } from '../src/domain/i18n';
import { loadSettings } from '../src/domain/settings';

afterEach(cleanup);
const t = STRINGS.zh;

describe('设置', () => {
  it('changes the look, and asks before signing out or deleting the account', async () => {
    const onSettings = vi.fn();
    const onSignOut = vi.fn();
    const onDeleteAccount = vi.fn(async () => {});
    render(
      <SettingsPage t={t} settings={loadSettings()} onSettings={onSettings} onClose={() => {}} account={{ name: '清和', id: 'A1B2', method: 'apple' }} onReplayTour={() => {}} onSignOut={onSignOut} onDeleteAccount={onDeleteAccount} />,
    );
    expect(screen.getByText('Apple')).toBeTruthy();
    fireEvent.click(screen.getByRole('radio', { name: '夜间' }));
    expect(onSettings).toHaveBeenCalledWith(expect.objectContaining({ theme: 'dark' }));
    fireEvent.click(screen.getByRole('button', { name: t.signOut }));
    expect(onSignOut).not.toHaveBeenCalled();
    fireEvent.click(screen.getAllByRole('button', { name: t.signOut }).at(-1)!);
    expect(onSignOut).toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: /删除账号/ }));
    expect(screen.getByRole('alertdialog').textContent).toContain(t.accountDeleteConfirm);
    fireEvent.click(screen.getByRole('button', { name: t.accountDeleteYes }));
    expect(onDeleteAccount).toHaveBeenCalled();
  });
});
