# Modèle de données
## Schéma 1 (implémenté)
Snapshot `schemaVersion:1`, `works[]`, `favorites[]` (ID), `progress` (ID → `{index}`), `settings` (theme, size, spacing, phonetic, translation). Work : id, title, arabicTitle, author, language, tradition, category, source, rights, aliases, status (`demo` ou `unverified` uniquement), revision, archived, original (null ou `{name,base64}` des octets TXT), history (révisions précédentes métadonnées et passages, date), passages (id,text,phonetic,translation). Un import est un document local, pas un enregistrement canonique d'œuvre. Les originaux ne changent pas en cas de révision. Restaurer crée une nouvelle révision. `Core.validate` borne les tailles, contrôle les ID et reconstruit les champs autorisés ; sauvegarde incompatible refusée. La lecture se repère à l'index dans V0.1 ; édition recrée les ID de passages, donc pas encore d'ancrage d'annotations pérenne. L'import ne peut pas établir l'authenticité. Sauvegardes non chiffrées, garder privées.

## Schéma cible (non implémenté)
| Entité | Identité, liens et champs |
|---|---|
| Person | UUID, variantes nom/ar/fr/wo/en, biographie sourcée, chronologie, bibliographie, traditions multiples, médias autorisés |
| Tradition | UUID, nom multilingue, contexte, autorités/validateurs, provenance |
| Work | UUID stable, auteurs/attributions multiples, genre, thèmes, langue, titre multilingue |
| Edition | workId, éditeur, année, référence, langue, source, droits, état de validation, versions |
| Asset | édition, type, MIME, bytes, SHA-256, original immuable, licence, titulaire, autorisation, URI, version |
| Passage | editionVersionId, stableId, page/chapitre/vers/ordre, script, texte, transcription/translation distinctes et auteurs |
| Recording | editionVersionId, interprète, date, provenance, assetId, duréeMs, licence |
| Timeline | recordingId, editionVersionId, méthode, offsetMs, statut, version ; Cue {occurrenceId, passageId, startMs,endMs,words[]} |
| Practice | traditionId, source et conditions de transmission, mode personnel/traditionnel, versions approuvées ; Step {passageId, repetitionCount, ordre, conditions} |
| Session privée | localId, practiceVersionId, index et compteur, préférences ; jamais dans catalogue public |
| EditorialReview | entityId/version, reviewerId, décision, justification, date, journal d'audit append-only |
| UserRole | authId, rôle et périmètre, capacités serveur |
| Bookmark/Annotation | editionVersionId, passageStableId, position, privé |
| Correction/Takedown | référence, motif, preuves, état, auteur de traitement, dates |

Cardinalités : Work 1:N Edition 1:N EditionVersion 1:N Passage ; enregistrement N:1 version ; Timeline N:1 enregistrement ; Cue N:1 passage (répétitions autorisées). Les traductions et transcriptions ont leurs propres sources et révisions. Publication d'une version immuable validée, jamais de modification destructive. Index normalisé dérivé, original conservé. Migration schéma 1 : chaque work devient Work + Edition + EditionVersion, original extrait base64 et haché ; mapping document/passages et export d'avant migration. Aucune migration future n'est encore codée.

## Extension V0.2
La base `turath-library`, schéma JSON 1, reste inchangée. Une seconde base IndexedDB `turath-studio` version 1 contient `media` (id, kind, title, artist, source, rights, workId, revision, filename, blob, cues, offset, position), et `private` (id, title, steps[{text,phonetic,translation,target}], index, count, done). Les références de repères ne s'appliquent qu'à la révision associée : si elle change, la synchronisation est désactivée. Les cues ordonnées utilisent les secondes : start, end facultative, index de passage zéro-based, words (débuts de mots absolus). L'original binaire reste distinct du texte. Export du catalogue, des originaux, des repères et des sessions possible séparément ; restauration globale de ces nouveaux objets non encore implémentée. Aucun stockage Cloud.

## Extension V0.3
Base `turath-editorial`, store `records`, keyPath `key` : `kind` ∈ annotation, dossier, person ; `data` validé. Annotation : workId, revision, passageId, bookmark, note, at ; clé `annotation:<workId>@<revision>@<passageId>`. Dossier : workId, revision, edition, group, source, rights, reviewer, evidence, url, state, at ; clé `dossier:<workId>@<revision>`. Contrôle local `checked` exige source, droits, vérificateur et preuve ; il ne signifie pas authenticité. Un groupe d'édition rapproche plusieurs fiches, sans les fusionner. Profil : id, name, arabic, aliases, tradition, bio, source, rights, chronology[{date,event,source}], workIds ; clé `person:<id>`. Les notices sources intégrées sont des liens documentaires statiques. Les profils ne sont pas historisés pour l'instant.

Programme : `{schema:"turath-projection-1", poems:[{id,t,a,m,L:[{a,p,f,r}]}],order:[id...]}` ; id exporté = œuvre + révision ; `R:` signale un refrain. Régie : base propre `turath-projection` et préférences distinctes. Les programmes sont exportables mais pas les réglages complets. La régie ne préserve pas les octets DOCX importés directement ; utiliser l'atelier bibliothèque pour l'original.

Paquet média `.turath` : 8 octets ASCII TURATH03 + uint32 LE longueur JSON + manifeste UTF-8 {version:1,media:[métadonnées,size,mime,sha256],sessions:[]} + blobs concaténés dans le même ordre. Taille maximale 128 Mio, manifeste ≤4 Mio. SHA-256 garantit l'intégrité binaire, pas l'identité de l'auteur ni l'authenticité. Les imports média et dossier sont additifs, transactions séparées sans écrasement ; restaurer d'abord la bibliothèque. JSON éditorial schema:1 avec dossiers, personnalites, annotations ; import des annotations/dossiers uniquement si la révision correspondante existe dans la bibliothèque ou son historique.

## V0.3.1 — compatibilité
Le schéma 1 garde les mêmes bases et clés. Le booléen facultatif `passage.refrain: true` est conservé dans les révisions ; les anciennes lignes `R:` restent reconnues à l’export de programme. Les sauvegardes V0.3 restent importables. Retour vers V0.3 : le booléen nouveau peut être perdu au prochain enregistrement par l’ancien validateur ; garder une sauvegarde V0.3.1 séparée.
Paquet d’acquisition `turath-works-import-1` : `works` (1 à 20 fiches avec identifiants `pack-…`, champs de provenance/droits, passages et original facultatif). Import atomique sans écrasement, statut `unverified` forcé. La copie du prototype privée reprend le fichier HTML original à l’octet près comme justificatif pour chacune des trois fiches. Pas de scripts exécutés, ni de publication automatique.
