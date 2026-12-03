# Backend Supabase d’ArchiDoc

Projet provisionné : **ArchiDoc** (`phnjewkjmwdwykjvtwep`), région `eu-central-1`, créé le 3 décembre 2026. La migration `0001_archidoc_init.sql` est appliquée et le bucket privé `archives` est actif.

Le frontend fonctionne sans configuration en **mode démonstration locale**. Pour activer l’authentification, PostgreSQL, le stockage privé et l’audit partagé sur un autre environnement :

1. Créer un projet Supabase (ou utiliser un projet validé par l’administrateur).
2. Exécuter `supabase/migrations/0001_archidoc_init.sql` dans le SQL Editor, ou via `supabase db push`.
3. Dans **Authentication → URL Configuration**, définir :
   - Site URL : `https://archidoc-kappa.vercel.app`
   - Redirect URLs : `https://archidoc-kappa.vercel.app/**` et `http://localhost:5173/**`
4. Relever l’URL du projet et la clé publique `anon` dans **Project Settings → API**.
5. Renseigner `VITE_SUPABASE_URL` et `VITE_SUPABASE_ANON_KEY` dans `.env.local`, puis dans les variables d’environnement Vercel.
6. Créer un compte depuis l’écran de connexion. Le premier compte créé reçoit le rôle `admin` ; les suivants sont `collaborateur` et doivent être habilités. Pour l’environnement de démonstration actuel, la confirmation d’e-mail est désactivée (`mailer_autoconfirm`) afin de permettre un accès immédiat : créez le compte administrateur sans attendre, puis désactivez les inscriptions publiques (`disable_signup`) ou configurez un SMTP et une confirmation d’e-mail avant ouverture large.

## Sécurité

- RLS activée sur toutes les tables métier. Les droits combinent rôle, service et confidentialité.
- Le bucket `archives` est privé. Les téléchargements utilisent des URL signées de 120 secondes.
- `audit_log` n’accorde aucun droit `UPDATE` ou `DELETE` : journal append-only.
- Une destruction SQL est bloquée par `legal_hold`.
- Ne jamais exposer la clé `service_role` dans le frontend ou dans Vercel avec un préfixe `VITE_`.

## Limites restantes

OCR réel, conversion PDF/A, signature électronique, SSO d’entreprise, notifications e-mail/SMS/WhatsApp et horodatage qualifié nécessitent encore des services ou fonctions serveur dédiés. L’interface les signale comme des intégrations à connecter.