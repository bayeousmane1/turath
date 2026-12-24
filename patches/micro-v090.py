"""Micro local : la liste des écrans autorisés vit ici, et un essai Java la contrôle.
À lancer dans les sources extraites (turath-v041) ; NativeVoiceRouteTest.java est écrit à côté."""
from pathlib import Path
import re

ECRANS = ['quran/live', 'quran/voice', 'quran/live-intelligent', 'apprendre', 'apprendre/khassaides', 'apprendre/recitation']
REFUSES = ['', 'quran', 'quran/live-intelligent/extra', 'home', 'quran/study', 'apprendre/reglages', 'apprendre/recitation/x']


def remplacer(nom, avant, apres):
    p = Path(nom)
    s = p.read_text(encoding='utf-8')
    assert s.count(avant) == 1, (nom, avant)
    p.write_text(s.replace(avant, apres), encoding='utf-8')


java = lambda l: ','.join(f'"{x}"' for x in l)
remplacer('NativeQuranVoice.java', 'if(!"start".equals(action)||!obj.optBoolean("local",false)||!onLive())return;',
          'if(!"start".equals(action)||!obj.optBoolean("local",false))return;\n                if(!onLive()){send(reply,"error","Page non autorisée pour le microphone local.",false);return;}')
remplacer('NativeQuranVoice.java', 'private boolean onLive(){String u=web.getUrl();return u!=null&&u.startsWith(ORIGIN+"/assets/www/index.html#")&&java.util.Arrays.asList("quran/live","quran/voice").contains(Uri.parse(u).getFragment());}',
          'static boolean allowedRoute(String fragment){return java.util.Arrays.asList(' + java(ECRANS) + ').contains(fragment);}\n'
          '    private boolean onLive(){String u=web.getUrl();return u!=null&&u.startsWith(ORIGIN+"/assets/www/index.html#")&&allowedRoute(Uri.parse(u).getFragment());}')
remplacer('android-project.py', "versionCode 41; versionName '0.4.1'", "versionCode 90; versionName '0.9.0'")
remplacer('sw.js', "PREFIX+'0.4.1'", "PREFIX+'0.9.0'")

source = Path('NativeQuranVoice.java').read_text(encoding='utf-8')
methode = re.search(r'static boolean allowedRoute\(String fragment\)\{[^}]+\}', source).group()
assert '&&allowedRoute(Uri.parse(u).getFragment())' in source
assert source.count('if(!onLive())') == 3
Path('NativeVoiceRouteTest.java').write_text('public class NativeVoiceRouteTest {\n' + methode + '\npublic static void main(String[] args) {\n'
    f'    for (String route : new String[]{{{java(ECRANS)}}})\n        if (!allowedRoute(route)) throw new AssertionError(route);\n'
    f'    for (String route : new String[]{{null,{java(REFUSES)}}})\n        if (allowedRoute(route)) throw new AssertionError(route);\n'
    f'    System.out.println("NativeVoiceRouteTest: OK ({len(ECRANS)} allowed, {len(REFUSES) + 1} denied)");\n}}}}\n', encoding='utf-8')
