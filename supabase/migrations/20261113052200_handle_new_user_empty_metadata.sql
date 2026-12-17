-- QA-Fund zu 20261113051836: NULLIF außen um das COALESCE fängt den leeren
-- avatar_url nicht ab.
--
-- Bisher: NULLIF(COALESCE(avatar_url, picture), '').
-- Ist avatar_url der leere String, liefert COALESCE '' (nicht NULL), NULLIF
-- macht daraus NULL — und der 'picture'-Wert, der im COALESCE schon verworfen
-- wurde, ist weg. Google-Avatare landeten damit wieder auf NULL, sobald ein
-- Provider avatar_url als '' mitschickt.
--
-- Richtig: jedes Feld einzeln normalisieren, dann das erste nicht-leere nehmen.
-- Dieselbe Behandlung für display_name: ein leerer String soll auf den nächsten
-- Kandidaten fallen, statt als '' in der Spalte zu stehen (die Spalte erlaubt
-- '' und die Grenze von 100 Zeichen interessiert das nicht — es ist Kosmetik,
-- aber es ist dieselbe Verwechslung von NULL und '').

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
    NULLIF(NEW.raw_user_meta_data->>'username', ''),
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
    NULLIF(NEW.raw_user_meta_data->>'display_name', ''),
    NULLIF(NEW.raw_user_meta_data->>'full_name', ''),
    NULLIF(NEW.raw_user_meta_data->>'name', ''),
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
