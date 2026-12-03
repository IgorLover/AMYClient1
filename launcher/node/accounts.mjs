import { existsSync, lstatSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { homedir } from 'node:os';
import { join } from 'node:path';
import lockfile from 'proper-lockfile';

export function configDirectory(platform = process.platform, env = process.env, home = homedir()) {
  if (platform === 'win32') return join(env.APPDATA || join(home, 'AppData', 'Roaming'), 'AmyClient');
  if (platform === 'darwin') return join(home, 'Library', 'Application Support', 'AmyClient');
  return join(env.XDG_CONFIG_HOME || join(home, '.config'), 'amyclient');
}

export function preparePrivateDirectory(directory) {
  mkdirSync(directory, { recursive: true, mode: 0o700 });
  const stat = lstatSync(directory);
  if (!stat.isDirectory() || (process.getuid && (stat.uid !== process.getuid() || (stat.mode & 0o077)))) {
    throw new Error('AmyClient needs a private configuration directory owned by your user.');
  }
}

function fileCache(directory, name) {
  const path = join(directory, `${name}.json`);

  function getCached() {
    if (!existsSync(path)) return {};
    return JSON.parse(readFileSync(path, 'utf8'));
  }

  function setCached(data) {
    const temporary = `${path}.${randomUUID()}.tmp`;
    try {
      writeFileSync(temporary, JSON.stringify(data), { flag: 'wx', mode: 0o600 });
      renameSync(temporary, path);
    } finally {
      rmSync(temporary, { force: true });
    }
  }

  return {
    getCached,
    setCached,
    setCachedPartial: data => setCached({ ...getCached(), ...data }),
    reset: () => setCached({}),
  };
}

async function withAccountDirectory(config, operation) {
  preparePrivateDirectory(config);
  const release = await lockfile.lock(config);
  try {
    return await operation(join(config, 'microsoft-session'));
  } finally {
    await release();
  }
}

export function clearAccount(config) {
  return withAccountDirectory(config, directory => rmSync(directory, { recursive: true, force: true }));
}

export function showDeviceCode({ user_code: code }, write = console.log) {
  if (typeof code !== 'string' || !/^[A-Z0-9-]{4,20}$/i.test(code)) {
    throw new Error('Microsoft returned an invalid device code.');
  }
  write(`Open https://www.microsoft.com/link and enter this code: ${code}`);
  write('Return here after Microsoft confirms sign-in.');
}

export function authenticate(config, Authflow, onCode = showDeviceCode) {
  return withAccountDirectory(config, async directory => {
    preparePrivateDirectory(directory);
    const flow = new Authflow('amyclient-local-account', ({ cacheName }) => fileCache(directory, cacheName), undefined, onCode);
    // The library can print raw HTTP errors during device-code polling.
    const { warn, debug } = console;
    let session;
    try {
      console.warn = () => {};
      console.debug = () => {};
      session = await flow.getMinecraftJavaToken({ fetchProfile: true });
    } catch {
      throw new Error('Microsoft sign-in failed. Check your connection and try again.');
    } finally {
      console.warn = warn;
      console.debug = debug;
    }

    const { token, profile } = session ?? {};
    if (typeof token !== 'string' || !token.trim() ||
        !/^[a-f0-9]{32}$/i.test(profile?.id ?? '') || !/^[a-z0-9_]{3,16}$/i.test(profile?.name ?? '')) {
      throw new Error('Could not verify your Minecraft Java profile. Check that your account has Java Edition and a player name, then try again.');
    }
    return { accessToken: token, gameProfile: { id: profile.id, name: profile.name } };
  });
}
