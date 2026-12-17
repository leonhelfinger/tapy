-- Signup-Pfad: legt bei einem neuen auth.users-Eintrag das Profil an.
-- Ohne diesen Trigger legt ein frisches Projekt beim Signup kein Profil an;
-- die App hat dann nur den SELECT-Fallback im Client.
-- Der Trigger liegt auf auth.users und kommt bei einem public/private-Dump nicht mit.
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION handle_new_user();
