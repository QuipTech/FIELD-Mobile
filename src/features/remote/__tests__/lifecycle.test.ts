import { runBeforeSignOut } from '@/auth/signOutTasks';
import { ApiError } from '@/lib/http';
import { connectByFieldId, connectToMachine, startOnMachine, stopRemote } from '../lifecycle';
import { useRemote } from '../store';

const mockPost = jest.fn();
const mockGet = jest.fn();
jest.mock('@/lib/http', () => ({
  ...jest.requireActual('@/lib/http'),
  http: {
    post: (...args: unknown[]) => mockPost(...args),
    get: (...args: unknown[]) => mockGet(...args),
  },
}));
const mockConnect = jest.fn();
const mockClose = jest.fn();
jest.mock('../media', () => ({
  connectMedia: (...args: unknown[]) => mockConnect(...args),
  closeMedia: () => mockClose(),
  currentLink: () => null,
}));

const S = '/machines/m1/remote-sessions';
const session = (status: string) => ({
  id: 's1',
  machineId: 'm1',
  status,
  access: 'prompt',
  heartbeatSeconds: 15,
});
const posted = () => mockPost.mock.calls.map((c) => c[0] as string);
const wait = (ms: number) => jest.advanceTimersByTimeAsync(ms);

beforeEach(async () => {
  jest.useFakeTimers();
  mockPost.mockReset().mockResolvedValue(session('active'));
  mockGet.mockReset();
  await stopRemote();
  mockPost.mockClear();
  mockConnect.mockClear();
});
afterEach(() => jest.useRealTimers());

describe('remote session', () => {
  it('waits for the operator, polling every 2 s, then connects', async () => {
    mockPost.mockResolvedValueOnce(session('requested'));
    mockGet.mockResolvedValue(session('active'));
    await startOnMachine('m1');
    expect(useRemote.getState().phase).toBe('waiting');
    expect(mockPost).toHaveBeenCalledWith(S, { control: true });
    await wait(2_000);
    expect(mockGet).toHaveBeenCalledWith(`${S}/s1`);
    expect(useRemote.getState().phase).toBe('connecting');
    expect(mockConnect).toHaveBeenCalledTimes(1);
  });

  it('shows a decline and does not end an already finished session', async () => {
    mockPost.mockResolvedValueOnce(session('requested'));
    mockGet.mockResolvedValue(session('declined'));
    await startOnMachine('m1');
    await wait(2_000);
    expect(useRemote.getState()).toMatchObject({
      phase: 'ended',
      message: 'The operator declined the request.',
    });
    expect(posted()).not.toContain(`${S}/s1/end`);
  });

  it('heartbeats and stops everything when the tablet ends it', async () => {
    await startOnMachine('m1');
    await wait(15_000);
    expect(mockPost).toHaveBeenCalledWith(
      `${S}/s1/heartbeat`,
      { interacted: true },
      expect.anything(),
    );
    mockPost.mockResolvedValue(session('ended'));
    await wait(15_000);
    expect(mockPost).toHaveBeenCalledWith(
      `${S}/s1/heartbeat`,
      { interacted: false },
      expect.anything(),
    );
    expect(useRemote.getState().phase).toBe('ended');
    expect(mockClose).toHaveBeenCalled();
    expect(posted()).toContain(`${S}/s1/recording/complete`);
    mockPost.mockClear();
    await wait(60_000);
    expect(mockPost).not.toHaveBeenCalled();
  });

  it('asks for the password, then sends it', async () => {
    mockPost.mockRejectedValueOnce(new ApiError(400, 'x', 'remote_password_required'));
    await startOnMachine('m1');
    expect(useRemote.getState().phase).toBe('password');
    await startOnMachine('m1', 'secret');
    expect(mockPost).toHaveBeenLastCalledWith(S, { control: true, password: 'secret' });
    expect(JSON.stringify(useRemote.getState())).not.toContain('secret');
  });

  it('ends a session that arrives after the user left', async () => {
    let answer: (value: unknown) => void = () => undefined;
    mockPost.mockImplementationOnce(() => new Promise((resolve) => (answer = resolve)));
    const starting = startOnMachine('m1');
    await wait(0);
    await stopRemote();
    answer(session('requested'));
    await starting;
    await wait(0);
    expect(posted()).toContain(`${S}/s1/end`);
    expect(useRemote.getState().phase).toBe('idle');
  });

  it('ends the session before sign-out clears the token', async () => {
    await startOnMachine('m1');
    await runBeforeSignOut();
    expect(posted()).toEqual([S, `${S}/s1/end`, `${S}/s1/recording/complete`]);
  });

  it('connects to a machine view only, and says why the tablet ended it', async () => {
    await connectToMachine('m1', 'pw', false);
    expect(mockPost).toHaveBeenCalledWith(S, { control: false, password: 'pw' });
    expect(useRemote.getState().phase).toBe('connecting');
    mockPost.mockResolvedValue({ ...session('ended'), endReason: 'tablet_ended' });
    await wait(15_000);
    expect(useRemote.getState().message).toBe('Ended on the tablet. It lasted 0:15.');
  });

  it('connects by FIELD ID and passes failures to the form', async () => {
    await connectByFieldId('123456789', 'pw', true);
    expect(mockPost).toHaveBeenCalledWith('/mc/remote-access/connect', {
      fieldId: '123456789',
      password: 'pw',
      control: true,
    });
    mockPost.mockRejectedValue(new ApiError(409, 'busy', 'remote_session_busy'));
    await expect(connectByFieldId('123456789', 'pw', true)).rejects.toThrow('busy');
  });
});
