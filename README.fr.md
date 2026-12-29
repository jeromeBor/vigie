# Vigie

Une carte de flotte en temps réel qui continue de fonctionner hors ligne. Les navires se déplacent sur une carte OpenLayers au fil des messages MQTT, les ordres leur reviennent par le même broker, et les zones dessinées sans connexion partent dès qu'elle est rétablie.

*[English version](README.md)*

![Carte en direct : un navire dérouté et deux zones surveillées](docs/live.png)

![Les alertes, en palette de nuit](docs/alerts-night.png)

C'est une démo personnelle. Les navires sont fictifs et simulés, et le code a été écrit pour ce dépôt.

## Démo en ligne

Le lien se trouve dans l'encadré « About » de ce dépôt. La démo est une version statique hébergée sur GitHub Pages : les navires, le broker MQTT et l'API y sont simulés dans l'onglet du navigateur. Tout le reste (flux, stores, carte, file hors ligne) est le même code que la version complète ci-dessous, qui parle à un vrai broker en WebSocket.

## Lancer le projet

Il faut Node 22 (22.22.3 ou plus récent), et rien d'autre : le broker et le simulateur sont inclus.

```bash
npm install
npm run build
npm start        # http://localhost:3000
```

`npm run dev` lance la même chose avec rechargement à chaud, sans le service worker.

**Pour voir le mode hors ligne**, ouvrez la version de production, attendez quelques secondes, puis passez le réseau sur « Offline » dans les outils de développement. Dessinez une zone, rechargez la page, puis rétablissez le réseau.

## Ce qu'il contient

| | |
|---|---|
| Nuxt 4, Vue 3, TypeScript | Application rendue côté client, avec une petite API REST servie par Nitro |
| Vuetify 4 | Interface, thèmes jour et nuit |
| Pinia | État temps réel : positions, sélection, alertes |
| TanStack Query | État serveur : registre des navires, zones, file des modifications à envoyer |
| MQTT.js, Aedes | Positions en direct, ordres et accusés de réception |
| OpenLayers | Carte, dessin, sélection, routes prévues |
| Workbox, IndexedDB | Application et données disponibles hors ligne |
| Vitest, Cypress | Tests unitaires et de composants, tests de bout en bout |

## Les choix techniques

**Les messages MQTT sont regroupés.** Le flux garde le dernier message de chaque navire et les livre une fois par image : le nombre de rendus ne dépend pas du nombre de messages. Voir [`fleetStream.ts`](app/services/fleetStream.ts).

**Rien de ce qui vient du réseau n'est pris pour argent comptant.** Chaque message passe par un schéma Zod. Ceux qui sont mal formés, en retard ou en double sont ignorés. Les modèles rejettent une réponse de l'API qui ne respecte pas son schéma.

**Les modèles décrivent l'API, les composables l'utilisent.** Un modèle connaît ses routes et ses données, mais ni Vue ni le cache. Seuls les composables TanStack Query peuvent en importer un, et ESLint le vérifie. Les modèles reçoivent la fonction qui envoie les requêtes : la démo en ligne remplace cette fonction et garde les mêmes modèles. Voir [`app/models`](app/models).

**Un ordre n'est jamais mis en attente hors ligne, une zone si.** Un ordre envoyé une heure trop tard dérouterait un navire sur une situation périmée : le bouton est donc désactivé. Une zone reste valable plus tard : elle attend.

**La file hors ligne est celle de TanStack Query.** Les modifications non envoyées sont stockées dans IndexedDB et reprises dans l'ordre après un rechargement. Le client choisit l'identifiant des zones et l'API utilise `PUT` : un double envoi est sans effet. Voir [`useZones.ts`](app/composables/useZones.ts).

**Un seul responsable par type de donnée.** Le service worker met les fichiers en cache, IndexedDB garde les données.

**Le fond de carte est un fichier local.** Il est tiré de Natural Earth : la carte ne dépend d'aucun serveur de tuiles et reste complète hors ligne.

L'architecture, les réglages et les limites connues sont détaillés dans le [README anglais](README.md).

## Tests

```bash
npm test             # tests unitaires et de composants
npm run build && npm run e2e
npm run lint && npm run typecheck
```

La suite Cypress utilise un vrai broker, simulateur coupé. Les tests publient eux-mêmes les messages des navires, ce qui rend chaque position prévisible.

## Licence

Code sous licence [MIT](LICENSE). Côtes : [Natural Earth](https://www.naturalearthdata.com/), domaine public. Police : [B612](https://b612-font.com/), SIL Open Font License.
