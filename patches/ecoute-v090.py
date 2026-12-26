"""La bibliothèque d'écoute passe de sherpa-onnx 1.12.36 à 2.0.4, prise chez ses auteurs : l'ancienne embarquait un composant sous licence GPL.
À lancer dans les sources extraites (turath-v041), avant asr-download.sh."""
from pathlib import Path

p = Path('asr-download.sh')
s = p.read_text(encoding='utf-8')
for avant, apres in [
    ('https://huggingface.co/csukuangfj2/sherpa-onnx-libs/resolve/edff41a555ddf013b1d1e1f28484dfbe8ae0f2d1/android/aar/sherpa-onnx-1.12.36.aar',
     'https://github.com/k2-fsa/sherpa-onnx/releases/download/v2.0.4/sherpa-onnx-2.0.4.aar'),
    ('3ab87ff7f7a0903ae39d77cf74345183ad61b09a770f0eb8bc032bba88254198  asr-assets/sherpa.aar',
     '1a0408dd0b315e20c2f7a340476c56e5581e923f44e0dc38e9f7750640905efc  asr-assets/sherpa.aar'),
    ("'sherpa-onnx Apache-2.0 — https://github.com/k2-fsa/sherpa-onnx'", "'sherpa-onnx 2.0.4 — Apache-2.0 — https://github.com/k2-fsa/sherpa-onnx'"),
]:
    assert s.count(avant) == 1, avant
    s = s.replace(avant, apres)
assert '1.12.36' not in s
p.write_text(s, encoding='utf-8')
