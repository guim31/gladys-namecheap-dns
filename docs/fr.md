# DNS dynamique Namecheap

Gardez les hôtes d'un domaine enregistré chez [Namecheap](https://www.namecheap.com)
pointés sur l'adresse IPv4 publique de votre maison : `exemple.fr`, `www`, `*`,
`nas`… Gladys lit régulièrement l'adresse publique et prévient Namecheap dès
qu'elle change. Cette intégration est **pour Namecheap uniquement** : pour un
autre fournisseur de DNS dynamique, cherchez son intégration dans le store.

> **Développée sans le matériel : vos retours sont bienvenus.** Cette
> intégration a été testée contre le vrai service Namecheap (mot de passe
> refusé, domaine inconnu) mais sans domaine Namecheap ni installation réelle
> de Gladys : la mise à jour réussie a été testée contre un service simulé,
> construit d'après la réponse documentée de Namecheap. Si quelque chose ne
> marche pas comme décrit, dites-le sur le
> [forum Gladys](https://community.gladysassistant.com) ou dans les
> [issues](https://github.com/guim31/gladys-namecheap-dns/issues).

## Ce qu'il faut

- Gladys Assistant 5.1.0 ou plus récent, avec un accès à Internet.
- Un domaine chez Namecheap qui utilise les DNS de Namecheap (BasicDNS,
  PremiumDNS ou FreeDNS de Namecheap).
- **Dynamic DNS activé** pour le domaine et, pour chaque hôte, un
  **enregistrement A + Dynamic DNS** (« A + Dynamic DNS Record »). IPv4
  seulement : le Dynamic DNS de Namecheap ne met pas à jour les
  enregistrements AAAA.

## Mise en place

1. Dans le tableau de bord Namecheap, ouvrez **Domain List**, puis **Manage** en
   face du domaine, puis l'onglet **Advanced DNS**.
2. Sous **Dynamic DNS**, activez l'interrupteur et copiez le **Dynamic DNS
   Password** affiché. Ce n'est pas le mot de passe de votre compte Namecheap.
3. Sous **Host Records**, ajoutez un **A + Dynamic DNS Record** par hôte : `@`
   pour le domaine lui-même, `www`, `*` pour tous les sous-domaines, ou un nom
   de votre choix. La valeur importe peu (`127.0.0.1`) : Gladys la remplace.
4. Dans Gladys, ouvrez **Intégrations**, puis cette intégration, puis
   **Configuration**, et remplissez :
   - **Domaine** : le domaine, comme `exemple.fr` (sans `www`).
   - **Mot de passe Dynamic DNS** : le mot de passe copié à l'étape 2.
   - **Hôtes** : les hôtes créés à l'étape 3, séparés par des virgules, comme
     `@, www`. `@` par défaut. Un hôte écrit en entier (`www.exemple.fr`) est
     accepté.
   - **Contrôle de l'adresse publique** : fréquence de lecture de l'adresse
     publique, 5 minutes par défaut. Namecheap n'est appelé que lorsqu'un hôte
     doit changer.
   - **Langue des textes de l'intégration** : la langue des noms des
     fonctionnalités et des résultats.
5. Enregistrez. Le statut de connexion dit ce qui manque ou ce que Namecheap a
   refusé.
6. Dans l'onglet **Découverte**, ajoutez les appareils à suivre.

## Appareils

- **Un appareil par hôte** (« www.exemple.fr (Namecheap) »), avec trois textes :
  - **Dernière adresse envoyée** : la dernière adresse acceptée par Namecheap.
  - **Dernier résultat** : `À jour`, `En attente`, ou la dernière erreur (mot
    de passe refusé, domaine introuvable, enregistrement Dynamic DNS absent,
    Namecheap injoignable…).
  - **Dernière mise à jour** : la dernière mise à jour acceptée par Namecheap.
- **Adresse publique (Namecheap)** : l'**IPv4 publique** de la maison.

La mise à jour ne part que si l'adresse publique diffère de celle que Namecheap
a acceptée en dernier, si un hôte ou le mot de passe change, ou sur demande. Ce
que Namecheap a accepté est conservé : un redémarrage de Gladys n'envoie rien.
Une mise à jour échouée est retentée après 2, 4, 8… minutes (une heure au
plus) ; un mot de passe refusé, un domaine inconnu ou un enregistrement absent
attend une nouvelle adresse ou une nouvelle configuration.

## Tableau de bord

Le widget **DNS dynamique Namecheap** affiche l'adresse publique, une ligne par
hôte (son adresse s'il est à jour, l'erreur sinon), l'heure du dernier contrôle
et un bouton **Mettre à jour**. Ses réglages masquent l'adresse publique
(**Afficher l'adresse publique**) et le bouton (**Afficher le bouton Mettre à
jour**).

## Scènes

### Déclencheurs

- **Namecheap : adresse publique changée** : l'adresse IPv4 publique de la
  maison a changé. Variables : **Nouvelle adresse**, **Adresse précédente**.
- **Namecheap : hôte mis à jour** : Namecheap a pointé un hôte sur une nouvelle
  adresse. Filtre : **Hôte**. Variables : **Hôte**, **Nouvelle adresse**.
- **Namecheap : mise à jour échouée** : un hôte n'a pas pu être mis à jour, une
  fois par erreur et pas à chaque essai. Filtres : **Hôte**, **Raison**.
  Variables : **Hôte**, **Raison**, **Réponse de Namecheap**.

### Actions

- **Namecheap : mettre à jour maintenant** : envoie chaque hôte à Namecheap,
  même inchangé. Échoue si un hôte n'a pas pu être mis à jour. Sorties : **Hôtes à
  jour**, **Hôtes en erreur**, **IPv4 publique**.

L'action **Mettre à jour maintenant** de l'écran Configuration fait de même, au
plus une fois par minute.

### Idées de scènes

- Recevoir un message quand l'adresse publique de la maison change.
- Recevoir un message quand une mise à jour échoue pour la raison **Mot de
  passe refusé**.

## Dépannage

- **« Namecheap refuse le mot de passe »** : recopiez le mot de passe Dynamic
  DNS du domaine (Advanced DNS). Désactiver puis réactiver Dynamic DNS donne un
  nouveau mot de passe.
- **« Namecheap ne trouve pas le domaine »** : vérifiez l'orthographe, et que le
  domaine utilise les DNS de Namecheap.
- **« Un hôte n'a pas d'enregistrement A + Dynamic DNS »** : créez
  l'enregistrement dans Advanced DNS. Un enregistrement A ordinaire ne suffit
  pas.
- Une fois le problème réglé chez Namecheap, enregistrez de nouveau la
  configuration ou utilisez **Mettre à jour** : un hôte refusé n'est pas
  retenté avant.
- **« L'adresse publique ne peut pas être lue »** : Gladys n'a pas accès à
  Internet, ou les trois services d'adresse (ipify, icanhazip, ident.me) sont
  injoignables.
- Pour le détail, lancez l'intégration avec la variable d'environnement
  `LOG_LEVEL=debug`. Le mot de passe n'apparaît jamais dans les logs.

## Limites

- Namecheap seulement, un domaine par installation, 9 hôtes au plus.
- IPv4 seulement : le Dynamic DNS de Namecheap ne met pas à jour l'AAAA.
- L'adresse publique est lue auprès de trois services Internet ; deux doivent
  être d'accord avant de déplacer un hôte : une réponse fausse ne change jamais
  votre DNS.
- Derrière un CGNAT (certaines box 4G ou fibre), l'adresse publique est partagée
  et le DNS dynamique ne peut pas joindre votre maison.
- Non affilié à Namecheap, Inc.
