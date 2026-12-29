"""Copy and patch the miniPaint 5.0.1 release files. No compilation or downloads."""
from pathlib import Path
from shutil import copyfile
from sys import argv
import re

here = Path(__file__).parent
upstream = Path(argv[1])
public = here / "browser"
engine = public / "engine"
engine.mkdir(exist_ok=True)

for folder in (here, public):
    copyfile(upstream / "MIT-LICENSE.txt", folder / "LICENSE")

# The pinned webpack release includes obsolete workers. Keep just its live
# translation chunks, PSD support, filters, classic inpainting, Pica and AVIF.
for chunk in (3, 8, 103, 234, 236, 237, 238, 259, 265, 282, 298, 411, 479,
              661, 695, 730, 765, 769, 800, 840, 860, 876, 942):
    for file in (upstream / "dist").glob(f"{chunk}.bundle.js*"):
        if file.suffix in (".js", ".txt"):
            copyfile(file, engine / file.name)
wasm = "4d9c0a1afef994fa383f.wasm"
copyfile(upstream / "dist" / wasm, engine / wasm)

bundle = (upstream / "dist/bundle.js").read_text()


def replace(old, new="", count=1):
    global bundle
    if bundle.count(old) != count:
        raise ValueError(f"Changed upstream patch location {old[:60]}")
    bundle = bundle.replace(old, new)


def cut(start, end, new="", count=1):
    left = bundle.index(start)
    right = bundle.index(end, left + len(start))
    replace(bundle[left:right], new, count)


# Remove the notification dependency in full, including its CSS and CSS
# source map. Existing call sites now resolve to the Toastify bridge.
cut("6055(e,t){", ",5930(e,t,n){", "6055(e){e.exports=window.editorMessages}")
cut(",780(e,t,n){", ",1306(e,t,n){")
cut("var c=r(780);", "var d=r(5930)")
cut(".alertify-notifier{", ".effectsPreview{", count=2)
notice = (upstream / "dist/bundle.js.LICENSE.txt").read_text()
notice = re.sub(r"/\*! alertifyjs[^\n]+\n\n", "", notice)
tiff = (upstream / "src/js/libs/canvastotiff.js").read_text().split("*/", 1)[0] + "*/\n"
(engine / "bundle.js.LICENSE.txt").write_text(notice + "\n" + tiff)

# Drop network, model and upstream site integrations from the webpack
# registries as well as menus, tool palette, configuration and shortcuts.
for module, following in ((4458, 6665), (6042, 1788), (1560, 6853),
                          (7424, 3643), (5297, 6048), (5371, 2912)):
    cut(f",{module}(e,t,n){{", f",{following}(e,t,n){{")
for entry in ("help/about.js\":6042", "image/remove_background.js\":1560",
              "image/upscale.js\":7424", "media.js\":5297"):
    replace('"./' + entry + ",")
cut(",109(e,t,n){", "};const t={};function r(n)")
cut("r.pixabay_key=", "r.layers=[]")
replace("r.ai_models={},")
cut('{name:"media",title:', '{name:"triangle"')
cut('{name:"External",children:', '{divider:!0},{name:"Language"')
cut(',{name:"Open Sample Image"', ']}]])},961(')
for name in ("Open URL", "Search Images", "Subject", "AI Upscale"):
    start = bundle.index('{name:"' + name + '",')
    replace(bundle[start:bundle.index("},", start) + 2])
cut('{name:"Remove Background"', '{name:"Levels"')
replace('search(){this.GUI_tools.activate_tool("media")}')
replace(',this.maybe_file_open_url_handler()')
cut("async open_sample(){", "get_url_file_name(e){")
cut("open_url(){", "async open_handler(e){")
replace("this.file_open_url_handler({url:e})", 'c().error("Save the picture to your device and open the file.")')
replace('file_open_data_url_handler(e){var t=this;if(""!=e){',
        'file_open_data_url_handler(e){var t=this;if(!/^data:image[/]/i.test(e))return c().error("Paste an image data URL.");{')
replace('if("string"==typeof e){var t=await window.fetch(e);',
        'if("string"==typeof e){if(!/^(data:|blob:)/i.test(e))throw this.create_error("Choose a local file.");var t=await window.fetch(e);')
cut('s.push({title:"Location:",html:', '})}var _=[];for(var c in l.exif)', 's.push({title:"Location:",value:A')

# Use the original non-model object removal path.
replace(',method:{value:"AI",values:["AI","Classic"]}')
replace(',l=n(4458),h=n(5927),c=n(6055)', ',c=n(6055)')
cut('var s="AI"==this.getParams()', '}async with_progress(e){', 'return this.with_progress(e=>(0,o.zW)(r,t,e))')

# System fonts and document font names use browser fallback locally.
cut(',"Amatic SC","Arimo"', '],r.BRUSH_PRESETS=')
replace('"[Add Font...]",')
replace('var j=n(5371),D=n.n(j),O=n(6055)', 'var O=n(6055)')
cut('function W({family:e,variants:t},n){', 'function q(e,t){',
    'function W({family:e},n){N.set(e,!0);if(n)requestAnimationFrame(n)}')
cut('class J{constructor(){this.POP=new c.A,this.GUI_tools=new l.A', 'class $ extends a.A')
replace('t.includes("...")?(r={new_values:{font:""}},(new J).show()):')

# Popup form attributes reference the active window.POP. Delegate those
# events from embed.js so scripts can be restricted to local files.
replace('onchange="POP.onChangeEvent();"', 'data-editor-change', 6)
replace('onclick="POP.onChangeEvent();"', 'data-editor-click')
cut('oninput="document.getElementById(', ' data-editor-change', 'data-editor-preview="pv\'+n+\'"')
cut('.logo{', '.undo_button {', count=2)
cut('about:"Image data with multi-layers.', '",date:r', 'about:"OpenFal image project')
replace(' - miniPaint"', ' - OpenFal"')
replace('a JSON file of miniPaint.', 'an editable image project.')
replace('Error("miniPaint: "+e)', 'Error("Image editor: "+e)')
(engine / "bundle.js").write_text(bundle)

html = re.sub(r'[ \t]+\n', '\n', (upstream / "index.html").read_text())
(public / "index.html").write_text("""<!DOCTYPE html>
<html dir="ltr" lang="en-US">
<head>
    <meta charset="utf-8">
    <meta http-equiv="Content-Security-Policy" content="default-src 'none'; base-uri 'none'; form-action 'none'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; worker-src 'self' blob:; font-src 'self'; connect-src 'self' data: blob:; img-src 'self' data: blob:; media-src 'self' blob:">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>Image editor · OpenFal</title>
    <link rel="stylesheet" href="toastify/toastify.css">
    <script src="toastify/toastify.js"></script>
    <script src="embed.js"></script>
    <script src="engine/bundle.js"></script>
    <link rel="stylesheet" href="theme.css">
</head>
<body class="theme-dark">
""" + html[html.index('\t<div class="wrapper">'):].replace('\t\t\t<a class="logo" href="#">miniPaint</a>\n', ''))
