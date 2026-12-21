import base64,sys,os
src,dist=sys.argv[1],sys.argv[2]
css=open(f'{src}/comum.css').read(); dados=open(f'{src}/dados.js').read()
chart=open('/home/claude/testenv/node_modules/chart.js/dist/chart.umd.js').read()
sb=open('/home/claude/testenv/node_modules/@supabase/supabase-js/dist/umd/supabase.js').read()
assert '</script' not in sb.lower()
assert '</script' not in chart.lower()
logo='data:image/png;base64,'+base64.b64encode(open('/home/claude/painel/logo_laranja.png','rb').read()).decode()
for f in ['painel.html','lancamento.html']:
    h=open(f'{src}/{f}').read()
    h=h.replace('/*COMUM*/',css).replace('/*DADOS*/',dados).replace('/*CHARTJS*/',chart).replace('/*SUPABASE*/',sb).replace('src="LOGO"',f'src="{logo}"')
    open(f'{dist}/{f}','w').write(h); print(f, len(h)//1024,'KB')
