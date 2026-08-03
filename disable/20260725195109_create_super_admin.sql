/*
# Create super admin account

Creates the predefined super administrator auth user + profile so the platform
is immediately usable without needing to visit /setup first.

- Email: courtierlazarus@gmail.com
- Username metadata: admin
- Password: Cadets 2016-*  (hashed via crypt)

Uses auth.users crypt-based password storage. Email confirmation is set so the
user can sign in immediately.
*/

-- Insert the auth user with a properly hashed password.
-- Supabase uses pgcrypto crypt() with bf (blowfish) for password hashing.
DO $$
DECLARE
  v_uid uuid;
BEGIN
  -- Check if the user already exists
  SELECT id INTO v_uid FROM auth.users WHERE email = 'courtierlazarus@gmail.com';

  IF v_uid IS NULL THEN
    v_uid := gen_random_uuid();
    INSERT INTO auth.users (
      instance_id,
      id,
      aud,
      role,
      email,
      encrypted_password,
      email_confirmed_at,
      created_at,
      updated_at,
      confirmation_token,
      email_change,
      email_change_token_new,
      recovery_token,
      raw_app_meta_data,
      raw_user_meta_data,
      is_sso_user
    ) VALUES (
      '00000000-0000-0000-0000-000000000000',
      v_uid,
      'authenticated',
      'authenticated',
      'courtierlazarus@gmail.com',
      crypt('Cadets 2016-*', gen_salt('bf')),
      now(),
      now(),
      now(),
      '',
      '',
      '',
      '',
      '{"provider":"email","providers":["email"]}',
      '{"full_name":"Super Administrateur Espro","role":"super_admin","username":"admin"}',
      false
    );

    -- Insert the profile as super_admin
    INSERT INTO public.profiles (id, role, full_name, is_active)
    VALUES (v_uid, 'super_admin', 'Super Administrateur Espro', true)
    ON CONFLICT (id) DO UPDATE SET role = 'super_admin', full_name = 'Super Administrateur Espro';
  ELSE
    -- User exists, ensure profile is super_admin
    INSERT INTO public.profiles (id, role, full_name, is_active)
    VALUES (v_uid, 'super_admin', 'Super Administrateur Espro', true)
    ON CONFLICT (id) DO UPDATE SET role = 'super_admin', full_name = 'Super Administrateur Espro';
  END IF;
END $$;
