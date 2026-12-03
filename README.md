# ArchiDoc

Plateforme web de démonstration pour l’**archivage électronique** et la **gestion des contrats**, conçue à partir du cahier des charges du 2 décembre 2026.

## Modules livrés

- Tableau de bord : indicateurs, activité documentaire, portefeuille contractuel, échéances, validations et conformité.
- Documents : recherche plein texte/OCR simulée, filtres, vues liste/grille, sélection, exports CSV, versement, métadonnées, versions, cycle de vie, empreinte SHA-256 et visionneuse.
- Contrats : registre, catégories, statuts, montants, calcul des dates de fin et de préavis, alertes, obligations, avenants et dossier contractuel.
- Calendrier des échéances avec export iCalendar (`.ics`) et paramétrage des alertes.
- Centre d’alertes : priorités, traitement, canaux et escalade.
- Workflows de validation : circuit en 7 étapes, commentaires, délégation, relances et seuils par montant.
- Plan de classement, rapports CSV/PDF, journal d’audit, utilisateurs et matrice des rôles.
- Paramètres : sécurité/2FA/SSO, OCR, conservation, notifications, intégrations, API, sauvegarde et PRA.
- Mode clair/sombre, interface responsive, recherche globale `Ctrl/Cmd + K`, notifications et fil d’Ariane contextuel.

Deux modes de fonctionnement sont disponibles :

- **Démonstration locale** (par défaut) : données et actions persistées dans le navigateur (`localStorage`), exports CSV/ZIP/ICS fonctionnels.
- **Backend Supabase** : authentification, PostgreSQL avec RLS, stockage privé des fichiers et journal d’audit partagé. Le frontend reste identique ; les variables `VITE_SUPABASE_URL` et `VITE_SUPABASE_ANON_KEY` activent ce mode. Voir `supabase/README.md` pour l’installation.

En mode Supabase, le versement calcule une empreinte SHA-256 réelle, téléverse le fichier dans le bucket privé `archives`, puis enregistre ses métadonnées et sa première version. Les téléchargements utilisent des URL signées temporaires. Le premier compte créé devient administrateur. Les inscriptions publiques sont fermées en production ; les accès sont créés par un administrateur.

L’OCR réel, la conversion PDF/A, la signature électronique, le SSO d’entreprise, les notifications externes et l’horodatage qualifié restent des intégrations à connecter ; ils ne doivent pas être présentés comme des services de production opérationnels.

## Démarrage

```bash
npm install
npm run dev -- --host 0.0.0.0
```

Sans fichier d’environnement, l’application démarre en démonstration locale. Pour le backend, copier `.env.example` vers `.env.local` et renseigner l’URL et la clé publique `anon` du projet Supabase.

## Vérification

```bash
npx tsc --noEmit
npm run build
```

Stack : React 19, TypeScript, Vite, Tailwind CSS, Recharts et Lucide.
