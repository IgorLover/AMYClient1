import { resolve } from 'node:path';
import { authenticate, clearAccount, configDirectory } from './accounts.mjs';
import { launchGame, minecraftDirectory, readRelease } from './game.mjs';

const [command, versionId = '1.21.1', ...extra] = process.argv.slice(2);
const config = configDirectory();

if (!['login', 'logout', 'play'].includes(command) || extra.length ||
    (command !== 'play' && process.argv.length > 3)) {
  console.log('Usage: npm run client -- <login | logout | play [version]>');
  process.exitCode = command && command !== '--help' ? 1 : 0;
} else {
  try {
    if (command === 'logout') {
      await clearAccount(config);
      console.log('Local Microsoft session removed.');
    } else {
      const resourcePath = resolve(process.env.AMYCLIENT_MINECRAFT_DIR || minecraftDirectory());
      const version = command === 'play' ? await readRelease(resourcePath, versionId) : undefined;
      // prismarine-auth debug output includes credentials.
      delete process.env.DEBUG;
      const { Authflow } = await import('prismarine-auth');
      const session = await authenticate(config, Authflow);
      if (version) {
        console.log(`Starting Minecraft ${version.id} as ${session.gameProfile.name}…`);
        await launchGame({ config, resourcePath, version, javaPath: process.env.AMYCLIENT_JAVA || 'java' }, session);
      } else {
        console.log(`Signed in as ${session.gameProfile.name}.`);
      }
    }
  } catch (error) {
    console.error(error.code === 'ELOCKED'
      ? 'Another AmyClient sign-in is active. Wait for it to finish and retry.'
      : error.message);
    process.exitCode = 1;
  }
}
