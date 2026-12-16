# 🎉 Bloume Party

Panel de soirée entre potes : la télé (ou le PC) affiche le salon, les téléphones servent de manettes.

## Démarrer

Il faut [Node.js](https://nodejs.org) 22 ou plus.

```powershell
npm install
```

```powershell
npm run dev
```

Ouvre `http://localhost:3000` **sur le PC relié à la télé**, clique sur « Créer un salon », puis fais scanner le QR code aux invités.

Pour une vraie soirée, la version compilée est plus rapide :

```powershell
npm run build
```

```powershell
npm start
```

Si le port 3000 est déjà pris, choisis-en un autre :

```powershell
$env:PORT="3005"; npm run dev
```

## Téléphones et réseau local

- Le PC et les téléphones doivent être sur **le même Wi-Fi**. Le Wi-Fi « invités » d'une box et les réseaux publics isolent souvent les appareils entre eux.
- Au premier lancement, Windows demande d'autoriser Node.js : coche **Réseaux privés**.
- Si les téléphones ne chargent pas la page, vérifie que le Wi-Fi est classé « Réseau privé » (Paramètres › Réseau et Internet › Wi-Fi › propriétés du réseau), ou ouvre le port dans un PowerShell **administrateur** :

```powershell
New-NetFirewallRule -DisplayName "Bloume Party" -Direction Inbound -Protocol TCP -LocalPort 3000 -Action Allow -Profile Private
```

- Le QR code utilise l'adresse IP locale du PC. Si elle n'est pas la bonne (VPN, machine virtuelle, plusieurs cartes réseau), force-la avant de démarrer :

```powershell
$env:PUBLIC_URL="192.168.1.20"; npm run dev
```

`PUBLIC_URL` accepte une IP (`192.168.1.20`), une IP avec port ou une URL complète.

## Qui peut quoi

- **L'écran qui crée le salon** a les commandes (barre en bas de la télé) et c'est le seul qui lit la musique. Crée donc le salon depuis le PC de la télé.
- **Hôte sur téléphone** : depuis la télé, « 👥 Joueurs » puis « Nommer hôte ».
- Si l'hôte quitte le salon, ou reste absent plus de 2 minutes, le plus ancien joueur connecté prend sa place.
- Un onglet ouvert sur le même navigateur que la télé a aussi les droits d'hôte (pratique pour tester, mais évite de prêter ce PC comme manette).

## Règles

- **Musique** : colle un lien YouTube, vote 👍 ou 👎. La file se trie par score, puis par ancienneté. 3 titres en attente par joueur, pas de doublon. Clique sur « Activer le son » sur la télé (le navigateur bloque la lecture automatique).
- **9 jeux**, 3 joueurs minimum : Qui est le plus susceptible, Tu préfères, La meilleure réplique, Je n’ai jamais, Quiz, Vrai ou faux, Au plus proche.
- **La Bombe** et **Tape frénétique** : deux jeux d’action. La dernière manche de chaque jeu compte triple, certaines comptent double, et un des derniers reçoit un gage.
- **Dessine et devine** et **L’Imposteur** : dessin au doigt affiché sur la télé, et mot secret différent à démasquer.
- Emojis : [Fluent Emoji 3D](https://github.com/microsoft/fluentui-emoji) de Microsoft (licence MIT, `public/emoji`) sur les appareils non Apple ; iPhone, iPad et Mac gardent leurs emojis.
- **Film en emojis**, **Anagramme**, **L’intrus** et **Réflexe** : quinze jeux.
- **Action ou Vérité**, **Mot interdit** et **Qui a écrit ça ?**.
- **Même longueur d’onde** (curseur) et **Duel en équipes**, activable sur tous les jeux.
- **Le Menteur** (inventer de fausses réponses) et **Petit Bac**.
- **Blind test** : la télé joue un extrait YouTube masqué, les téléphones choisissent parmi 4 titres (liste dans `src/data/blindtest.json`).
- **Réactions** : chaque joueur peut envoyer des emojis et des bruitages (soundboard de 24 sons) sur la télé.
- **Mode 18+** : case à cocher avant de lancer ; ajoute des questions entre adultes aux quatre premiers jeux.
- Jeux à majorité : il faut au moins 2 voix, et les ex æquo comptent tous.
- Les questions sont dans les fichiers JSON de `src/data`.

## Bon à savoir

- Les salons vivent en mémoire : **redémarrer le serveur les efface**. Un salon inactif depuis 2 h est supprimé.
- Une connexion internet est nécessaire pour YouTube ; le reste fonctionne en local.
- En local, ne redirige pas le port vers internet ; pour une version en ligne, voir Coolify ci-dessous.

## Développement

```powershell
npm test
```

```powershell
npm run typecheck
```

| Dossier | Contenu |
| --- | --- |
| `src/server` | Serveur Node + Socket.IO, qui fait autorité |
| `src/server/rooms` | Logique des salons, de la file et du jeu ; `store.ts` est le point d'entrée pour une future base de données |
| `src/shared` | Constantes, schémas Zod des messages, types des vues |
| `src/components` | Écrans télé et manette |
| `tests` | Tests Vitest (logique et échanges temps réel) |

## Déployer sur Coolify

1. **New Resource › Public Repository**, colle l'adresse de ce dépôt, branche `main`.
2. **Build Pack : Dockerfile**, port exposé : **3000**.
3. Ajoute un domaine en `https://` puis **Deploy**.

Le QR code prend automatiquement ce domaine. Variables facultatives : `PUBLIC_URL` pour le forcer, `TRUST_PROXY=0` si aucun proxy n'est devant le conteneur.

En ligne, il n'y a pas de mot de passe : toute personne qui connaît l'adresse peut créer un salon (limites : 100 salons, fréquence par adresse IP). Garde une seule instance, les salons sont en mémoire.

## App iPhone

L'app affiche ton serveur en plein écran et garde l'écran allumé. L'IPA est construite par GitHub Actions et disponible dans la release **App iPhone** (`ios-latest`).

**Sur la télé** : ouvre `https://ton-adresse/tv` dans le navigateur de la télé (ou d'un PC, d'une console ou d'une clé branchée dessus). Elle affiche un code à 6 chiffres ; saisis-le sur ton téléphone dans « Connecter une télé ». La télé se connecte elle-même au serveur : le jeu continue même téléphone éteint. Sur la télé, clique une fois sur « Activer le son » pour la musique.

Elle n'est **pas signée** : installe-la avec [Sideloadly](https://sideloadly.io) ou [AltStore](https://altstore.io) et ton identifiant Apple. Avec un compte gratuit, il faut la réinstaller tous les 7 jours. Au premier lancement, saisis l'adresse de ton serveur.

Sans rien installer : ouvre le site dans Safari puis « Sur l'écran d'accueil ».
