import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { getKnowledge, type Knowledge } from './knowledge/knowledge';
import { chargesToday, completeJudgment, fillJudgment, freezeCast, judgmentInput, restoredCast, withEnglish, withJudgment, type CastRecord } from './domain/cast';
import { remoteProduct, serverReadings } from './services/readings';
import { accountCasts } from './services/historySync';
import { createVault } from './services/vault';
import { safeStore } from './domain/storage';
import { accountsReady } from './services/cloud';
import { judgmentFor, windowBody, windowDates } from './domain/judgment';
import { createFollowups, type Outcome, type Reminder } from './domain/followup';
import { createCollection, createDaily, dailySeen, dailySnapshot, keepDailySnapshot } from './domain/daily';
import { createCalendarProvider } from './domain/calendar';
import { askReminderPermission, onReminderTap, syncReminders } from './domain/reminders';
import { questionById, questionWording, shownQuestion, type ResolvedQuestion } from './domain/questionCatalog';
import { createHistory } from './domain/history';
import { createJournal } from './domain/journal';
import { placeStore } from './ui/placeStore';
import { coach } from './ui/coach';
import { FirstRun, firstRun } from './ui/FirstRun';
import { Tour, tour } from './ui/Tour';
import { ShakeCast } from './ui/ShakeCast';
import { StudyPage, type StudyExample } from './ui/StudyPage';
import { Exit } from './ui/Exit';
import { sameMatterCandidate } from './domain/sameMatter';
import { MEIHUA_OPEN } from './domain/launch';

/** 今天 / 昨天 / N 天前 */
function daysAgo(iso: string) {
  const d = Math.floor((new Date().setHours(0, 0, 0, 0) - new Date(iso).setHours(0, 0, 0, 0)) / 86_400_000);
  return d;
}
import { INITIAL_RITUAL, ritualReducer } from './domain/ritual';
import { effectivePace, isNight, loadSettings, saveSettings, type Settings } from './domain/settings';
import { STRINGS } from './domain/i18n';
import { deviceTimeZone } from './domain/calendar';
import { templeAudio, haptic } from './domain/audio';
import { EMPTY_FORM, type EntryForm } from './ui/HomeOverlay';
import { Splash } from './ui/Splash';
import { preloadWalkInArt } from './ui/walkInArt';
import { PAPER } from './ui/paper';

// The painted courtyard is fetched while the library loads, so it is there when the title shows.
if (!PAPER) void preloadWalkInArt();
import { hasWebGL } from './domain/quality';
import { MembershipSheet, type MembershipReason } from './ui/MembershipSheet';
import { OPEN_BETA, createMembership, purchaseProvider } from './domain/membership';
import { clearProfile, loadProfile, mergeProfile, saveProfile, type Profile, type SignInMethod } from './domain/profile';
import { createAppAuth, profileFromSession } from './services/appAuth';
import { useDesktop } from './ui/desktop';
import { deleteAccount, pullAccountProfile, pushAccountProfile, signOutAccount } from './services/accounts';
import { castRequest, entryProblem } from './ui/entry';
import { TempleView } from './ui/TempleView';
import { LibraryScreen } from './ui/LibraryScreen';
import { HistoryScreen } from './ui/HistoryScreen';
import { DebugScreen, type ManualCast } from './ui/DebugScreen';
import { ReferenceSheet } from './ui/ReferenceSheet';
import { WebWelcome, initialWelcome, onWeb, welcomePath, type WelcomePage } from './ui/WebWelcome';
import { BackLayer, enableBrowserBack } from './ui/edgeSwipe';

type Screen = 'temple' | 'library' | 'history' | 'debug';

/** A homepage question waiting for the sign-in (sessionStorage key). */

export function App() {
  const [settings, setSettingsState] = useState<Settings>(loadSettings);
  const t = STRINGS[settings.lang];
  const [knowledge, setKnowledge] = useState<Knowledge | null>(null);
  const [loadState, setLoadState] = useState<{ done: number; total: number; error: string | null }>({ done: 0, total: 3, error: null });
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [screen, setScreen] = useState<Screen>('temple');
  // 殿中三处: 问事香案 (home), 藏经阁 and 问事录 are places in the hall, not separate screens.
  // The place lives in placeStore, so switching never re-renders App.
  const setPlace = placeStore.set;
  const [ritual, dispatch] = useReducer(ritualReducer, INITIAL_RITUAL);
  const [record, setRecord] = useState<CastRecord | null>(null);
  const recordRef = useRef<CastRecord | null>(null);
  const [form, setForm] = useState<EntryForm>(EMPTY_FORM);
  const formRef = useRef(form);
  formRef.current = form;
  const [entryError, setEntryError] = useState<string | null>(null);
  // Opening: title screen → (tap) walk in from the forecourt → home tray.
  const [intro, setIntro] = useState<'waiting' | 'gliding' | 'done'>('waiting');
  const [splash, setSplash] = useState<'shown' | 'leaving' | 'gone'>('shown');
  // 网页没有「轻触开卷」那一页（那是手机 App 的开篇，2026-12-03 用户）：没登录直接是登录，登录了直接进。
  const [splashMode, setSplashMode] = useState<'title' | 'login'>(() => (onWeb() ? 'login' : 'title'));
  const [welcoming, setWelcoming] = useState(false);
  const signInPending = useRef(false);
  const [signInError, setSignInError] = useState<string | null>(null);
  const [profile, setProfile] = useState<Profile | null>(() => loadProfile());
  // Signed in with a real account (Apple, Google or an email code). Where accounts are configured a guest
  // or a device-only name no longer counts (2026-12-02): casting needs an account.
  const signedIn = !!profile && (!accountsReady() || (profile.method !== 'guest' && profile.method !== 'local'));
  // 网页版 (2026-12-01): a visitor who has not signed in lands on the welcome page; /about is the
  // about page. Never in the iOS app (ui/WebWelcome).
  // 2026-12-03 第二版（用户：官网首页就是介绍，点起卦再出来起卦）：/ 永远是公司首页，起卦在 /app。
  const [welcomePage, setWelcomePage] = useState<WelcomePage | null>(() => initialWelcome());
  useEffect(() => {
    if (!welcomePage) return;
    const section = document.getElementById(window.location.hash.slice(1));
    window.history.replaceState({ ww: welcomePage }, '', welcomePath(welcomePage) + (section ? window.location.hash : ''));
    if (section) void document.fonts?.ready.then(() => section.scrollIntoView({ block: 'start' }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  // 网页版: the browser's back button steps back inside the app (ui/edgeSwipe), not straight out of it.
  useEffect(() => {
    if (onWeb()) enableBrowserBack();
  }, []);
  useEffect(() => {
    const onPop = (e: PopStateEvent) => {
      void e;
      setWelcomePage(initialWelcome());
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);
  // Back from Apple / Google on the web (they return to /): once signed in, the address says /app, so a
  // reload stays in the app and the homepage stays at /.
  useEffect(() => {
    if (!signedIn || !onWeb() || welcomePage) return;
    if (window.location.pathname === '/' && !/access_token|refresh_token/.test(window.location.hash)) window.history.replaceState({ ww: null }, '', '/app');
  }, [signedIn, welcomePage]);
  // 网页版 (2026-12-02, the user's direction): no beginner tips in the browser. The homepage already
  // explains the steps, and the tips sat over the controls on a phone. In the app (2026-12-03) the old
  // five-page card and the scattered bubbles are retired too: the pages before login (ui/FirstRun)
  // explain the app, and ui/Tour walks one example cast step by step.
  useEffect(() => {
    coach.skipAll();
  }, []);
  // App 第一次打开、还没登录：先看几页介绍，再登录（2026-12-03 用户真机试用后定）。
  const [firstRunOpen, setFirstRunOpen] = useState(() => {
    if (onWeb() || firstRun.seen()) return false;
    const p = loadProfile();
    return !(p && (!accountsReady() || (p.method !== 'guest' && p.method !== 'local')));
  });
  // 只有真正第一次打开才放开屏动画；登录页「了解问卦」再打开时直接是介绍。
  const firstLaunch = useRef(firstRunOpen);
  // 「看完整介绍」与「我的 · 了解问卦」：官网首页与关于我们，在 App 里打开。
  const [appWelcome, setAppWelcome] = useState<WelcomePage | null>(null);
  // The name in the app's top bar (web only) leads back to the homepage.
  useEffect(() => {
    const home = (e: Event) => {
      const anchor = (e as CustomEvent<string | null>).detail;
      // 带栏目的（如「为什么选问卦」）去梅花易数页 /meihua，不带的回公司主页。
      window.history.pushState({ ww: anchor ? 'welcome' : 'home' }, '', anchor ? `/meihua#${anchor}` : '/');
      setWelcomePage(anchor ? 'welcome' : 'home');
      setSplash('gone');
      window.setTimeout(() => {
        const box = document.querySelector('.ww');
        const target = anchor ? box?.querySelector(`#${anchor}`) : null;
        if (target) target.scrollIntoView({ block: 'start' });
        else if (box) box.scrollTop = 0;
      }, 50);
    };
    window.addEventListener('wengua:home', home);
    return () => window.removeEventListener('wengua:home', home);
  }, []);
  // Sign-in: on this device (道号, guest) and, with the keys, Apple / Google / email (services/appAuth).
  const auth = useMemo(() => createAppAuth(), []);
  // 问事录、卦册、回访先写本机，再随账号存到服务器（services/vault）。
  const vault = useMemo(() => createVault(safeStore('local', true)), []);
  const history = useMemo(() => createHistory(vault.store), [vault]);
  const journal = useMemo(() => createJournal(vault.store), [vault]);
  // 应期回访: answers kept beside the records; followRev re-reads them after a change.
  const followups = useMemo(() => createFollowups(vault.store), [vault]);
  const [followRev, setFollowRev] = useState(0);
  const bumpFollow = useCallback(() => setFollowRev((n) => n + 1), []);
  // A record to open in 问事录 (from the hall's 回访 card or a reminder), a fresh token each time.
  const [detailRequest, setDetailRequest] = useState<{ castId: string; at: number } | null>(null);
  // 今日一卦 and 卦册 (which of the 64 the visitor has met).
  const daily = useMemo(() => createDaily(), []);
  const collection = useMemo(() => createCollection(), []);
  const [dailyRev, setDailyRev] = useState(0);
  // The hexagrams a cast just added to 卦册, shown once in its reading.
  const [newMet, setNewMet] = useState<{ castId: string; ids: number[] } | null>(null);
  // A hexagram page to open in 藏经阁 (from 今日一卦), a fresh token each time.
  const [bookRequest, setBookRequest] = useState<{ hexagramId: number; at: number } | null>(null);
  const openDetail = useCallback((castId: string) => {
    setDetailRequest({ castId, at: Date.now() });
    placeStore.set('records');
  }, []);
  const membership = useMemo(() => createMembership(), []);
  const [remindDenied, setRemindDenied] = useState(false);
  const [memberRev, setMemberRev] = useState(0);
  // Back from the web's Apple / Google sign-in: the session is there, the profile not yet.
  // Also when a guest or device-only name is saved here (2026-12-03, the user's report): a visitor who
  // entered as a guest and then signed in with Google kept the guest profile, so the page never saw the
  // account, went back to the title, and asked for Google again and again.
  useEffect(() => {
    if (signedIn) return;
    let live = true;
    void profileFromSession().then((p) => live && p && setProfile(p));
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  // Where purchases are open: the subscription, credits and opened readings come from the server
  // for whoever is signed in (and again after each change of account).
  useEffect(() => {
    if (OPEN_BETA || !purchaseProvider.sync) return;
    let live = true;
    void purchaseProvider.sync().then((state) => {
      if (!live || !state) return;
      membership.applyServer(state);
      setMemberRev((n) => n + 1);
    });
    return () => {
      live = false;
    };
  }, [membership, profile?.id]);
  const [memberSheet, setMemberSheet] = useState<{ reason: MembershipReason; castId: string | null } | null>(null);
  // An earlier cast that may be about the same matter (the visitor decides).
  const [repeatOf, setRepeatOf] = useState<CastRecord | null>(null);
  // A reference or guidance question being read (no cast).
  const [reference, setReference] = useState<{ question: ResolvedQuestion; conditions: Record<string, string> } | null>(null);
  // The 断语 of a cast just made is being looked up.
  const [busy, setBusy] = useState(false);
  // 完整仪式: shaking the 签筒 before the 三清; then the slip that fell (祖师赐卦), then the stone.
  const [shrine, setShrine] = useState<null | { rec: CastRecord | null; leaving?: boolean }>(null);
  // The cast whose slip was just shown as 祖师赐卦 (the stone does not say it a second time).
  const [slipFor, setSlipFor] = useState<string | null>(null);
  // 研习与校订, over whatever is open.
  // 研习与校订; from a 卦笺 it works through that very cast.
  const [study, setStudy] = useState<{ example: StudyExample | null } | null>(null);
  // The five-page introduction comes first; the arrow tour waits for it.

  const setSettings = useCallback((s: Settings) => {
    setSettingsState(s);
    saveSettings(s);
    templeAudio.setEnabled(s.sound);
  }, []);

  useEffect(() => {
    document.documentElement.lang = settings.lang === 'zh' ? 'zh-Hans' : 'en';
  }, [settings.lang]);
  // 网页版: a wide browser window is laid out for the desk (body.desktop, desktop.css).
  const desk = useDesktop();
  useEffect(() => {
    document.body.classList.toggle('desktop', desk);
    return () => document.body.classList.remove('desktop');
  }, [desk]);
  // 夜间模式: the whole app in 玄墨绿 (body.paper.night, styles in paper-night.generated.css).
  // 减少动效 (设置): pages fade instead of sliding (motion.css).
  useEffect(() => {
    document.body.classList.toggle('calm', settings.reducedMotion);
  }, [settings.reducedMotion]);
  useEffect(() => {
    const apply = () => document.body.classList.toggle('night', PAPER && isNight(settings.theme));
    apply();
    if (settings.theme !== 'system') return;
    const mq = globalThis.matchMedia?.('(prefers-color-scheme: dark)');
    mq?.addEventListener?.('change', apply);
    return () => mq?.removeEventListener?.('change', apply);
  }, [settings.theme]);

  // Where the 断语 come from: the server, one cast at a time (services/readings.ts), wherever
  // accounts are configured; otherwise the bundled interface (tests and builds without keys).
  const productFor = useCallback(
    (knowledge: Knowledge, rec: Pick<CastRecord, 'castId' | 'localWallClock'>, tutorial = false) =>
      serverReadings() ? remoteProduct(rec.castId, (rec.localWallClock ?? new Date().toISOString()).slice(0, 10), tutorial, settings.lang) : knowledge.product,
    [settings.lang],
  );
  // Whether a reading's 详断 can be read here. From the server, a reading has it or it has only the
  // 简断 (the server already applied membership, credits and the gift); otherwise this device's plan.
  const canRead = useCallback(
    (castId: string | null) => {
      if (!serverReadings()) return membership.canReadFull(castId);
      const j = castId ? history.list().find((r) => r.castId === castId)?.judgment : undefined;
      return j?.state === 'ready' && !j.partial;
    },
    [history, membership],
  );

  const openSavedJudgment = useCallback(async (knowledge: Knowledge, rec: CastRecord) => {
    const previous = rec.judgment;
    // Given only its 简断: ask the server again (a member now, a credit spent, the gift).
    if (previous?.state === 'ready' && previous.partial) {
      const question = questionById(rec.questionId);
      const input = judgmentInput(rec);
      if (!input || !question) return;
      const whole = await judgmentFor(productFor(knowledge, rec), question, input);
      const current = recordRef.current;
      if (whole.state !== 'ready' || whole.partial || current?.castId !== rec.castId) return;
      try {
        const completed = completeJudgment(current, whole) as CastRecord;
        history.fill(completed);
        recordRef.current = completed;
        setRecord(completed);
        setMemberRev((n) => n + 1);
      } catch (e) {
        console.error(e);
      }
      return;
    }
    // Cast while its 断语 was still being written: read it now if it has been (for the original day).
    if (previous?.state === 'missing' && (previous.reason === 'pending-authoring' || previous.reason === 'pending-review')) {
      const question = questionById(rec.questionId);
      const input = judgmentInput(rec);
      if (!input || !question) return;
      const written = await judgmentFor(productFor(knowledge, rec), question, input);
      const current = recordRef.current;
      if (written.state !== 'ready' || current?.castId !== rec.castId) return;
      const filled = fillJudgment(current, written) as CastRecord;
      history.fill(filled);
      recordRef.current = filled;
      setRecord(filled);
      return;
    }
    // Read in English, saved without English (cast in Chinese, or no translation then): the same 断语
    // is asked again (the server counts a cast once) for its English; nothing else changes.
    if (serverReadings() && settings.lang === 'en' && previous?.state === 'ready' && !previous.en) {
      const question = questionById(rec.questionId);
      const input = judgmentInput(rec);
      if (!input || !question) return;
      const again = await judgmentFor(productFor(knowledge, rec), question, input);
      const current = recordRef.current;
      if (again.state !== 'ready' || !again.en || current?.castId !== rec.castId) return;
      try {
        const translated = withEnglish(current, again) as CastRecord;
        history.fill(translated);
        recordRef.current = translated;
        setRecord(translated);
      } catch {
        /* Another 断语 now (a newer draft): the saved one is kept, in Chinese. */
      }
      return;
    }
    // (Older records only, read from the bundled library: never asked of the server.)
    if (serverReadings() || previous?.state !== 'ready' || previous.timing?.windows.length || previous.timing?.phaseNotes?.length ||
        (previous.contentQuestionId ?? previous.questionId) !== 'career.promotion-pay.promotion') return;
    const question = questionById(rec.questionId);
    const input = judgmentInput(rec);
    if (!input || !question) return;
    const updated = await judgmentFor(knowledge.product, question, input);
    if (updated.state !== 'ready' || updated.decisionId !== previous.decisionId ||
        updated.castingDate !== previous.castingDate || updated.monthBranch !== previous.monthBranch) return;
    const current = recordRef.current;
    if (current?.castId !== rec.castId) return;
    const repaired = {...current, judgment: {...previous, timing: updated.timing, calculation: updated.calculation}};
    recordRef.current = repaired;
    setRecord(repaired);
  }, [history, productFor, settings.lang]);

  // The latest casts, for the confirm page's 同一时辰 note (read again after each cast or deletion).
  const recentCasts = useMemo(
    () => history.list().slice(0, 12).map((r) => ({ createdAt: r.createdAt, method: r.method, hex: `${r.stages.primary.name} → ${r.stages.changed.name}` })),
    [history, record?.castId, memberRev], // eslint-disable-line react-hooks/exhaustive-deps
  );
  // 应期 are part of 详断: only records whose 详断 the visitor can read are asked about or reminded of.
  const readableRecords = useCallback(() => history.list().filter((r) => canRead(r.castId)), [history, canRead]);
  const reminderText = useCallback(
    (w: Reminder) => {
      const when = windowDates(w.dates, w.first, settings.lang);
      if (w.kind === 'end') return { title: t.notifyTitle, body: t.notifyBody(when) };
      // The morning it opens: what the reading said to watch for (English when the reading has it).
      const body = windowBody(w.text);
      const watch = settings.lang === 'en' ? w.en?.text ?? '' : body.text;
      return { title: t.notifyStartTitle(w.valence), body: t.notifyStartBody(when, watch, body.around) };
    },
    [t, settings.lang],
  );
  useEffect(() => {
    void syncReminders(readableRecords(), followups, settings.timingReminders, reminderText);
  }, [readableRecords, followups, settings.timingReminders, reminderText, followRev, memberRev, record?.castId]);
  useEffect(() => onReminderTap(openDetail), [openDetail]);

  // Casts made while their 断语 was still being written get it once it is (问事录, detail and 读卦 alike).
  const fillWritten = useCallback(async (knowledge: Knowledge) => {
    // From the server, not in the background: a 断语 given now counts toward today's readings, so it
    // is asked for only when the visitor opens that cast (openSavedJudgment).
    if (serverReadings()) return;
    const waiting = history.list().filter((r) => r.judgment?.state === 'missing' && (r.judgment.reason === 'pending-authoring' || r.judgment.reason === 'pending-review'));
    for (const rec of waiting) {
      const question = questionById(rec.questionId);
      const input = judgmentInput(rec);
      if (!input || !question) continue;
      const written = await judgmentFor(productFor(knowledge, rec), question, input).catch(() => null);
      if (written?.state === 'ready') history.fill(fillJudgment(rec, written) as CastRecord);
    }
    bumpFollow();
  }, [history, bumpFollow, productFor]);

  // 头像与名字 with the account (2026-12-03): after signing in, or here on another device, the newer copy
  // wins; one changed here while offline goes up now.
  useEffect(() => {
    if (!profile?.userId || !accountsReady()) return;
    let live = true;
    void pullAccountProfile()
      .then((remote) => {
        if (!live) return;
        const cur = loadProfile();
        if (!cur || cur.userId !== profile.userId) return;
        const { profile: next, push } = mergeProfile(cur, remote);
        if (next !== cur) {
          saveProfile(next);
          setProfile(next);
        }
        if (push && next.editedAt) void pushAccountProfile({ name: next.name, avatar: next.avatar ?? null, at: next.editedAt }).catch(() => undefined);
      })
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [profile?.userId]);
  /** 个人资料 saved: on this device at once, then with the account ('local' when that has to wait). */
  const saveOwnProfile = async ({ name, avatar }: { name: string; avatar: string | null }): Promise<'synced' | 'local'> => {
    const cur = loadProfile() ?? profile;
    if (!cur) throw new Error('no profile');
    const next: Profile = { ...cur, name, avatar, editedAt: new Date().toISOString() };
    saveProfile(next);
    setProfile(next);
    if (!next.userId || !accountsReady()) return 'synced';
    try {
      await pushAccountProfile({ name, avatar, at: next.editedAt! });
      return 'synced';
    } catch {
      return 'local';
    }
  };

  // 问事录 from the account: after signing in (here or on another device), the casts kept under the
  // account that this device does not have are brought back (services/historySync).
  useEffect(() => {
    if (!knowledge || !profile || !accountsReady()) return;
    let alive = true;
    void vault
      .sync()
      .then((merged) => {
        if (alive && merged) bumpFollow();
        return accountCasts();
      })
      .then((remote) => {
        if (!alive) return;
        const have = new Set(history.list().map((r) => r.castId));
        const tz = deviceTimeZone();
        let added = 0;
        // Oldest first, so the newest ends up on top of 问事录.
        for (const c of [...remote].reverse()) {
          if (have.has(c.castId)) continue;
          const rec = restoredCast(knowledge.library, c, tz);
          if (!rec) continue;
          history.save(rec as CastRecord);
          added += 1;
        }
        // 卦册 follows the account's casts (it was cleared on signing out).
        collection.meet(history.list().flatMap((r) => [r.stages.primary.id, r.stages.mutual.id, r.stages.changed.id]), 'cast');
        if (added) bumpFollow();
      })
      .catch((e: unknown) => console.warn('history restore', e));
    return () => {
      alive = false;
    };
  }, [knowledge, profile?.id, history, vault, bumpFollow]); // eslint-disable-line react-hooks/exhaustive-deps

  // Load bundled texts once; failures can be retried.
  useEffect(() => {
    let alive = true;
    setLoadState((s) => ({ ...s, error: null }));
    getKnowledge((done, total) => alive && setLoadState({ done, total, error: null }))
      .then((k) => {
        if (!alive) return;
        setKnowledge(k);
        // Casts made before 卦册 existed count as met.
        collection.meet(history.list().flatMap((r) => [r.stages.primary.id, r.stages.mutual.id, r.stages.changed.id]), 'cast');
        void fillWritten(k);
        // 入殿 always walks into the hall: a cast left open when the app was last closed is not
        // reopened on the stone table (it is saved, and stays in 问事录). Older versions kept a
        // marker for it; clear it.
        history.clearActive();
      })
      .catch((e: Error) => alive && setLoadState((s) => ({ ...s, error: e.message })));
    return () => {
      alive = false;
    };
  }, [loadAttempt, history, fillWritten]);

  // Background/foreground: pause audio; the ritual clock and renderer pause themselves.
  useEffect(() => {
    const onVis = () => (document.hidden ? templeAudio.suspend() : templeAudio.resume());
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, []);

  /**
   * Casts once: the hexagram is frozen, its 断语 is looked up (product question + 本卦 + 动爻 +
   * 月令 + casting day) and frozen with it, and only then is the record saved. The full ritual and
   * 简洁问事 both come through here: one cast, one 断语 lookup.
   */
  const castNow = async (): Promise<CastRecord | null> => {
    if (!knowledge) return null;
    const f = formRef.current;
    try {
      const base = freezeCast(
        knowledge.library,
        castRequest(f, { lang: settings.lang, timeZone: deviceTimeZone(), calendarPolicy: { ziHour: settings.ziHour, clock: settings.calendarClock } }),
      );
      const input = judgmentInput(base);
      const question = questionById(base.questionId);
      // 新手引导里起的那一卦不占当天的免费次数，也不占第一卦送的详断（2026-12-04 用户）；每个账号、每台设备一次。
      const practice = tour.atCast() && !membership.tutorialUsed();
      const rec = input && question ? withJudgment(base, await judgmentFor(productFor(knowledge, base, practice), question, input)) : base;
      // A cast that would be charged beyond today's readings is not kept (the visitor is asked first).
      // From the server, the server counts (and says so); otherwise this device does.
      const overLimit = serverReadings()
        ? rec.judgment?.state === 'missing' && rec.judgment.reason === 'daily-limit'
        : !practice && chargesToday(rec) && !membership.canCast();
      if (overLimit) {
        tour.blocked();
        setMemberSheet({ reason: 'limit', castId: null });
        return null;
      }
      try {
        history.save(rec);
      } catch {
        setEntryError(t.storageWriteFailed);
        return null;
      }
      // Only a cast that was given a written 断语 counts toward today's readings; the 新手引导's never does.
      if (practice && chargesToday(rec)) membership.markTutorial(rec.castId);
      else if (chargesToday(rec) && rec.questionId) membership.recordCast(rec.questionId);
      // A newcomer's first written reading is read in full (once). From the server, it says so.
      if (!practice && rec.judgment?.state === 'ready' && (!serverReadings() || rec.judgment.grantedBy === 'gift')) membership.giftFirst(rec.castId);
      const fresh = collection.meet([rec.stages.primary.id, rec.stages.mutual.id, rec.stages.changed.id], 'cast');
      setNewMet(fresh.length ? { castId: rec.castId, ids: fresh } : null);
      setMemberRev((n) => n + 1);
      recordRef.current = rec;
      setRecord(rec);
      tour.cast();
      return rec;
    } catch (e) {
      setEntryError((e as Error).message);
      leaveTemple();
      return null;
    }
  };

  const leaveTemple = () => {
    history.clearActive();
    setRepeatOf(null);
    recordRef.current = null;
    setRecord(null);
    dispatch({ type: 'RESET' });
    setScreen('temple'); // home is the hall itself
  };

  const enter = async (confirmedRepeat = false) => {
    // One cast per visit: a second tap (or a second submit) while one is made or shown does nothing.
    // 梅花易数未开放（domain/launch.ts）：哪里点进来都不起卦。
    if (!MEIHUA_OPEN || !knowledge || busy || recordRef.current) return;
    // A reading answers a question, chosen by tapping: it comes first.
    const problem = entryProblem(form);
    if (problem) {
      setEntryError(problem === 'question' ? t.needQuestion : problem === 'conditions' ? t.needCondition : problem === 'method' ? t.methodUnavailable : t.inputMissing);
      return;
    }
    setEntryError(null);
    // Reference and guidance questions are read at once: no cast, no ritual, nothing counted.
    const question = questionById(form.questionId);
    if (question && question.mode !== 'narrative') {
      setReference({ question, conditions: form.conditions });
      return;
    }
    // Same matter within seven days? Offer the original reading first (no new cast is used).
    if (!confirmedRepeat) {
      // The 新手引导's practice cast is not a matter asked (新手试用 2026-12-04).
      const practiceId = membership.tutorialCastId();
      const earlier = sameMatterCandidate(history.list().filter((r) => r.castId !== practiceId), form.questionId);
      if (earlier) {
        setRepeatOf(earlier);
        return;
      }
    }
    templeAudio.setEnabled(settings.sound); // within the user's gesture
    haptic(settings.haptics);
    // On paper (2026-11-15, the user: 「不要摇签了，直接点就起出来」) the cast is made on the tap and the
    // 卦笺 opens at once, its three hexagrams coming up one by one: no 签筒, no slip, no sound.
    if (PAPER) {
      setBusy(true);
      const rec = await castNow();
      setBusy(false);
      if (rec) toStone(rec);
      return;
    }
    // In the hall build every cast is shaking the 签筒 before the 三清; the cast is made when the
    // shaking stops (shrineCast).
    templeAudio.bowl(0.6);
    setShrine({ rec: null });
  };
  // The slip fell and was shown: to the stone, where the hexagrams carve in line by line with their
  // sounds (only the walk up the hall is left out).
  const toStone = (rec: CastRecord) => {
    setSlipFor(rec.castId);
    dispatch({ type: 'REVEAL', castId: rec.castId });
    setScreen('temple');
  };
  /** The shaking stopped: the cast is made at this moment (年月日时 or the chosen method). */
  const shrineCast = async () => {
    setBusy(true);
    const rec = await castNow();
    setBusy(false);
    if (!rec) return setShrine(null);
    setShrine({ rec });
  };

  // A record opened from 问事录 with 「看全文断语」 lands on 读卦 directly (a fresh token each time).
  const [readOnOpen, setReadOnOpen] = useState<{ castId: string; at: number } | null>(null);
  const openRecord = (rec: CastRecord, withRitual = false, read = false) => {
    setReadOnOpen(read ? { castId: rec.castId, at: Date.now() } : null);
    recordRef.current = rec;
    setRecord(rec);
    if (knowledge) void openSavedJudgment(knowledge, rec);
    dispatch({ type: 'RESET' });
    if (withRitual) dispatch({ type: 'BEGIN', castId: rec.castId });
    else dispatch({ type: 'RESUME', castId: rec.castId, phase: 'reading' });
    setScreen('temple');
  };
  // Stable handle for the memoised 问事录 panel.
  const openRecordRef = useRef(openRecord);
  openRecordRef.current = openRecord;

  const manualCast = (m: ManualCast) => {
    if (!knowledge || !MEIHUA_OPEN) return;
    const rec = freezeCast(knowledge.library, {
      method: 'manual',
      domainId: m.domainId,
      instant: new Date(),
      timeZone: deviceTimeZone(),
      manual: { primaryId: m.primaryId, movingLine: m.movingLine, monthBranch: m.monthBranch, dayGanzhi: m.dayGanzhi },
    });
    try {
      history.save(rec);
    } catch {
      setEntryError(t.storageWriteFailed);
      setScreen('temple');
      return;
    }
    if (m.withRitual) templeAudio.setEnabled(settings.sound);
    openRecord(rec, m.withRitual);
  };

  void memberRev;
  const memberLine = membership.isMember()
    ? (membership.entitlement().permanent ? `${t.memberPermanent} · ` : membership.entitlement().plan === 'yearly' ? `${t.memberPlanYearly} · ` : membership.entitlement().plan === 'monthly' ? `${t.memberPlanMonthly} · ` : '') + t.memberToday.replace('{n}', String(membership.castsToday())).replace('{max}', String(membership.dailyLimit()))
    : `${t.memberFree} · ${t.memberToday.replace('{n}', String(membership.castsToday())).replace('{max}', String(membership.dailyLimit()))}`;
  // 应期回访 in the hall: the most recent 应期 that has come and is not yet answered.
  const followAsk = useMemo(() => {
    if (!knowledge) return null;
    const w = followups.due(readableRecords())[0];
    const rec = w ? history.get(w.castId) : null;
    if (!w || !rec) return null;
    return {
      w,
      question: shownQuestion(rec.questionId, rec.question, settings.lang),
      when: windowDates(w.dates, w.first, settings.lang),
      onAnswer: (o: Outcome) => {
        followups.answer(w.castId, w.index, o);
        bumpFollow();
      },
      onLater: () => {
        followups.later(w.castId);
        bumpFollow();
      },
      onOpen: () => openDetail(w.castId),
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [knowledge, followRev, memberRev, record, settings.lang, readableRecords]);

  // 今日一卦: taken the first time the hall is open on a day (a new day after the app was in the background too).
  useEffect(() => {
    const onVis = () => document.visibilityState === 'visible' && setDailyRev((n) => n + 1);
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, []);
  const dailyView = useMemo(() => {
    // Today's, as kept earlier today, so 首页 shows it at once; otherwise worked out as soon as the texts are in.
    let snap = dailySnapshot();
    let at: { primaryId: number; seen: boolean } | null = snap ? { primaryId: snap.id, seen: dailySeen() } : null;
    if (knowledge) {
      try {
        const d = daily.today(knowledge.library, createCalendarProvider(), deviceTimeZone(), { ziHour: settings.ziHour, clock: settings.calendarClock });
        if (!snap || snap.id !== d.primaryId || snap.movingLine !== d.movingLine) {
          const h = knowledge.library.getHexagram(d.primaryId);
          const line = h.lines[d.movingLine - 1];
          snap = {
            day: d.day,
            id: h.id,
            name: h.name,
            theme: h.grade?.theme ?? '',
            bits: [...h.bitsBottomUp],
            text: h.reading.text,
            vernacular: h.reading.vernacular,
            imageVernacular: h.reading.imageVernacular,
            movingLine: d.movingLine,
            line: { label: line.label, text: line.text, vernacular: line.vernacular },
            timeLabel: d.timeLabel,
          };
          keepDailySnapshot(snap);
        }
        at = { primaryId: d.primaryId, seen: d.seen };
      } catch {
        /* keep what was kept */
      }
    }
    if (!snap || !at) return null;
    const primaryId = at.primaryId;
    return {
      ...snap,
      seen: at.seen,
      onSeen: () => {
        daily.markSeen();
        collection.meet([primaryId], 'daily');
        setDailyRev((n) => n + 1);
      },
      onRead: () => {
        setBookRequest({ hexagramId: primaryId, at: Date.now() });
        placeStore.set('library');
      },
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [knowledge, dailyRev, settings.ziHour, settings.calendarClock]);

  // 藏经阁 and 问事录 pages: built once per language/data change, reused across renders.
  const goAltar = useCallback(() => placeStore.back(), []);
  const libraryPanel = useMemo(
    () => (knowledge ? <LibraryScreen knowledge={knowledge} t={t} lang={settings.lang} onBack={goAltar} collection={collection} metRev={dailyRev + (newMet?.ids.length ?? 0)} openRequest={bookRequest} /> : null),
    [knowledge, t, settings.lang, goAltar, collection, dailyRev, newMet, bookRequest],
  );
  const recordsPanel = useMemo(
    () => (
      <HistoryScreen
        history={history}
        journal={journal}
        followups={followups}
        canRead={canRead}
        remindOn={settings.timingReminders}
        onFollowup={bumpFollow}
        openDetail={detailRequest}
        t={t}
        onOpen={(r, read) => {
          placeStore.set('altar');
          openRecordRef.current(r, false, read);
        }}
        onBack={goAltar}
      />
    ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [history, journal, t, goAltar, followups, detailRequest, settings.timingReminders, memberRev, bumpFollow],
  );
  // Pace of the next cast: the full ritual until a first reading exists, then quick (unless chosen).
  const pace = effectivePace(settings.ritualMode, history.list().length > 0);
  const walkIn = () => {
    templeAudio.setEnabled(settings.sound); // within the user's gesture
    templeAudio.bowl(0.8);
    setSplash('leaving');
    window.setTimeout(() => {
      setSplash('gone');
      setWelcoming(false);
      signInPending.current = false;
    }, settings.reducedMotion ? 150 : 1500);
    // Straight into the hall (2026-11-13): the walk through the courtyard was a long wait with
    // nothing to do. The title already shows the courtyard; the hall comes up as the title fades.
    setIntro('done');
  };
  // 网页：登录了就不停在开篇（Google、Apple 跳回来时也是），直接进问事。
  useEffect(() => {
    if (!onWeb() || splash !== 'shown') return;
    if (signedIn) {
      setSplash('gone');
      setIntro('done');
      setWelcoming(false);
      signInPending.current = false;
    } else if (splashMode === 'title') setSplashMode('login');
  }, [signedIn, splash, splashMode]);
  // First visit: sign in (a 道号 or as a guest) before walking in.
  const onSplashEnter = () => (signedIn ? walkIn() : setSplashMode('login'));
  const onSignIn = (method: SignInMethod, name: string, email?: { email?: string; phone?: string; code: string; password?: string }) => {
    if (signInPending.current) return;
    signInPending.current = true;
    setSignInError(null);
    templeAudio.setEnabled(settings.sound);
    auth
      .signIn(method, { name, ...email })
      .then((p) => {
        // The web's Apple / Google sign-in continues on their page and comes back here.
        if (!p) {
          signInPending.current = false;
          return;
        }
        setProfile(p);
        // A short change of light: the 三清 dim, 「欢迎入殿」, then the moonlit hall.
        setWelcoming(true);
        window.setTimeout(walkIn, settings.reducedMotion ? 600 : 2200);
      })
      .catch((e: unknown) => {
        signInPending.current = false;
        // Closing Apple's or Google's own sheet is not a failure.
        if (/cancel/i.test(String((e as Error)?.message ?? e))) return;
        setSignInError(email?.password ? t.loginPasswordFailed : method === 'email' || method === 'phone' ? t.loginCodeFailed : t.loginFailed);
      });
  };
  // 退出前把改动推上去；正式账号的记录推上去之后从本机清掉，下一个登录的人看不到（services/vault）。
  const leaveAccount = () => {
    // The account's own cache on this device: its plan and credits, and its 卦册 (rebuilt from the
    // account's 问事录 after the next sign-in).
    if (accountsReady()) {
      membership.forget();
      collection.clear();
      setMemberRev((n) => n + 1);
    }
    void vault.leave().finally(() => (bumpFollow(), signOutAccount()));
  };
  const onSwitchAccount = () => {
    leaveAccount();
    clearProfile();
    setProfile(null);
    setSignInError(null);
    setSplashMode('login');
  };
  // Home's ←: back to the title screen; 「轻触 · 入殿」 walks in again.
  // The hall's controls hide behind the title; the camera stays in the hall, so walking in
  // again skips the gate walk-in.
  const inHall = useRef(false);
  const backToTitle = () => {
    // 网页的「返回」回官网首页，不回开篇。
    if (onWeb()) {
      window.dispatchEvent(new CustomEvent('wengua:home', { detail: null }));
      return;
    }
    inHall.current = true;
    setSplashMode('title');
    setSplash('shown');
    setIntro('waiting');
  };
  const onSignOut = () => {
    inHall.current = true;
    leaveAccount();
    clearProfile();
    setProfile(null);
    setSplashMode('login');
    setSplash('shown');
    setIntro('waiting');
  };
  // Over the title the painted courtyard of the walk-in shows through ("live"); only from the hall
  // (no cast open), so the title never covers a ritual.
  const splashLayer =
    splash !== 'gone' && knowledge ? (
      <Splash t={t} progress={null} leaving={splash === 'leaving'} onEnter={onSplashEnter} onSwitch={onSwitchAccount} mode={splashMode} profile={profile} auth={auth} onSignIn={onSignIn} onAbout={() => setFirstRunOpen(true)} signInError={signInError} live={!PAPER && settings.quality !== '2d' && hasWebGL() && ritual.phase === 'idle'} welcoming={welcoming} />
    ) : null;

  // 开头介绍与 App 内的官网页：盖在开篇和殿内之上（只在 App 里）。
  const finishFirstRun = () => {
    firstLaunch.current = false;
    firstRun.done();
    setFirstRunOpen(false);
    if (!signedIn) {
      setSplashMode('login');
      setSplash('shown');
    }
  };
  const appLayers = (
    <>
      <Exit show={firstRunOpen} ms={360}>
      {firstRunOpen && (
        <FirstRun
          opening={firstLaunch.current}
          signedIn={signedIn}
          onDone={finishFirstRun}
          onMore={() => {
            firstRun.done();
            setAppWelcome('welcome');
          }}
        />
      )}
      </Exit>
      {appWelcome && (
        <WebWelcome
          page={appWelcome}
          onClose={() => setAppWelcome(null)}
          onNavigate={(page, anchor) => {
            setAppWelcome(page);
            window.setTimeout(() => {
              const box = document.querySelector('.ww');
              const target = anchor ? box?.querySelector(`#${anchor}`) : null;
              if (target) target.scrollIntoView({ block: 'start' });
              else if (box) box.scrollTop = 0;
            }, 0);
          }}
          onStart={() => {
            setAppWelcome(null);
            if (firstRunOpen) finishFirstRun();
          }}
          onLogin={() => {
            setAppWelcome(null);
            if (firstRunOpen) finishFirstRun();
          }}
        />
      )}
    </>
  );

  if (welcomePage) {
    const leaveWelcome = () => {
      window.history.pushState({ ww: null }, '', '/app');
      setWelcomePage(null);
      document.title = '问卦';
    };
    return (
      <WebWelcome
        page={welcomePage}
        onNavigate={(page, anchor) => {
          window.history.pushState({ ww: page }, '', welcomePath(page) + (anchor ? '#' + anchor : ''));
          setWelcomePage(page);
          window.setTimeout(() => {
            const box = document.querySelector('.ww');
            const target = anchor ? box?.querySelector(`#${anchor}`) : null;
            if (target) target.scrollIntoView({ block: 'start' });
            else if (box) box.scrollTop = 0;
          }, 0);
        }}
        onStart={() => {
          leaveWelcome();
          if (signedIn) return;
          setSplashMode('login');
          setSplash('shown');
        }}
        onLogin={() => {
          leaveWelcome();
          setSplashMode('login');
          setSplash('shown');
        }}
        signedIn={signedIn}
      />
    );
  }
  if (!knowledge) {
    return (
      <>
        <Splash t={t} progress={loadState.done / Math.max(1, loadState.total)} error={loadState.error} leaving={false} onEnter={() => {}} onRetry={() => setLoadAttempt((n) => n + 1)} />
        {appLayers}
      </>
    );
  }
  switch (screen) {
    case 'temple':
      return (
        <>
        {splashLayer}
        {appLayers}
        <Exit show={!!study && !!knowledge}>{study && knowledge && <BackLayer level={2} onBack={() => setStudy(null)} />}{study && knowledge && <StudyPage knowledge={knowledge} t={t} example={study.example} onClose={() => setStudy(null)} />}</Exit>
        {/* 完整仪式: the 签筒 before the 三清 (the hall stays behind it), then the slip that fell. */}
        <ShakeCast
          t={t}
          open={!!shrine}
          question={(() => {
            const q = questionById(form.questionId);
            return q ? questionWording(q, form.conditions, settings.lang) : '';
          })()}
          bestow={
            shrine?.rec && knowledge
              ? (() => {
                  const p = shrine.rec.stages.primary;
                  const h = knowledge.library.getHexagram(p.id);
                  return { name: p.name, grade: p.displayGrade, theme: h.grade?.theme ?? '', poem: h.grade?.poem ?? '' };
                })()
              : null
          }
          onClose={() => setShrine(null)}
          onCast={() => void shrineCast()}
          onBestow={() => templeAudio.qing(1, 0.8)}
          leaving={!!shrine?.leaving}
          onContinue={() => {
            const rec = shrine?.rec;
            if (!rec || shrine?.leaving) return;
            // The stone starts under the slip, which then fades into it: nothing in between.
            toStone(rec);
            setShrine({ rec, leaving: true });
            window.setTimeout(() => setShrine(null), 900);
          }}
          onHaptic={(ms) => haptic(settings.haptics, ms)}
        />
        {/* 新手引导（只在 App 里）：以「求职录用」为例，跟着做一次起卦。 */}
        {MEIHUA_OPEN && splash === 'gone' && !onWeb() && !firstRunOpen && screen === 'temple' && <Tour t={t} />}
        <TempleView
          knowledge={knowledge}
          record={record}
          ritual={ritual}
          dispatch={dispatch}
          settings={settings}
          t={t}
          onExit={leaveTemple}
          onNewCast={leaveTemple}
          journal={journal}
          libraryPanel={libraryPanel}
          recordsPanel={recordsPanel}
          home={{
            form,
            error: entryError,
            pace,
            // 同一时辰起过的卦（新手试用 2026-12-04：一小时内问四件事卦全一样，以为是写死的）。
            recentCasts,
            onForm: (f: typeof form) => {
              setEntryError(null);
              setForm(f);
            },
            onSettings: setSettings,
            onEnter: () => void enter(),
            busy,
            // 内测: no membership entry (OPEN_BETA).
            onMembership: OPEN_BETA ? undefined : () => setMemberSheet({ reason: 'browse', castId: null }),
            memberLine: memberLine,
            onLibrary: () => setPlace('library'),
            onHistory: () => setPlace('records'),
            onTitle: backToTitle,
            onDebug: () => setScreen('debug'),
            onSignOut,
            profileName: profile?.name ?? '',
            followup: followAsk,
            daily: dailyView,
            me: (() => {
              const records = history.list();
              const book = journal.all();
              return {
                name: profile?.name ?? '',
                avatar: profile?.avatar ?? null,
                // 个人资料: 头像与名字 (an account or a 道号; a guest has neither).
                ...(profile && profile.method !== 'guest' ? { onSaveProfile: saveOwnProfile } : {}),
                id: profile && profile.method !== 'guest' ? profile.id.replace(/[^a-z0-9]/gi, '').slice(-8).toUpperCase() : '',
                guest: !profile || profile.method === 'guest',
                method: profile?.method,
                records,
                saved: records.filter((r) => book[r.castId]).length,
                met: collection.count(),
                tally: followups.tally(records),
                symbolOf: (r: CastRecord) => knowledge?.library.getHexagram(r.stages.primary.id).symbol ?? '',
                questionOf: (r: CastRecord) => (r.question ? shownQuestion(r.questionId, r.question, settings.lang) : r.stages.primary.name),
                onOpenRecord: (r: CastRecord) => (openDetail(r.castId), placeStore.markFromMe()),
                onRecords: () => (setPlace('records'), placeStore.markFromMe('all')),
                onSaved: () => (setPlace('records'), placeStore.markFromMe('saved')),
                onLibrary: () => (setPlace('library'), placeStore.markFromMe()),
                onStudy: () => setStudy({ example: null }),
                ...(onWeb() ? {} : { onIntro: () => setFirstRunOpen(true), onSite: (page: WelcomePage) => setAppWelcome(page) }),
                onSignIn: onSignOut,
                onSignOut,
                // Purchases open: the membership card, with its plans.
                ...(OPEN_BETA ? {} : { member: { line: memberLine, credits: membership.credits(), kind: membership.entitlement().permanent ? 'permanent' : membership.isMember() ? 'paid' : 'free', onOpen: () => setMemberSheet({ reason: 'browse', castId: null }) } }),
                // An online account can be deleted here (App Store rule 5.1.1(v)).
                ...(profile?.userId
                  ? {
                      onDeleteAccount: async () => {
                        await deleteAccount();
                        vault.forget();
                        bumpFollow();
                        clearProfile();
                        setProfile(null);
                        inHall.current = true;
                        setSplashMode('login');
                        setSplash('shown');
                        setIntro('waiting');
                      },
                    }
                  : {}),
              };
            })(),
          }}
          intro={intro}
          onIntroDone={() => setIntro('done')}
          membership={membership}
          memberRev={memberRev}
          memberOpen={!!memberSheet}
          onOpenMembership={(reason, castId) => setMemberSheet({ reason, castId })}
          readOnOpen={readOnOpen}
          slipFor={slipFor}
          onStudy={(example) => setStudy({ example: example ?? null })}
          newMet={newMet && newMet.castId === record?.castId ? { names: newMet.ids.map((id) => knowledge.library.getHexagram(id).name), count: collection.count() } : null}
          remind={{
            on: settings.timingReminders,
            // 走查 2026-12-04: with notifications refused, the button did nothing; now it says where to turn them on.
            denied: remindDenied,
            onTurnOn: async () => {
              if (await askReminderPermission()) {
                setRemindDenied(false);
                setSettings({ ...settings, timingReminders: true });
              } else setRemindDenied(true);
            },
          }}
        />
        <Exit show={!!(memberSheet)}>{memberSheet && (
          <MembershipSheet
            t={t}
            lang={settings.lang}
            membership={membership}
            store={purchaseProvider}
            reason={memberSheet.reason}
            castId={memberSheet.castId}
            onClose={() => setMemberSheet(null)}
            onChanged={() => {
              setMemberRev((n) => n + 1);
              // A purchase or a credit spent: the open reading, if given only its 简断, is asked again.
              const open = recordRef.current;
              if (knowledge && open?.judgment?.state === 'ready' && open.judgment.partial) void openSavedJudgment(knowledge, open);
            }}
          />
        )}</Exit>
        <Exit show={!!(reference)}>{reference && (
          <ReferenceSheet
            t={t}
            lang={settings.lang}
            question={reference.question}
            conditions={reference.conditions}
            sectionTitle={(id) => {
              try {
                return knowledge.library.getSection(id)?.title ?? null;
              } catch {
                return null;
              }
            }}
            onClose={() => setReference(null)}
          />
        )}</Exit>
        <Exit show={!!(repeatOf)}>{repeatOf && (
          <div className="sheet-backdrop" onClick={() => setRepeatOf(null)}>
            <BackLayer onBack={() => setRepeatOf(null)} />
            <section className="sheet repeat-sheet" role="alertdialog" aria-label={t.sameMatterTitle} onClick={(e) => e.stopPropagation()}>
              <div className="sheet-body member-body">
                <div className="member-reason">
                  <h3>{t.sameMatterTitle}</h3>
                  <p>{t.sameMatterText(daysAgo(repeatOf.createdAt), shownQuestion(repeatOf.questionId, repeatOf.question, settings.lang), `${repeatOf.stages.primary.name} → ${repeatOf.stages.changed.name}`)}</p>
                </div>
                <button
                  type="button"
                  className="enter-seal small"
                  onClick={() => {
                    const r = repeatOf;
                    setRepeatOf(null);
                    openRecord(r);
                  }}
                >
                  {t.sameMatterYes}
                </button>
                <button
                  type="button"
                  className="text-btn member-restore"
                  onClick={() => {
                    setRepeatOf(null);
                    void enter(true);
                  }}
                >
                  {t.sameMatterNo}
                </button>
              </div>
            </section>
          </div>
        )}</Exit>
        </>
      );
    case 'library':
      return <LibraryScreen knowledge={knowledge} t={t} lang={settings.lang} onBack={() => setScreen('temple')} />;
    case 'history':
      return <HistoryScreen history={history} journal={journal} followups={followups} canRead={canRead} remindOn={settings.timingReminders} onFollowup={bumpFollow} t={t} onOpen={(r, read) => openRecord(r, false, read)} onBack={() => setScreen('temple')} />;
    case 'debug':
      return <DebugScreen knowledge={knowledge} t={t} lang={settings.lang} onCast={manualCast} onBack={() => setScreen('temple')} />;
    default:
      return null;
  }
}
