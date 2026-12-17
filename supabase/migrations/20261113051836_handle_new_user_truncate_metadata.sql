-- handle_new_user muss in die Grenzen passen, die die Constraints setzen.
--
-- display_name und avatar_url kommen aus raw_user_meta_data und sind damit
-- client-kontrolliert. Ohne Kürzung reißt ein Name über 100 Zeichen den
-- profiles-INSERT im Trigger; der auth.users-INSERT rollt mit zurück und die
-- Anmeldung scheitert ohne brauchbare Fehlermeldung — bei Google-Nutzern
-- dauerhaft, weil der Account nie entsteht.
--
-- Ein leerer avatar_url-String darf außerdem den 'picture'-Fallback nicht
-- verdecken, deshalb NULLIF.

CREATE OR REPLACE FUNCTION public.handle_new_user()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  raw_username TEXT;
  cleaned_username TEXT;
  final_username TEXT;
  user_display_name TEXT;
  avatar TEXT;
  suffix INT := 0;
BEGIN
  raw_username := COALESCE(
    NEW.raw_user_meta_data->>'username',
    split_part(COALESCE(NEW.email, 'user'), '@', 1)
  );

  cleaned_username := regexp_replace(lower(raw_username), '[^a-z0-9_]', '_', 'g');
  IF length(cleaned_username) < 3 THEN
    cleaned_username := rpad(cleaned_username, 3, '0');
  ELSIF length(cleaned_username) > 20 THEN
    cleaned_username := substr(cleaned_username, 1, 20);
  END IF;

  final_username := cleaned_username;
  WHILE EXISTS (SELECT 1 FROM public.profiles WHERE username = final_username AND id != NEW.id) LOOP
    suffix := suffix + 1;
    final_username := substr(cleaned_username, 1, 16) || '_' || suffix;
  END LOOP;

  user_display_name := COALESCE(
    NEW.raw_user_meta_data->>'display_name',
    NEW.raw_user_meta_data->>'full_name',
    NEW.raw_user_meta_data->>'name',
    split_part(COALESCE(NEW.email, 'User'), '@', 1)
  );

  avatar := COALESCE(
    NULLIF(NEW.raw_user_meta_data->>'avatar_url', ''),
    NULLIF(NEW.raw_user_meta_data->>'picture', '')
  );

  INSERT INTO public.profiles (id, username, display_name, avatar_url, created_at)
  VALUES (
    NEW.id,
    final_username,
    left(user_display_name, 100),
    left(avatar, 1000),
    NOW()
  )
  ON CONFLICT (id) DO UPDATE SET
    display_name = EXCLUDED.display_name,
    avatar_url = COALESCE(EXCLUDED.avatar_url, public.profiles.avatar_url);

  RETURN NEW;
END;
$function$;
