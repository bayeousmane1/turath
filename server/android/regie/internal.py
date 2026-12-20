"""Keep bibliography as attribution. Give each page a working in-app action."""
import re

def internal(s):
    if 'atlas-query' in s:
        s=re.sub(r'<h2>Recherche dans Open Library</h2>.*?(?=<label>Importer JSON Open Library)',
            '<h2>Ajouter un index local</h2><p>Tu peux importer des notices pour les retrouver ici. Pour lire un ouvrage, ajoute ton exemplaire.</p><a class="button" href="#fonds">Ajouter un ouvrage</a>',s)
        s=re.sub(r"if\(ev.target.id==='atlas-query'\).*?(?=if\(ev.target.id==='evidence-form'\))",'',s)
        s=s.replace('ACQUISITION / CATALOGUES OUVERTS','BIBLIOTHÈQUE / INDEX LOCAL')
        assert 'atlas-query' not in s and 'window.open(' not in s
    if 'projection.html' in s:
        s=s.replace('Préparer un programme et le projeter avec la régie d’origine améliorée, ou utiliser le lecteur audio synchronisé.','Associe tes passages au son et projette une lecture verticale.')
        s=s.replace('RÉGIE LIVE · MODE ESTIMATIF','RÉGIE · 9:16').replace('Émeraude, Lapis, Parchemin · refrain · messages · compte à rebours · daf facultatif.','Audio local et repères JSON, LRC, SRT ou VTT.')
        s=s.replace('href="./projection.html" target="_blank" rel="noopener">Ouvrir la régie en plein écran ↗','href="#vertical">Ouvrir le studio vertical')
        s=s.replace('Mode HTML seul : téléchargez aussi le fichier projection.html fourni dans l’archive.','Utilise une édition .turath pour retrouver ensemble l’audio et ses passages.')
        s=s.replace('Sélectionnez les œuvres à exporter, puis importez le JSON dans les réglages de la régie. Un préfixe R: signale un refrain.','Exporte une liste des œuvres de ta bibliothèque. Pour les minutages, utilise le studio vertical.')
        s=s.replace('accompagnement manuel ou estimatif, programmes, DOCX et TXT, messages et percussion facultative.','captions verticales, repères à la volée et affichage plein écran.')
    if 'target="_blank"' in s:
        s=s.replace('const external=(href,txt)=>`<a href="${esc(href)}" target="_blank" rel="noopener noreferrer">${esc(txt)}</a>`;', 'const external=(href,txt)=>`<span class="q-biblio">${esc(txt)}</span>`;')
        s=re.sub(r"\$\{s\.digital\?`<a [^>]+>Consulter le manuscrit ↗</a>`:''\}","",s)
        def local(m):
            label=m.group(1).replace(' ↗','')
            if label in ['Ouvrir la source originale','Téléchargement officiel Tanzil']:
                return ''
            if label.startswith('OpenITI'): return '<small>OpenITI · édition primaire 2025.1.9</small>'
            if 'tanzil.net' in m.group(0):return '<span>Tanzil</span>'
            if 'x.url' in m.group(0) and label=='Consulter la source':return ''
            return '<a class="button" href="#fonds">Ajouter mon exemplaire</a>'
        s=re.sub(r'<a [^>]*target="_blank"[^>]*>([^<]*)</a>',local,s)
    s=s.replace('Téléchargez vous-même le document si la source l’autorise. Aucun transfert automatique vers TURÂTH.','Conserve ici ton exemplaire si les droits le permettent.')
    s=s.replace('Télécharge le texte Uthmani Tanzil 1.1 en format texte avec numéros (sourate|verset|texte), puis importe-le ici.', 'Choisis ton fichier Uthmani Tanzil 1.1 avec les numéros (sourate|verset|texte).')
    s=s.replace('Ces notices ne sont pas des textes embarqués. Les sources s’ouvrent en ligne ; les documents importés restent locaux. Aucun site tiers n’est copié.','Ces notices identifient les éditions. Importe ton texte ou un fac-similé pour le consulter dans TURÂTH.')
    s=s.replace('notice(s) externe(s)','notice(s) bibliographique(s)').replace('1. Consulter et identifier','1. Identifier ton édition')
    return s
