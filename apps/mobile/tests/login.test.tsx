/** The sign-in screen: short, equal buttons, the long explanation one tap away, and a welcome after. */
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { Splash } from '../src/ui/Splash';
import { STRINGS } from '../src/domain/i18n';
import { localAuth } from '../src/domain/profile';

afterEach(cleanup);
const t = STRINGS.zh;
const login = (welcoming = false) => render(<Splash t={t} progress={null} leaving={false} onEnter={() => {}} mode="login" auth={localAuth} onSignIn={() => {}} welcoming={welcoming} />);

describe('Sign-in screen', () => {
  it('keeps the long explanation off the page until 「了解来源」 is tapped, below the buttons, the face left clear', () => {
    const { container } = login();
    expect(screen.queryByText(t.modelStory[0])).toBeNull();
    // Nothing over the face: the title keeps only the name and 三清殿 · 梅花易数.
    expect(container.querySelector('.splash-title .model-badge, .splash-title .about-link')).toBeNull();
    expect(container.querySelector('.splash-foot .about-link')!.textContent).toMatch(/断语的来源/);
    // In the browser (as here) it leads to the homepage's 「为什么选问卦」, not a popup over the sign-in (2026-12-03).
    let asked: string | null = null;
    const listen = (e: Event) => (asked = (e as CustomEvent<string | null>).detail);
    window.addEventListener('wengua:home', listen);
    fireEvent.click(screen.getByRole('button', { name: `${t.aboutJudgments} ›` }));
    window.removeEventListener('wengua:home', listen);
    expect(asked).toBe('why');
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('offers Apple, Google and email as one set; one not connected says so and asks for nothing', () => {
    const { container } = login();
    expect([...container.querySelectorAll('.login-providers .provider-btn')].map((b) => b.textContent)).toEqual([t.loginApple, t.loginGoogle, t.loginEmail]);
    expect(screen.queryByText(t.loginPending)).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: t.loginEmail }));
    expect(screen.getByText(t.loginPending)).toBeTruthy();
    // No address or code is asked for a service that is not connected.
    expect(container.querySelector('input[type="email"], input[autocomplete="one-time-code"]')).toBeNull();
    expect(screen.getByRole('button', { name: t.loginEnter }).textContent).toBe(`${t.loginEnterShort} →`);
    expect(screen.getByRole('button', { name: t.loginGuest })).toBeTruthy();
  });

  it('puts the way in that works first: guest as the main button until an account service is connected', () => {
    const { container, unmount } = login();
    const order = () => [...container.querySelectorAll('.login-v2 > :not(.login-head)')].map((el) => el.className.split(' ')[0] || el.tagName);
    expect(order().slice(0, 4)).toEqual(['login-guest', 'name-line', 'login-or', 'login-providers']);
    expect(container.querySelector('.login-guest.is-primary')).toBeTruthy();
    expect(container.querySelector('.login-providers.is-compact')).toBeTruthy();
    unmount();
    const connected = render(<Splash t={t} progress={null} leaving={false} onEnter={() => {}} mode="login" auth={{ ...localAuth, methods: [...localAuth.methods, 'apple'] }} onSignIn={() => {}} />);
    const first = connected.container.querySelector('.login-v2 > :not(.login-head)')!;
    expect(first.className).toMatch(/login-providers/);
    expect(connected.container.querySelector('.login-guest.is-primary')).toBeNull();
  });

  it('signs in by email: a code is sent to the address, then the code signs in', async () => {
    const sent: string[] = [];
    const signed: unknown[] = [];
    render(
      <Splash
        t={t}
        progress={null}
        leaving={false}
        onEnter={() => {}}
        mode="login"
        auth={{ ...localAuth, methods: [...localAuth.methods, 'email'], sendCode: async (e) => void sent.push(e) }}
        onSignIn={(m, _n, e) => signed.push([m, e])}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: t.loginEmail }));
    const address = screen.getByLabelText(t.loginEmailPlaceholder);
    fireEvent.change(address, { target: { value: 'not-an-address' } });
    fireEvent.click(screen.getByRole('button', { name: t.loginSendCode }));
    expect(screen.getByText(t.loginEmailBad)).toBeTruthy();
    expect(sent).toEqual([]);
    fireEvent.change(address, { target: { value: 'reader@example.com' } });
    fireEvent.click(screen.getByRole('button', { name: t.loginSendCode }));
    expect(await screen.findByText(t.loginCodeSent)).toBeTruthy();
    expect(sent).toEqual(['reader@example.com']);
    fireEvent.change(screen.getByLabelText(t.loginCodePlaceholder), { target: { value: '12a3456' } });
    fireEvent.click(screen.getByRole('button', { name: t.loginVerify }));
    expect(signed).toEqual([['email', { email: 'reader@example.com', code: '123456' }]]);
  });

  it('shows 手机号登录 only once the SMS provider is on, and signs in with a texted code', async () => {
    const sent: string[] = [];
    const signed: unknown[] = [];
    const base = { ...localAuth, methods: [...localAuth.methods, 'apple', 'google', 'email', 'phone'] as typeof localAuth.methods, sendPhoneCode: async (p: string) => void sent.push(p) };
    const off = render(<Splash t={t} progress={null} leaving={false} onEnter={() => {}} mode="login" auth={{ ...base, phoneReady: async () => false }} onSignIn={() => {}} />);
    await Promise.resolve();
    expect(screen.queryByRole('button', { name: t.loginPhone })).toBeNull();
    off.unmount();
    const { container } = render(<Splash t={t} progress={null} leaving={false} onEnter={() => {}} mode="login" auth={{ ...base, phoneReady: async () => true }} onSignIn={(m, _n, e) => signed.push([m, e])} />);
    fireEvent.click(await screen.findByRole('button', { name: t.loginPhone }));
    expect(container.querySelector('.login-providers.is-four')).toBeTruthy();
    fireEvent.change(screen.getByLabelText(t.loginCountry), { target: { value: 'CN' } });
    const number = screen.getByLabelText(t.loginPhonePlaceholder);
    fireEvent.change(number, { target: { value: '1381234' } });
    fireEvent.click(screen.getByRole('button', { name: t.loginSendCode }));
    expect(screen.getByText(t.loginPhoneBad)).toBeTruthy();
    fireEvent.change(number, { target: { value: '138 1234 5678' } });
    fireEvent.click(screen.getByRole('button', { name: t.loginSendCode }));
    expect(await screen.findByText(t.loginPhoneCodeSent)).toBeTruthy();
    expect(sent).toEqual(['+8613812345678']);
    fireEvent.change(screen.getByLabelText(t.loginCodePlaceholder), { target: { value: '654321' } });
    fireEvent.click(screen.getByRole('button', { name: t.loginVerify }));
    expect(signed).toEqual([['phone', { phone: '+8613812345678', code: '654321' }]]);
  });

  it('enters from the title by a tap anywhere or by the 「轻触 · 入殿」 button, once each', () => {
    let entered = 0;
    const { container } = render(<Splash t={t} progress={null} leaving={false} onEnter={() => (entered += 1)} />);
    fireEvent.click(screen.getByRole('button', { name: t.splashEnter }));
    expect(entered).toBe(1);
    fireEvent.click(container.querySelector('.splash')!);
    expect(entered).toBe(2);
  });

  it('shows 「欢迎」 after signing in', () => {
    login(true);
    expect(screen.getByRole('status').textContent).toBe('欢迎');
  });
});
