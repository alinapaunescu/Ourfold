import {
  createFamilyApi,
  FamilyApiError,
  isWellFormedInviteCode,
  normalizeInviteCode,
  type RpcCaller,
  type RpcResult,
} from '../api';

const FAMILY_ID = '33333333-3333-4333-8333-333333333333';

/** Fake rpc: records calls and answers with the given result. */
function fakeRpc(result: RpcResult | (() => never)) {
  const calls: { fn: string; args: Record<string, unknown> }[] = [];
  const rpc: RpcCaller = (fn, args) => {
    calls.push({ fn, args });
    return Promise.resolve(typeof result === 'function' ? result() : result);
  };
  return { rpc, calls };
}

async function errorCodeOf(promise: Promise<unknown>): Promise<string> {
  try {
    await promise;
  } catch (error) {
    if (error instanceof FamilyApiError) return error.code;
    throw error;
  }
  throw new Error('expected the call to fail');
}

describe('invite codes', () => {
  it.each([
    ['abc234', 'ABC234', true],
    [' ab c2 34 ', 'ABC234', true],
    ['ABCD1O', 'ABCD1O', false], // 1 and O are never used
    ['ABC23', 'ABC23', false],
  ])('%j normalises to %j (well formed: %s)', (input, normalized, valid) => {
    expect(normalizeInviteCode(input)).toBe(normalized);
    expect(isWellFormedInviteCode(input)).toBe(valid);
  });
});

describe('createFamilyApi', () => {
  it('createFamily sends the RPC arguments and returns the id', async () => {
    const { rpc, calls } = fakeRpc({ data: FAMILY_ID, error: null });
    await expect(createFamilyApi(rpc).createFamily('Os', 'Europe/Bucharest')).resolves.toBe(
      FAMILY_ID,
    );
    expect(calls).toEqual([
      { fn: 'create_family', args: { p_name: 'Os', p_home_timezone: 'Europe/Bucharest' } },
    ]);
  });

  it('maps a known SQL error message to its code', async () => {
    const { rpc } = fakeRpc({ data: null, error: { message: 'invalid_timezone', code: '22023' } });
    expect(await errorCodeOf(createFamilyApi(rpc).createFamily('Os', 'Nowhere'))).toBe(
      'invalid_timezone',
    );
  });

  it('maps an unknown error message to "unexpected"', async () => {
    const { rpc } = fakeRpc({
      data: null,
      error: { message: 'TypeError: Network request failed' },
    });
    expect(await errorCodeOf(createFamilyApi(rpc).leaveFamily(FAMILY_ID))).toBe('unexpected');
  });

  it('treats a rejected rpc call as "unexpected"', async () => {
    const { rpc } = fakeRpc(() => {
      throw new Error('boom');
    });
    expect(await errorCodeOf(createFamilyApi(rpc).createInvite(FAMILY_ID))).toBe('unexpected');
  });

  it('rejects a malformed response instead of passing it on', async () => {
    const { rpc } = fakeRpc({ data: 'not-a-uuid', error: null });
    expect(await errorCodeOf(createFamilyApi(rpc).createFamily('Os', 'UTC'))).toBe('unexpected');
  });

  it('createInvite returns a well-formed code', async () => {
    const { rpc } = fakeRpc({ data: 'K7PQ2X', error: null });
    await expect(createFamilyApi(rpc).createInvite(FAMILY_ID)).resolves.toBe('K7PQ2X');
  });

  it('acceptInvite normalises the code and returns the family id', async () => {
    const { rpc, calls } = fakeRpc({ data: { ok: true, family_id: FAMILY_ID }, error: null });
    await expect(createFamilyApi(rpc).acceptInvite(' k7pq 2x ')).resolves.toBe(FAMILY_ID);
    expect(calls[0]?.args).toEqual({ p_code: 'K7PQ2X' });
  });

  it.each(['invalid_code', 'invite_expired', 'invite_used', 'already_member', 'too_many_attempts'])(
    'acceptInvite turns {ok: false, error: %s} into that error code',
    async (error) => {
      const { rpc } = fakeRpc({ data: { ok: false, error }, error: null });
      expect(await errorCodeOf(createFamilyApi(rpc).acceptInvite('K7PQ2X'))).toBe(error);
    },
  );

  it('previewInvite normalises the code and returns who is in the family', async () => {
    const preview = {
      family: { name: 'The Os' },
      members: [{ display_name: 'Sam', color: '#9B6BC2', role: 'owner' }],
      children: [{ name: 'Robin', birth_date: '2026-10-15', due_date: null }],
    };
    const { rpc, calls } = fakeRpc({ data: { ok: true, ...preview }, error: null });
    await expect(createFamilyApi(rpc).previewInvite('k7pq 2x')).resolves.toEqual(preview);
    expect(calls[0]).toEqual({ fn: 'preview_invite', args: { p_code: 'K7PQ2X' } });
  });

  it('previewInvite turns a failure into its error code', async () => {
    const { rpc } = fakeRpc({ data: { ok: false, error: 'invite_expired' }, error: null });
    expect(await errorCodeOf(createFamilyApi(rpc).previewInvite('K7PQ2X'))).toBe('invite_expired');
  });

  it('removeMember sends both ids', async () => {
    const { rpc, calls } = fakeRpc({ data: null, error: null });
    await createFamilyApi(rpc).removeMember(FAMILY_ID, '11111111-1111-4111-8111-111111111111');
    expect(calls[0]).toEqual({
      fn: 'remove_member',
      args: { p_family_id: FAMILY_ID, p_user_id: '11111111-1111-4111-8111-111111111111' },
    });
  });
});
