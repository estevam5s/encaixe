import math
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen

f = TTFont('package/files/urbanist-latin-700-normal.woff2')
gs = f.getGlyphSet(); cmap = f.getBestCmap(); upm = f['head'].unitsPerEm

def word(text, size, track=-0.02):
    pen = SVGPathPen(gs); x = 0; s = size / upm
    for ch in text:
        g = cmap[ord(ch)]
        gs[g].draw(TransformPen(pen, (s, 0, 0, -s, x, 0)))
        x += gs[g].width * s + track * size
    return pen.getCommands(), x - track * size

def svg(body, w=256, h=256):
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w:.0f} {h:.0f}">{body}</svg>'

def W(name, s):
    open(name, 'w').write(s)

# ---------------- Barreira ._ (icone da extensao) ----------------
INK = '#14161B'; GLYPH = '#ECEFF3'; AMB = '#FFB21A'
def stripes(x, y, w, h, band=22, c1=AMB, c2=INK):
    # faixas a 45 graus dentro do retangulo, feitas com clipPath
    parts = [f'<rect x="{x}" y="{y}" width="{w}" height="{h}" fill="{c1}"/>']
    k = -h
    i = 0
    while k < w + h:
        if i % 2:
            parts.append(f'<path fill="{c2}" d="M{x+k} {y+h}L{x+k+h} {y}H{x+k+h+band}L{x+k+band} {y+h}Z"/>')
        k += band; i += 1
    return f'<clipPath id="p"><rect x="{x}" y="{y}" width="{w}" height="{h}" rx="6"/></clipPath><g clip-path="url(#p)">{"".join(parts)}</g>'

# A: o "._" para contra o poste listrado
def barreira_a(bg=True, mono=None):
    g = mono or GLYPH
    b = f'<rect width="256" height="256" rx="56" fill="{INK}"/>' if bg else ''
    post = stripes(170, 48, 40, 160) if not mono else f'<rect x="170" y="48" width="40" height="160" rx="6" fill="{g}"/>'
    return svg(b + f'<circle cx="62" cy="186" r="20" fill="{g}"/><rect x="94" y="184" width="62" height="24" rx="4" fill="{g}"/>' + post)

# B: o "._" com a linha cortada pela barreira (a parte de fora some)
def barreira_b():
    return svg(f'<rect width="256" height="256" rx="56" fill="{INK}"/>'
               f'<circle cx="70" cy="150" r="24" fill="{GLYPH}"/>'
               f'<rect x="108" y="164" width="56" height="28" rx="4" fill="{GLYPH}"/>'
               f'<rect x="164" y="164" width="52" height="28" rx="4" fill="none" stroke="{GLYPH}" stroke-opacity=".35" stroke-width="4" stroke-dasharray="8 6"/>'
               f'<rect x="176" y="40" width="0" height="0"/>' + stripes(158, 56, 22, 160, band=14))

# C: cancela (barra horizontal listrada) acima do "._"
def barreira_c():
    return svg(f'<rect width="256" height="256" rx="56" fill="{INK}"/>' + stripes(40, 82, 176, 34, band=22) +
               f'<rect x="40" y="82" width="20" height="116" rx="6" fill="{GLYPH}"/>'
               f'<circle cx="104" cy="178" r="20" fill="{GLYPH}"/><rect x="136" y="176" width="78" height="24" rx="4" fill="{GLYPH}"/>')

W('barreira-a.svg', barreira_a()); W('barreira-b.svg', barreira_b()); W('barreira-c.svg', barreira_c())
W('barreira-a-mono.svg', barreira_a(bg=False, mono='#000'))

# ---------------- Encaixe (loja) ----------------
E_INK = '#101820'; E_ACC = '#FF5A36'
# A: "E" = colchete do editor + modulo encaixado no meio
def enc_a(ink=E_INK, acc=E_ACC):
    br = 'M48 40H208V92H100V164H208V216H48Z'
    mod = '<rect x="116" y="108" width="72" height="40" rx="6" fill="%s"/>' % acc
    return f'<path fill="{ink}" d="{br}"/>' + mod
# B: quadrado com um encaixe (porta) e o bloco entrando pela direita
def enc_b(ink=E_INK, acc=E_ACC):
    return (f'<path fill="{ink}" fill-rule="evenodd" d="M40 40H216V216H40ZM88 88V168H216V88Z"/>'
            f'<rect x="120" y="104" width="64" height="48" rx="6" fill="{acc}"/>')
# C: quatro blocos 2x2, um deslocado (a extensao entrando no conjunto)
def enc_c(ink=E_INK, acc=E_ACC):
    return (f'<rect x="40" y="40" width="80" height="80" rx="10" fill="{ink}"/>'
            f'<rect x="136" y="40" width="80" height="80" rx="10" fill="{ink}"/>'
            f'<rect x="40" y="136" width="80" height="80" rx="10" fill="{ink}"/>'
            f'<rect x="156" y="156" width="80" height="80" rx="10" fill="{acc}"/>')

wp, ww = word('encaixe', 200)
for n, fn in [('a', enc_a), ('b', enc_b), ('c', enc_c)]:
    W(f'encaixe-{n}.svg', svg(fn()))
    Wd = 256 + 52 + ww
    W(f'encaixe-{n}-lockup.svg', svg(fn() + f'<g transform="translate(308 196)"><path fill="{E_INK}" d="{wp}"/></g>', Wd))

# final escolhido: A
Wd = 256 + 52 + ww
W('encaixe-simbolo.svg', svg(enc_a()))
W('encaixe-icone.svg', svg(f'<rect width="256" height="256" rx="56" fill="{E_INK}"/><g transform="translate(36 36) scale(.71875)">{enc_a(ink="#FFFFFF")}</g>'))
W('encaixe-logo.svg', svg(enc_a() + f'<g transform="translate(308 196)"><path fill="{E_INK}" d="{wp}"/></g>', Wd))
W('encaixe-logo-escuro.svg', svg(enc_a(ink='#FFFFFF') + f'<g transform="translate(308 196)"><path fill="#FFFFFF" d="{wp}"/></g>', Wd))
W('encaixe-mono.svg', svg(enc_a(ink='currentColor', acc='currentColor') + f'<g transform="translate(308 196)"><path fill="currentColor" d="{wp}"/></g>', Wd))
W('encaixe-wordmark.svg', svg(f'<g transform="translate(4 160)"><path fill="{E_INK}" d="{wp}"/></g>', ww + 8, 210))
open('wordpath.txt', 'w').write(f'{ww:.1f}\n{wp}')
print('ok', round(ww))
