import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { generateArguments } from '@xmcl/core';
import { Authflow } from 'prismarine-auth';
import { authenticate, clearAccount, showDeviceCode } from './accounts.mjs';
import { javaArgumentFile, launchOptions, readRelease } from './game.mjs';

const profile = { id: '0123456789abcdef0123456789abcdef', name: 'TestPlayer' };

function configFor(testContext) {
  const config = mkdtempSync(join(tmpdir(), 'amyclient-test-'));
  testContext.after(() => rmSync(config, { recursive: true, force: true }));
  return config;
}

test('device login uses default settings and persists its cache until logout', async t => {
  const config = configFor(t);
  let prompts = 0;
  class FakeAuthflow {
    constructor(_name, cache, options, onCode) {
      assert.equal(options, undefined);
      this.cache = cache({ cacheName: 'live' });
      this.onCode = onCode;
    }

    async getMinecraftJavaToken(options) {
      assert.deepEqual(options, { fetchProfile: true });
      if (!this.cache.getCached().refresh) {
        this.onCode({ user_code: 'ABC-1234' });
        this.cache.setCachedPartial({ refresh: 'test-refresh' });
      }
      return { token: 'test-access', profile };
    }
  }
  const signIn = () => authenticate(config, FakeAuthflow, () => { prompts++; });
  assert.deepEqual(await signIn(), { accessToken: 'test-access', gameProfile: profile });
  await signIn();
  assert.equal(prompts, 1);
  if (process.getuid) assert.equal(statSync(join(config, 'microsoft-session', 'live.json')).mode & 0o777, 0o600);
  await clearAccount(config);
  await signIn();
  assert.equal(prompts, 2);
});

test('prismarine-auth reuses a cached Java token and fetches its profile', async t => {
  const config = configFor(t);
  const directory = join(config, 'microsoft-session');
  mkdirSync(directory, { mode: 0o700 });
  writeFileSync(join(directory, 'mca.json'), JSON.stringify({
    mca: { obtainedOn: Date.now(), expires_in: 3600, access_token: 'cached-test-access' },
  }), { mode: 0o600 });

  const fetch = t.mock.method(globalThis, 'fetch', async (url, options) => {
    assert.equal(url, 'https://api.minecraftservices.com/minecraft/profile');
    assert.equal(options.headers.Authorization, 'Bearer cached-test-access');
    return Response.json(profile);
  });
  const session = await authenticate(config, Authflow, () => assert.fail('Unexpected device-code request'));
  assert.deepEqual(session, { accessToken: 'cached-test-access', gameProfile: profile });
  assert.equal(fetch.mock.callCount(), 1);
});

test('device-code instructions use the official verification page', () => {
  const lines = [];
  showDeviceCode({ user_code: 'ABC-1234', verification_uri: 'https://example.org' }, line => lines.push(line));
  assert.match(lines[0], /https:\/\/www\.microsoft\.com\/link.*ABC-1234/);
  assert.throws(() => showDeviceCode({ user_code: 'invalid\ncode' }), /invalid device code/);
});

test('authentication fails when Java profile is unavailable', async t => {
  class NoProfile {
    async getMinecraftJavaToken() {
      return { token: 'test-access' };
    }
  }
  await assert.rejects(authenticate(configFor(t), NoProfile), /could not verify/i);
});

test('launch argument generation includes the Minecraft identity and isolated game directory', async t => {
  const config = configFor(t);
  const resourcePath = join(config, 'official');
  const version = {
    id: '1.21.1',
    minecraftVersion: '1.21.1',
    type: 'release',
    assets: '17',
    mainClass: 'net.minecraft.client.main.Main',
    libraries: [],
    arguments: {
      jvm: [],
      game: [
        '--username', '${auth_player_name}', '--uuid', '${auth_uuid}',
        '--accessToken', '${auth_access_token}', '--userType', '${user_type}',
        '--gameDir', '${game_directory}',
      ],
    },
  };
  const options = launchOptions({ config, version, resourcePath, javaPath: 'java' }, { accessToken: 'test-access', gameProfile: profile });
  const args = await generateArguments(options);
  assert.deepEqual(args.slice(-10), [
    '--username', profile.name, '--uuid', profile.id,
    '--accessToken', 'test-access', '--userType', 'msa',
    '--gameDir', join(config, 'game', version.id),
  ]);
  assert.equal(javaArgumentFile(['space here', 'path\\name', '"quoted"']), '"space here"\n"path\\\\name"\n"\\"quoted\\""');
  await assert.rejects(readRelease(resourcePath, '../1.21.1'), /vanilla/);
  await assert.rejects(readRelease(resourcePath, '1.21.1'), /official launcher/);
});
