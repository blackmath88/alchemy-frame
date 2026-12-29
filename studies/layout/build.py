"""Bundle original FRAME 04 studies into a local, standalone educational mockup."""
from pathlib import Path
import argparse, base64, json
here = Path(__file__).resolve().parent
study = here.parent / 'frame-04'
shared = study / 'shared'
args = argparse.ArgumentParser()
args.add_argument('output', type=Path)
args.add_argument('--approved', action='store_true')
args.add_argument('--fonts',type=Path,help='Optional @fontsource-variable directory')
opts = args.parse_args()
def read(p):
    return (shared/p).read_text()
def url(f):
    file = shared/f
    kind = {'.webp':'image/webp','.jpg':'image/jpeg','.woff2':'font/woff2'}[file.suffix]
    return 'data:'+kind+';base64,'+base64.b64encode(file.read_bytes()).decode()
css=read('frame.css').replace('url(dm.woff2)','url('+url('dm.woff2')+')').replace('url(map.webp)','url('+url('map.webp')+')')
css+='''
header nav,footer{display:none!important}header{grid-template-columns:1fr auto!important;padding:9px 4%!important}header strong{font-size:19px!important}
main{padding:12px 0}.case .photo,.instrument .finder .photo,.tent .photo{aspect-ratio:1.48}
.world:has(.v-map) header{margin:10px 3%}.park{min-height:335px}.legend{margin:10px 3%}
@media(max-width:500px){.hardware{margin-top:18px}.case{padding-bottom:10px}.shutter span{width:52px}.tools:not(:empty){padding:6px}.optics{min-width:0}}
'''
js=(study/'fixtures/scenes.js').read_text().replace('export const','const')+'\n'+read('frame.js').split('\n',1)[1]
js=js.replace('location.search',"'mode=MODEHERE'").replace('../shared/${p.src}','${images[p.src]}').replace("history.replaceState(null, '', '?' + query)","void 0").replace("localStorage.","albumMemory.").replace("Bühne ↗","Bühne")
js+="""
document.addEventListener('click',e=>{
if(e.target.closest('a[href*="view=stage"]')){e.preventDefault();go('stage');const close=document.createElement('button');close.textContent='← Zurück';close.style='position:fixed;z-index:100;top:10px;left:10px;background:white;color:black';close.onclick=()=>{close.remove();go('map')};root.append(close)}
})
"""
media={n:url(n) for n in 'party.webp artist.webp gate.jpg lakeshore.jpg meadow.jpg market.jpg lounge.jpg'.split()}
child='''<!doctype html><html lang="de"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>'''+css+'''</style><body class="STYLEHERE"><div id="app"></div><div role="status" id="status"></div><script type="module">const albumMemory={getItem(){return this.value},setItem(k,v){this.value=v}},images='''+json.dumps(media)+';\n'+js+'</script></body></html>'

fonts = ''
licenses = [read('FONT-LICENSE.txt')]
if opts.fonts:
    for font, name in [('geist','G'),('geist-mono','M')]:
        folder = opts.fonts.resolve()/font
        src = url(folder/'files'/(font+'-latin-wght-normal.woff2'))
        fonts += '@font-face{font-family:'+name+';src:url('+src+');font-weight:100 900}'
        licenses.append((folder/'LICENSE').read_text())
template = here / ('approved.template.html' if opts.approved else 'next.template.html')
embedded = json.dumps(child,ensure_ascii=False).replace('</',r'<\/')
result = template.read_text().replace('@fonts',fonts).replace('@app','const embedded='+embedded)
for license_text in licenses:
    result += '\n<!--'+license_text.replace('--','––')+'-->'
opts.output.write_text(result)
