import assert from 'node:assert/strict';
import { once } from 'node:events';
import { DatabaseSync } from 'node:sqlite';
import test from 'node:test';
import { createSocialApp } from './server.mjs';

test('separate signed-in clients can add friends and receive private world invitations', async t => {
  const db = new DatabaseSync(':memory:');
  const server = createSocialApp({ db }).listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(async () => {
    await new Promise(resolve => server.close(resolve));
    db.close();
  });

  const base = `http://127.0.0.1:${server.address().port}/api/social`;
  const request = (path = '', body, cookie, csrf = true) => fetch(base + path, {
    method: body ? 'POST' : 'GET',
    headers: {
      ...(cookie && { Cookie: cookie }),
      ...(body && { 'Content-Type': 'application/json' }),
      ...(body && csrf && { 'X-AmyClient': 'social' }),
    },
    body: body && JSON.stringify(body),
  });

  async function profile(name) {
    const response = await request('/profile', { name });
    assert.equal(response.status, 201);
    const cookie = response.headers.get('set-cookie');
    assert.match(cookie, /HttpOnly/);
    assert.match(cookie, /Secure/);
    assert.match(cookie, /SameSite=Strict/);
    const { code } = await response.json();
    return { code, cookie: cookie.split(';')[0] };
  }

  const alice = await profile('Alice');
  const bob = await profile('Bob');
  const carol = await profile('Carol');
  const invite = { action: 'invite', target: bob.code, label: 'Survival', address: 'play.my-minecraft.org:25565' };
  const attempt = (body, player) => request('/action', body, player.cookie).then(r => r.status);
  const state = player => request('', undefined, player.cookie).then(r => r.json());
  assert.equal((await request('/action', invite, alice.cookie, false)).status, 403);
  assert.equal((await request('/action', invite)).status, 401);
  assert.equal(await attempt(invite, alice), 403);
  assert.equal(await attempt({ action: 'request', target: bob.code }, alice), 204);
  assert.equal(await attempt({ action: 'request', target: bob.code }, alice), 409);
  assert.equal(await attempt({ action: 'accept', target: bob.code }, alice), 409);
  assert.equal((await state(bob)).friends[0].status, 'incoming');
  assert.equal(await attempt({ action: 'accept', target: alice.code }, bob), 204);
  assert.equal((await state(alice)).friends[0].status, 'friend');

  for (const address of ['192.168.1.2:25565', 'localhost:25565', 'https://evil.com', 'play.my-minecraft.org:99999']) {
    assert.equal(await attempt({ ...invite, address }, alice), 400);
  }
  assert.equal(await attempt(invite, alice), 204);
  assert.equal((await state(bob)).invitations[0].address, invite.address);
  assert.deepEqual((await state(alice)).invitations, []);
  assert.deepEqual((await state(carol)).invitations, []);

  db.prepare('UPDATE invitations SET expires = ? WHERE recipient = ?').run(Date.now() - 1, bob.code);
  assert.deepEqual((await state(bob)).invitations, []);
  assert.equal(await attempt(invite, alice), 204);
  assert.equal(await attempt({ action: 'remove', target: alice.code }, bob), 204);
  assert.deepEqual((await state(bob)).invitations, []);
  assert.deepEqual((await state(alice)).friends, []);
  assert.equal(await attempt({ action: 'block', target: alice.code }, bob), 204);
  assert.equal(await attempt({ action: 'request', target: bob.code }, alice), 403);
  assert.deepEqual((await state(bob)).blocked, [{ code: alice.code, name: 'Alice' }]);
  assert.equal(await attempt({ action: 'unblock', target: alice.code }, bob), 204);
  assert.equal(await attempt({ action: 'request', target: bob.code }, alice), 204);
});
