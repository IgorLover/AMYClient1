import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { Version, launch } from '@xmcl/core';

export function minecraftDirectory(platform = process.platform, env = process.env, home = homedir()) {
  if (platform === 'win32') return join(env.APPDATA || join(home, 'AppData', 'Roaming'), '.minecraft');
  if (platform === 'darwin') return join(home, 'Library', 'Application Support', 'minecraft');
  return join(home, '.minecraft');
}

export async function readRelease(resourcePath, id) {
  if (!/^(?:1\.\d+(?:\.\d+)?|\d{2,}\.\d+(?:\.\d+)?)$/.test(id)) {
    throw new Error('Choose an installed vanilla Minecraft release, such as 1.21.1.');
  }
  try {
    const version = await Version.parse(resourcePath, id);
    if (version.type === 'release' && version.id === id) return version;
  } catch {
    // Avoid printing filesystem or parser details from installation metadata.
  }
  throw new Error(`Install and run Minecraft ${id} once in the official launcher, then retry.`);
}

export function launchOptions({ config, version, resourcePath, javaPath }, { accessToken, gameProfile }) {
  return {
    gamePath: join(config, 'game', version.id),
    nativeRoot: join(config, 'game', version.id, 'natives'),
    resourcePath,
    javaPath,
    version,
    accessToken,
    gameProfile,
    userType: 'msa',
    launcherBrand: 'AmyClient',
  };
}

// Java 9+ argument files keep the access token out of the OS process command line.
export function javaArgumentFile(args) {
  return args.map(argument => '"' + argument
    .replaceAll('\\', '\\\\').replaceAll('"', '\\"')
    .replaceAll('\n', '\\n').replaceAll('\r', '\\r').replaceAll('\t', '\\t') + '"').join('\n');
}

export async function launchGame(settings, session) {
  const options = launchOptions(settings, session);
  mkdirSync(options.gamePath, { recursive: true });
  const directory = mkdtempSync(join(settings.config, 'java-'));
  const argsFile = join(directory, 'arguments.txt');
  try {
    const child = await launch({
      ...options,
      spawn(command, args, spawnOptions) {
        writeFileSync(argsFile, javaArgumentFile(args), { flag: 'wx', mode: 0o600 });
        return spawn(command, [`@${argsFile}`], { ...spawnOptions, stdio: 'ignore' });
      },
    });
    const [code] = await once(child, 'exit');
    if (code !== 0) throw new Error('Minecraft exited with an error.');
  } catch {
    throw new Error('Could not run Minecraft. Check the installed version and its required Java runtime.');
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
}
