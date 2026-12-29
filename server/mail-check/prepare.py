"""Install the same templates in an ephemeral, unlinked local Supabase project."""
from pathlib import Path
import re
import shutil
import tomllib

path=Path('supabase/config.toml')
assert not Path('supabase/.temp/project-ref').exists(), 'Only an unlinked, disposable test project is supported'
s=path.read_text()
def set_value(section,name,value):
    global s
    obj=tomllib.loads(s)
    for k in section.split('.'):
        if not isinstance(obj,dict) or k not in obj:return
        obj=obj[k]
    if name not in obj:return
    pat=r'(?ms)(^\['+re.escape(section)+r'\]\s*$)(.*?)(?=^\[|\Z)'
    section_text=re.search(pat,s)
    assert section_text
    a,b=section_text.span(2)
    replacement,n=re.subn(r'(?m)^'+name+r'\s*=.*$',name+' = '+value,s[a:b])
    assert n==1
    s=s[:a]+replacement+s[b:]
set_value('auth.email','enable_confirmations','true')
set_value('auth.mfa.totp','enroll_enabled','true')
set_value('auth.mfa.totp','verify_enabled','true')
set_value('auth.email','max_frequency','"1s"')
set_value('auth.rate_limit','email_sent','10')
for section in ['studio','analytics','edge_runtime','storage.image_transformation','realtime']:
    set_value(section,'enabled','false')
for name in ['confirmation','recovery','magic_link']:
    location=Path('supabase/templates')/(name+'.html')
    location.parent.mkdir(exist_ok=True)
    shutil.copyfile(Path('templates')/(name+'.html'),location)
    assert '{{ .Token }}' in location.read_text()
    # Test the built-in button flow too, solely inside disposable Mailpit.
    if name=='magic_link':
        location.write_text(location.read_text().replace('</body>','<a href="{{ .ConfirmationURL }}">Sign in</a></body>'))
    s+=f'\n[auth.email.template.{name}]\nsubject = "TURATH {name}"\ncontent_path = "./{location}"\n'
config=tomllib.loads(s)
assert config['auth']['email']['enable_confirmations'] is True
assert not config['auth']['email'].get('smtp',{}).get('enabled')
assert config['api']['port']==54321
assert config.get('inbucket',config.get('mailpit',{})).get('port')==54324
path.write_text(s)
