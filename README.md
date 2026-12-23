# VitrierApp — Vitrerie RAMANE

Application web mobile-first pour un vitrier professionnel (vitres, fenêtres, balcons, garde-corps).

## Lancer localement

```bash
python3 -m http.server 4173
```

Puis ouvrir [http://localhost:4173](http://localhost:4173).

## Fonctionnalités

- Accueil avec présentation et slogan
- Galerie responsive de designs
- Catalogue produits vitrerie avec recherche + filtres (prix en FCFA)
- Détail produit avec CTA (devis / panier)
- Assistant IA interactif avec formulaire + analyse basique d'image
- Demande de devis
- Contact rapide (WhatsApp, téléphone, localisation)
- Avis clients et section À propos

## Espace admin

Ouvrir `admin.html` (lien « Espace admin » en bas de page) pour ajouter, modifier ou supprimer les produits, réalisations, avis, textes, images et coordonnées.

- **Mode local** (par défaut) : les changements restent dans le navigateur utilisé.
- **Mode en ligne** (Vercel) : les changements sont publiés pour tous les visiteurs. Il faut :
  1. dans le projet Vercel, onglet *Storage*, créer un store **Blob** à accès **Public** et le connecter au projet ;
  2. dans *Settings → Environment Variables*, ajouter `ADMIN_PASSWORD` (10 caractères minimum) ;
  3. redéployer.

Les images du dossier `images/` sont des illustrations générées par IA : à remplacer par de vraies photos.

## Demandes des clients

Devis, rendez-vous et dépannages arrivent dans l'onglet **Demandes** de l'espace admin (chiffrés avant stockage).
Il n'y a pas de notification automatique : le client peut aussi prévenir par WhatsApp.
Changer `ADMIN_PASSWORD` rend les anciennes demandes illisibles.
