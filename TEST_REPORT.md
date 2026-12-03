# Rapport V0.2.0 — 3 décembre 2026

- V0.1 : le porteur du projet a fourni une capture GitHub Actions du run #3 (commit `7b1cb79`) : succès, 56 secondes, deux artifacts, avertissement Node 20 non bloquant. Déploiement ignoré. Ce succès ne couvre pas V0.2.
- V0.2 : `node build.cjs` réussi ; `node --test core.test.cjs infrastructure.test.cjs` : 25 tests réussis, 0 échec. Les 16 anciens et neuf nouveaux tests ont été exécutés. Un premier échec VTT/SRT (retour de ligne final) a été corrigé puis retesté.
- Les tests vérifient le modèle de données, l'intégrité de la CSP, la syntaxe JS intégrée, le manifeste, la simulation du service worker, les formats temporels, les chevauchements, les répétitions, les frontières temporelles et la progression des sessions.
- `python -m py_compile browser_test.py` réussi. Tentative d'exécution de Chromium : navigation vers serveur local refusée par politique d'environnement `net::ERR_BLOCKED_BY_ADMINISTRATOR`. Pas de validation graphique réelle V0.2, pas de capture d'écran prétendument issue de l'application.
- Le workflow fourni utilise Ubuntu 24.04 comme le run réussi. Il exécute la suite de non-régression et de nouveaux tests Playwright audio, repères, pratique et archive. À exécuter sur GitHub.
- Pas de test Galaxy Tab S7+, pas de validation d'installation PWA ni d'audio natif en arrière-plan, pas d'audit d'accessibilité complet.
- Aucune ressource Cloud créée et aucune publication effectuée.
