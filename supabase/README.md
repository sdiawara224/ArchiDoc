# Backend Supabase d’ArchiDoc

Projet provisionné : **ArchiDoc** (`phnjewkjmwdwykjvtwep`), région `eu-central-1`, créé le 3 décembre 2026. Les migrations `0001_archidoc_init.sql` et `0002_security_hardening.sql` sont appliquées et le bucket privé `archives` est actif.

Le frontend fonctionne sans configuration en **mode démonstration locale**. Pour activer l’authentification, PostgreSQL, le stockage privé et l’audit partagé sur un autre environnement :

1. Créer un projet Supabase (ou utiliser un projet validé par l’administrateur).
2. Exécuter `supabase/migrations/0001_archidoc_init.sql` dans le SQL Editor, ou via `supabase db push`.
3. Dans **Authentication → URL Configuration**, définir :
   - Site URL : `https://archidoc-kappa.vercel.app`
   - Redirect URLs : `https://archidoc-kappa.vercel.app/**` et `http://localhost:5173/**`
4. Relever l’URL du projet et la clé publique `anon` dans **Project Settings → API**.
5. Renseigner `VITE_SUPABASE_URL` et `VITE_SUPABASE_ANON_KEY` dans `.env.local`, puis dans les variables d’environnement Vercel.
6. Créer le compte administrateur initial depuis l’écran de connexion (ou via Supabase Auth). Le premier compte reçoit le rôle `admin` sans service attribué ; les suivants sont `collaborateur` sans service et doivent être habilités. Les inscriptions publiques sont désactivées (`disable_signup`) sur l’environnement de production. Pour une nouvelle installation, `VITE_ALLOW_SIGNUP=true` réaffiche temporairement le formulaire de création de compte ; le refermer après l’initialisation.

## Sécurité

- RLS activée sur toutes les tables métier. Les droits combinent rôle, service et confidentialité.
- Un utilisateur ne peut pas modifier son propre rôle, service, statut, e-mail ou indicateur 2FA ; les insertions de documents et contrats hors périmètre sont refusées.
- Les nouveaux comptes n’héritent d’aucun service par défaut.
- Le bucket `archives` est privé. Les téléchargements utilisent des URL signées de 120 secondes et respectent les mêmes habilitations.
- `audit_log` n’accorde aucun droit `UPDATE` ou `DELETE` : journal append-only. Un trigger remplace l’identité, le rôle, l’adresse IP et l’horodatage par les valeurs serveur.
- Une mise à la corbeille ou une destruction SQL est bloquée par `legal_hold`.
- Ne jamais exposer la clé `service_role` dans le frontend ou dans Vercel avec un préfixe `VITE_`.

## Vérifications réalisées

- Authentification : configuration Auth contrôlée, compte administrateur créé, mot de passe vérifié, inscriptions publiques fermées.
- PostgreSQL/RLS : 24 contrôles transactionnels (rôles, services, confidentialité, corbeille, gel juridique) passés ; données de test annulées par `rollback`.
- Stockage : bucket privé, accès par préfixe utilisateur et habilitation du document, URL signées.
- Audit : insertion autorisée, identité non usurpable, lecture réservée aux profils autorisés, modification et suppression refusées.

## Limites restantes

OCR réel, conversion PDF/A, signature électronique, SSO d’entreprise, notifications e-mail/SMS/WhatsApp et horodatage qualifié nécessitent encore des services ou fonctions serveur dédiés. L’interface les signale comme des intégrations à connecter.
