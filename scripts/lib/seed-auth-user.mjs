/**
 * Idempotenter Auth-User (GoTrue-kompatibel) für Seed-Skripte via direktes SQL.
 */

export async function ensureAuthUser(client, email, password, bump) {
  const existing = await client.query(
    `select id from auth.users where lower(email) = lower($1) limit 1`,
    [email],
  );

  let userId;
  if (existing.rows[0]) {
    userId = existing.rows[0].id;
    await client.query(
      `update auth.users
         set encrypted_password = crypt($2, gen_salt('bf')),
             email_confirmed_at = coalesce(email_confirmed_at, now()),
             banned_until = null,
             deleted_at = null,
             updated_at = now()
       where id = $1`,
      [userId, password],
    );
  } else {
    const ins = await client.query(
      `insert into auth.users (
         instance_id, id, aud, role, email, encrypted_password,
         email_confirmed_at, created_at, updated_at,
         confirmation_token, recovery_token, email_change,
         email_change_token_new, email_change_token_current, email_change_confirm_status,
         phone_change, phone_change_token, reauthentication_token,
         is_sso_user, is_anonymous, raw_app_meta_data, raw_user_meta_data
       ) values (
         '00000000-0000-0000-0000-000000000000', gen_random_uuid(), 'authenticated', 'authenticated',
         $1, crypt($2, gen_salt('bf')),
         now(), now(), now(),
         '', '', '',
         '', '', 0,
         '', '', '',
         false, false,
         '{"provider":"email","providers":["email"]}', '{}'
       ) returning id`,
      [email, password],
    );
    userId = ins.rows[0].id;
    bump?.("auth.users");
  }

  await client.query(
    `insert into auth.identities (
       id, user_id, provider_id, provider, identity_data, last_sign_in_at, created_at, updated_at
     )
     select gen_random_uuid(), $1, $2, 'email', $3::jsonb, now(), now(), now()
     where not exists (
       select 1 from auth.identities where user_id = $1 and provider = 'email'
     )`,
    [userId, email, JSON.stringify({ sub: userId, email })],
  );

  return userId;
}
