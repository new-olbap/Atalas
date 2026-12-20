# Atalas

## CLAUDE.SYS — dashboard live de Claude Code

Un écran de contrôle qui montre en direct ce que fait Claude Code sur ta machine :

- **Flux de code** (en haut à gauche) : tout ce que Claude écrit défile, façon machine à écrire.
- **Scène** (au centre) : la page web qu'il consulte, la commande qu'il lance et sa sortie, le fichier qu'il lit, ou la capture d'écran renvoyée par un outil.
- **Noyau** : une étoile de particules, un rayon par outil, qui s'allume à chaque appel.
- **Journal** et **Pensées** : chaque appel d'outil horodaté, tes messages, ses réponses et son raisonnement.

L'écran se réorganise tout seul selon ce que fait Claude :

| Mode | Déclencheur | Écran principal |
|---|---|---|
| WEB | il ouvre une page ou lance une recherche | la page web |
| CODE | il écrit ou modifie un fichier | le code, ancien texte barré et nouveau surligné |
| TERMINAL | il lance une commande ou un autre outil | la commande, sa sortie et un verdict (réussite, durée) |
| RÉFLEXION | aucun outil depuis 3 s | l'étoile de particules et ses pensées |

Sous 900 px de large, tout s'empile ; le bouton ⇄ alterne pensées et journal.

### Parler à Claude depuis la page

La barre en bas de l'écran envoie ton message à Claude Code (`claude -p`) : il prolonge la session affichée, ou en démarre une dans le dossier où tourne `server.js` s'il n'y en a aucune.

- Depuis la page, Claude ne peut pas te demander d'autorisation. Par défaut il peut modifier les fichiers du projet, mais les commandes non autorisées dans tes réglages Claude Code sont refusées. Autre mode : `PERMISSION_MODE=auto node server.js` (PowerShell : `$env:PERMISSION_MODE="auto"; node server.js`).
- N'écris pas à la même session depuis la page et depuis le terminal en même temps.

```bash
node server.js
```

Puis ouvre http://localhost:4777 et lance Claude Code dans un autre terminal. Aucune dépendance, aucun réglage : le serveur lit les transcripts dans `~/.claude/projects` (Node 20+).

- Autre dossier de transcripts : `node server.js /chemin/vers/projects`
- Autre port : `PORT=5000 node server.js`
- Test : `node --test`

Limites connues : les pages web s'affichent sans JavaScript (les sites rendus côté client restent vides), et si plusieurs sessions Claude tournent en même temps leurs événements sont mélangés.
