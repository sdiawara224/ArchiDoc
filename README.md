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

Les données de démonstration et les actions sont persistées dans le navigateur (`localStorage`). Les exports, journaux, calculs d’échéances, avenants et changements de statut sont fonctionnels côté client. L’OCR, le stockage S3, la signature, le SSO, les notifications externes et l’horodatage de confiance sont représentés par une simulation d’interface : ils nécessitent les services backend correspondants pour une mise en production.

## Démarrage

```bash
npm install
npm run dev -- --host 0.0.0.0
```

## Vérification

```bash
npx tsc --noEmit
npm run build
```

Stack : React 19, TypeScript, Vite, Tailwind CSS, Recharts et Lucide.
