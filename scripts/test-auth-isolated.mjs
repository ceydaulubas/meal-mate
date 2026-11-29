// Real Auth/SMTP integration checks in disposable containers. Never uses a
// linked Supabase project, existing stack, or Google credentials.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFile, readdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { localDockerEnvironment, run, withContainer } from './test-db-isolated.mjs';

const env = await localDockerEnvironment();
const docker = (args, options = {}) =>
  run('docker', ['--host', env.DOCKER_HOST, ...args], { ...options, env });
const suffix = randomUUID();
const requireWeb = createRequire(new URL('../apps/web/package.json', import.meta.url));
const { createClient } = await import(
  pathToFileURL(requireWeb.resolve('@supabase/supabase-js')).href
);

await withContainer(docker, `meal-mate-auth-db-${suffix}`, async (db) => {
  const sql = (input, user = 'postgres') =>
    docker(
      [
        'exec',
        '-i',
        db,
        'psql',
        '-X',
        '-A',
        '-t',
        '-v',
        'ON_ERROR_STOP=1',
        '-U',
        user,
        '-d',
        'postgres',
      ],
      { input },
    );
  const wait = async (probe) => {
    for (let attempt = 0; ; attempt++) {
      try {
        await probe();
        return;
      } catch (error) {
        if (attempt >= 59) throw error;
        await new Promise((resolve) => setTimeout(resolve, 500));
      }
    }
  };
  await wait(() =>
    docker(['exec', db, 'pg_isready', '-h', '127.0.0.1', '-t', '1', '-U', 'postgres']),
  );
  await sql("alter role supabase_auth_admin password 'isolated-auth-test-only';", 'supabase_admin');

  // All HTTP requests execute inside this new database's network namespace.
  // Redirects are inspected rather than followed to any application or provider.
  const transport = async (input, options = {}) => {
    const url = new URL(String(input));
    assert.equal(url.hostname, '127.0.0.1');
    assert.ok(['9999', '8025'].includes(url.port));
    url.pathname = url.pathname.replace(/^\/auth\/v1(?=\/|$)/, '');
    const args = [
      'exec',
      '-i',
      db,
      'curl',
      '--silent',
      '--show-error',
      '--max-time',
      '10',
      '--include',
      '--request',
      options.method ?? 'GET',
    ];
    for (const [name, value] of new Headers(options.headers))
      args.push('--header', `${name}: ${value}`);
    if (options.body) args.push('--data-binary', '@-');
    args.push(url.toString());
    const output = await docker(args, { input: options.body });
    const boundary = output.indexOf('\r\n\r\n');
    assert.ok(boundary >= 0, 'Missing HTTP response headers');
    const lines = output.slice(0, boundary).split('\r\n');
    const status = Number(lines.shift().split(' ')[1]);
    const headers = new Headers(
      lines.map((line) => {
        const colon = line.indexOf(':');
        return [line.slice(0, colon), line.slice(colon + 1).trim()];
      }),
    );
    return new Response([204, 304].includes(status) ? null : output.slice(boundary + 4), {
      status,
      headers,
    });
  };

  const service = async (name, image, settings, work) => {
    let id;
    let failure;
    try {
      const options = Object.entries(settings).flatMap(([key, value]) => [
        '--env',
        `${key}=${value}`,
      ]);
      id = (
        await docker([
          'create',
          '--name',
          `${name}-${suffix}`,
          '--network',
          `container:${db}`,
          ...options,
          image,
        ])
      ).trim();
      assert.match(id, /^[a-f0-9]{64}$/);
      await docker(['start', id]);
      await work();
    } catch (error) {
      failure = error;
    } finally {
      if (id && /^[a-f0-9]{64}$/.test(id)) {
        try {
          await docker(['rm', '--force', '--volumes', id]);
          console.log(`PASS: cleaned up owned service ${id}`);
        } catch (error) {
          if (failure) console.error(`Cleanup failed for ${id}: ${error.message}`);
          else
            failure = new Error(`Cleanup failed for owned service ${id}: ${error.message}`, {
              cause: error,
            });
        }
      }
    }
    if (failure) throw failure;
  };

  await service('meal-mate-auth-mail', 'public.ecr.aws/supabase/mailpit:v1.31.3', {}, async () => {
    await wait(async () =>
      assert.equal((await transport('http://127.0.0.1:8025/api/v1/messages')).status, 200),
    );
    await service(
      'meal-mate-auth-server',
      'public.ecr.aws/supabase/gotrue:v2.197.0',
      {
        GOTRUE_API_HOST: '0.0.0.0',
        GOTRUE_API_PORT: '9999',
        API_EXTERNAL_URL: 'http://127.0.0.1:9999',
        GOTRUE_DB_DRIVER: 'postgres',
        GOTRUE_DB_DATABASE_URL:
          'postgresql://supabase_auth_admin:isolated-auth-test-only@127.0.0.1:5432/postgres',
        GOTRUE_SITE_URL: 'http://localhost:5173',
        GOTRUE_URI_ALLOW_LIST:
          'http://localhost:5173/auth/callback,http://localhost:5173/auth/reset-password',
        GOTRUE_JWT_SECRET: 'isolated-test-signing-key-never-used-outside-this-container',
        GOTRUE_JWT_EXP: '3600',
        GOTRUE_EXTERNAL_EMAIL_ENABLED: 'true',
        GOTRUE_MAILER_AUTOCONFIRM: 'false',
        GOTRUE_SMS_AUTOCONFIRM: 'true',
        GOTRUE_SMTP_HOST: '127.0.0.1',
        GOTRUE_SMTP_PORT: '1025',
        GOTRUE_SMTP_ADMIN_EMAIL: 'test@meal-mate.local',
        GOTRUE_SMTP_MAX_FREQUENCY: '60s',
        GOTRUE_RATE_LIMIT_EMAIL_SENT: '100',
        GOTRUE_PASSWORD_MIN_LENGTH: '8',
        GOTRUE_PASSWORD_REQUIRED_CHARACTERS:
          'abcdefghijklmnopqrstuvwxyz:ABCDEFGHIJKLMNOPQRSTUVWXYZ:0123456789:!@#$%^&*()_+-=[]{};\'\\"|<>?,./`~',
      },
      async () => {
        await wait(async () =>
          assert.equal((await transport('http://127.0.0.1:9999/health')).status, 200),
        );
        for (const name of (await readdir(new URL('../supabase/migrations/', import.meta.url)))
          .filter((name) => name.endsWith('.sql'))
          .sort()) {
          await sql(
            await readFile(new URL(`../supabase/migrations/${name}`, import.meta.url), 'utf8'),
          );
        }
        const values = new Map();
        const client = createClient('http://127.0.0.1:9999', 'isolated-public-test-key', {
          global: { fetch: transport },
          auth: {
            flowType: 'pkce',
            autoRefreshToken: false,
            detectSessionInUrl: false,
            persistSession: true,
            storage: {
              getItem: (key) => values.get(key) ?? null,
              setItem: (key, value) => values.set(key, value),
              removeItem: (key) => values.delete(key),
            },
          },
        });
        const email = `auth-${suffix}@example.com`;
        const password = 'Original12.';
        const events = [];
        const {
          data: { subscription },
        } = client.auth.onAuthStateChange((event) => {
          events.push(event);
        });
        try {
          const weak = await client.auth.signUp({ email, password: 'weakpass' });
          assert.ok(weak.error, 'Server accepted a weak password');
          console.log('PASS: Auth server rejects weak passwords without frontend validation');
          const created = await client.auth.signUp({
            email,
            password,
            options: {
              data: { display_name: 'Integration User' },
              emailRedirectTo: 'http://localhost:5173/auth/callback',
            },
          });
          assert.equal(created.error, null);
          assert.equal(created.data.session, null);
          const userId = created.data.user.id;
          const counts = async () =>
            sql(
              `select (select count(*) from public.profiles where id = '${userId}') || ',' || (select count(*) from public.spaces where created_by = '${userId}' and type = 'PERSONAL') || ',' || (select count(*) from public.space_members where user_id = '${userId}' and role = 'OWNER');`,
            );
          assert.equal((await counts()).trim(), '1,1,1');
          const tooSoon = await client.auth.resend({ type: 'signup', email });
          assert.ok(tooSoon.error, 'Server did not enforce resend throttling');
          // Advance only the disposable fixture's send timestamp, not wall time.
          await sql(
            `update auth.users set confirmation_sent_at = now() - interval '61 seconds' where id = '${userId}';`,
          );
          const resent = await client.auth.resend({
            type: 'signup',
            email,
            options: { emailRedirectTo: 'http://localhost:5173/auth/callback' },
          });
          assert.equal(resent.error, null);
          console.log(
            'PASS: signup provisions exactly one profile/space/owner; resend and server throttling work',
          );

          const latestLink = async () => {
            let messages;
            await wait(async () => {
              messages = await (await transport('http://127.0.0.1:8025/api/v1/messages')).json();
              assert.ok(messages.messages.length > 0);
            });
            const message = await (
              await transport(`http://127.0.0.1:8025/api/v1/message/${messages.messages[0].ID}`)
            ).json();
            const link = /href="([^"]+)"/.exec(message.HTML)?.[1].replaceAll('&amp;', '&');
            assert.ok(link, 'No confirmation link in captured test email');
            return link;
          };
          const verify = async (link) => {
            const response = await transport(link);
            const destination = new URL(response.headers.get('location'));
            assert.equal(destination.origin, 'http://localhost:5173');
            const code = destination.searchParams.get('code');
            assert.ok(code, 'Verification did not return a PKCE code');
            return client.auth.exchangeCodeForSession(code);
          };
          const confirmed = await verify(await latestLink());
          assert.equal(confirmed.error, null);
          assert.equal(confirmed.data.user.id, userId);
          await client.auth.signOut();
          const duplicate = await client.auth.signUp({ email: email.toUpperCase(), password });
          if (duplicate.error)
            assert.ok(
              ['user_already_exists', 'email_exists'].includes(duplicate.error.code),
              'Duplicate signup returned an unexpected error',
            );
          assert.equal(duplicate.data.session, null);
          assert.equal((await counts()).trim(), '1,1,1');
          console.log(
            'PASS: email confirmation completes PKCE; repeated signup does not duplicate provisioning',
          );
          const recovery = await client.auth.resetPasswordForEmail(email, {
            redirectTo: 'http://localhost:5173/auth/reset-password',
          });
          assert.equal(recovery.error, null);
          const recovered = await verify(await latestLink());
          assert.equal(recovered.error, null);
          assert.ok(events.includes('PASSWORD_RECOVERY'));
          assert.ok((await client.auth.updateUser({ password: 'weakpass' })).error);
          assert.equal((await client.auth.updateUser({ password: 'Replacement12,' })).error, null);
          await client.auth.signOut();
          assert.ok((await client.auth.signInWithPassword({ email, password })).error);
          assert.equal(
            (await client.auth.signInWithPassword({ email, password: 'Replacement12,' })).error,
            null,
          );
          assert.equal((await counts()).trim(), '1,1,1');
          console.log(
            'PASS: recovery PKCE event, server password policy, password update, and new-password login',
          );
        } finally {
          subscription.unsubscribe();
        }
      },
    );
  });
});
