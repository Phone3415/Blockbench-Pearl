import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const pkg = JSON.parse(fs.readFileSync('package.json', 'utf8'));
const buildConfig = structuredClone(pkg.build || {});
delete buildConfig.afterSign;
if (buildConfig.win) {
	delete buildConfig.win.signtoolOptions;
}
if (buildConfig.mac) {
	buildConfig.mac.hardenedRuntime = false;
	buildConfig.mac.identity = null;
}

const tmpConfigPath = path.join('dist-electron', 'electron-builder.local.json');
fs.mkdirSync('dist-electron', { recursive: true });
fs.writeFileSync(tmpConfigPath, JSON.stringify(buildConfig, null, 2), 'utf8');

const arg = process.argv[2] || 'portable';
let builderArgs;
if (arg === 'mac') {
	builderArgs = ['electron-builder', '--mac', 'dmg', 'zip', '--publish=never', '--config', tmpConfigPath];
} else if (arg === 'linux') {
	builderArgs = ['electron-builder', '--linux', '--publish=never', '--config', tmpConfigPath];
} else {
	builderArgs = ['electron-builder', '--windows', arg, '--publish=never', '--config', tmpConfigPath];
}

const res = spawnSync('npx', builderArgs, {
	stdio: 'inherit',
	shell: true,
	env: { ...process.env, CSC_IDENTITY_AUTO_DISCOVERY: 'false' },
});
process.exit(res.status ?? 1);
