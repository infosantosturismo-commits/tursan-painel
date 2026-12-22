# monta painel.html e lancamento.html a partir da pasta fonte:  python3 montar.py fonte .
import sys
src,dst=sys.argv[1],sys.argv[2]
L=lambda f:open(f'{src}/{f}',encoding='utf-8').read()
SB='<script src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.120.0/dist/umd/supabase.js"></script>'
CH='<script src="https://cdn.jsdelivr.net/npm/chart.js@4.4.1/dist/chart.umd.js"></script>'
if len(sys.argv)>3 and sys.argv[3]=='teste': SB='<script src="mock.js"></script>'; CH='<script src="chart.umd.js"></script>'
for f in ['painel.html','lancamento.html']:
    h=L(f)
    for a,b in [('/*COMUM*/',L('comum.css')),('/*MODCSS*/',L('modulos.css')),('/*MODHTML*/',L('modulos.html')),('/*MODULOS*/',L('modulos.js')),('/*IMPORTAR*/',L('importar.js')),('/*DEMO*/',L('demo.js')),
                ('<script>/*SUPABASE*/</script>',SB),('<script>/*CHARTJS*/</script>',CH),('/*DADOS*/',L('dados.js')),('src="LOGO"','src="logo.png"')]: h=h.replace(a,b)
    open(f'{dst}/{f}','w',encoding='utf-8').write(h); print(f,len(h)//1024,'KB')
