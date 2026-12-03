import { describe, it, mock } from 'node:test';
import assert from 'node:assert/strict';
import type { UpdateState } from '../shared/types';
import { CHECK_EVERY_MS, createUpdater, FIRST_CHECK_MS, NOT_AVAILABLE_MESSAGE, NOT_READY_MESSAGE, shortError, type UpdaterBackend } from '../main/updater';

type Listener = (...args: never[]) => void;

function fakeBackend() {
  const listeners = new Map<string, Listener[]>();
  const fire = (event: string, ...args: unknown[]) => listeners.get(event)?.forEach((l) => (l as (...a: unknown[]) => void)(...args));
  let resolveCheck: (() => void) | null = null;
  let rejectCheck: ((err: Error) => void) | null = null;
  const backend = {
    on: (event: string, l: Listener) => listeners.set(event, [...(listeners.get(event) ?? []), l]),
    checkForUpdates: mock.fn(
      () =>
        new Promise<void>((res, rej) => {
          resolveCheck = res;
          rejectCheck = rej;
        }),
    ),
    downloadUpdate: mock.fn((): Promise<void> => Promise.resolve()),
    quitAndInstall: mock.fn(),
  };
  return {
    backend: backend as unknown as UpdaterBackend & typeof backend,
    fire,
    finish: () => resolveCheck?.(),
    fail: (err: Error) => rejectCheck?.(err),
  };
}

function setup(withBackend = true, autoOn = true) {
  const f = fakeBackend();
  const states: UpdateState[] = [];
  const auto = { on: autoOn };
  const timers: Array<{ fn: () => void; ms: number; repeat: boolean }> = [];
  const updater = createUpdater({
    backend: withBackend ? f.backend : null,
    auto: () => auto.on,
    emit: (s) => states.push(s),
    now: () => 1_000,
    setTimer: (fn, ms) => timers.push({ fn, ms, repeat: false }),
    setRepeat: (fn, ms) => timers.push({ fn, ms, repeat: true }),
  });
  return { ...f, updater, states, auto, timers };
}

const calls = (fn: { mock: { callCount(): number } }) => fn.mock.callCount();

describe('createUpdater', () => {
  it('is off without a backend: no checks, install refused', async () => {
    const t = setup(false);
    assert.deepEqual(t.updater.getState(), { status: 'off' });
    t.updater.start();
    assert.deepEqual(t.timers, []);
    assert.deepEqual(await t.updater.check(), { status: 'off' });
    assert.throws(() => t.updater.install(), { message: NOT_READY_MESSAGE });
  });

  it('checks shortly after launch, then every few hours', () => {
    const t = setup();
    assert.deepEqual(t.updater.getState(), { status: 'idle', checkedAt: null });
    t.updater.start();
    assert.deepEqual(
      t.timers.map(({ ms, repeat }) => ({ ms, repeat })),
      [
        { ms: FIRST_CHECK_MS, repeat: false },
        { ms: CHECK_EVERY_MS, repeat: true },
      ],
    );
    t.timers[0].fn();
    assert.equal(calls(t.backend.checkForUpdates), 1);
  });

  it('reports up to date with the time of the check', async () => {
    const t = setup();
    const done = t.updater.check();
    t.fire('checking-for-update');
    t.fire('update-not-available');
    t.finish();
    assert.deepEqual(await done, { status: 'idle', checkedAt: 1_000 });
    assert.deepEqual(
      t.states.map((s) => s.status),
      ['checking', 'idle'],
    );
  });

  it('joins a check already running', () => {
    const t = setup();
    void t.updater.check();
    void t.updater.check();
    assert.equal(calls(t.backend.checkForUpdates), 1);
  });

  it('with automatic updates on, downloads a new version, reports whole percents, then is ready', () => {
    const t = setup();
    void t.updater.check();
    t.fire('checking-for-update');
    t.fire('update-available', { version: '1.2.0' });
    t.fire('download-progress', { percent: 10.2 });
    t.fire('download-progress', { percent: 10.9 });
    t.fire('download-progress', { percent: 55.5 });
    t.fire('update-downloaded', { version: '1.2.0' });
    assert.equal(calls(t.backend.downloadUpdate), 1);
    assert.deepEqual(t.states, [
      { status: 'checking' },
      { status: 'downloading', version: '1.2.0', percent: 0 },
      { status: 'downloading', version: '1.2.0', percent: 10 },
      { status: 'downloading', version: '1.2.0', percent: 55 },
      { status: 'ready', version: '1.2.0' },
    ]);
  });

  it('with automatic updates off, reports a new version and downloads it only when asked', () => {
    const t = setup(true, false);
    assert.throws(() => t.updater.download(), { message: NOT_AVAILABLE_MESSAGE });
    t.fire('update-available', { version: '1.2.0' });
    assert.deepEqual(t.updater.getState(), { status: 'available', version: '1.2.0' });
    assert.equal(calls(t.backend.downloadUpdate), 0);
    t.updater.download();
    assert.equal(calls(t.backend.downloadUpdate), 1);
    assert.deepEqual(t.updater.getState(), { status: 'downloading', version: '1.2.0', percent: 0 });
  });

  it('turning automatic updates on downloads the available version', () => {
    const t = setup(true, false);
    t.updater.autoChanged();
    t.fire('update-available', { version: '1.2.0' });
    t.updater.autoChanged();
    assert.equal(calls(t.backend.downloadUpdate), 0);
    t.auto.on = true;
    t.updater.autoChanged();
    assert.equal(calls(t.backend.downloadUpdate), 1);
    assert.equal(t.updater.getState().status, 'downloading');
  });

  it('checks again while a version is available (a newer one may have come)', () => {
    const t = setup(true, false);
    t.fire('update-available', { version: '1.2.0' });
    void t.updater.check();
    assert.equal(calls(t.backend.checkForUpdates), 1);
  });

  it('reports a download that fails to start', async () => {
    const t = setup(true, false);
    t.backend.downloadUpdate.mock.mockImplementationOnce(() => Promise.reject(new Error('disk full')));
    t.fire('update-available', { version: '1.2.0' });
    t.updater.download();
    await Promise.resolve();
    await Promise.resolve();
    assert.deepEqual(t.updater.getState(), { status: 'error', message: 'disk full', checkedAt: 1_000 });
  });

  it('installs only once an update is ready', () => {
    const t = setup();
    assert.throws(() => t.updater.install(), { message: NOT_READY_MESSAGE });
    t.fire('update-downloaded', { version: '1.2.0' });
    t.updater.install();
    assert.equal(calls(t.backend.quitAndInstall), 1);
  });

  it('does not check again while downloading or ready, and a later error keeps it ready', async () => {
    const t = setup();
    t.fire('update-available', { version: '1.2.0' });
    assert.equal((await t.updater.check()).status, 'downloading');
    t.fire('update-downloaded', { version: '1.2.0' });
    assert.equal((await t.updater.check()).status, 'ready');
    assert.equal(calls(t.backend.checkForUpdates), 0);
    t.fire('error', new Error('offline'));
    assert.deepEqual(t.updater.getState(), { status: 'ready', version: '1.2.0' });
  });

  it('reports a failed check with its first line, keeping the last successful check time', async () => {
    const t = setup();
    let done = t.updater.check();
    t.fire('update-not-available');
    t.finish();
    await done;
    done = t.updater.check();
    t.fire('checking-for-update');
    t.fail(new Error('HttpError: 404\nHeaders: {...}'));
    assert.deepEqual(await done, { status: 'error', message: 'HttpError: 404', checkedAt: 1_000 });
  });
});

describe('shortError', () => {
  it('keeps the first line, at most 200 characters', () => {
    assert.equal(shortError(new Error('a\nb')), 'a');
    assert.equal(shortError('x'.repeat(300)).length, 200);
    assert.equal(shortError(new Error('')), 'Update failed');
  });
});
