"""Genera la mascota (per peces) i el joc d'icones del reel 01 de QuinApp.

Estil: el de la web (apps/web/styles.css): vora de tinta gruixuda, ombra dura
desplaçada, paleta groc/vermell/tinta/paper/verd. Escriu SVG editables (s'obren a
Illustrator) i PNG transparents de 1024 px per a EffectCraft, que no importa SVG.

Ús:  python3 -I docs/marketing/assets-src/make_assets.py   (des de l'arrel del repo)
"""
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
OUT = ROOT / "assets/reel01"
INK, YEL, RED, PAPER, GREEN, WHITE = "#0d0d0d", "#ffe234", "#ff4b4b", "#faf9f6", "#00c896", "#ffffff"
SW = 14          # gruix de vora en unitats de 512 (≈ 3 px a mida d'interfície)
SH = 18          # desplaçament de l'ombra dura


def svg(body: str, size: int = 512) -> str:
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {size} {size}" width="{size}" height="{size}">'
            f'<g stroke-linejoin="round" stroke-linecap="round">{body}</g></svg>')


def brut(shape: str, fill: str, extra: str = "") -> str:
    """Una forma amb ombra dura (la mateixa forma desplaçada, en tinta) i vora de tinta."""
    return (f'<g transform="translate({SH} {SH})">{shape.format(fill=INK, stroke=INK)}</g>'
            f'{shape.format(fill=fill, stroke=INK)}{extra}')


def rect(x, y, w, h, r=0) -> str:
    return f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{r}" fill="{{fill}}" stroke="{{stroke}}" stroke-width="{SW}"/>'


def write(folder: str, name: str, content: str) -> None:
    d = OUT / folder
    d.mkdir(parents=True, exist_ok=True)
    (d / f"{name}.svg").write_text(content)
    subprocess.run(["rsvg-convert", "-w", "1024", "-h", "1024", "-o", str(d / f"{name}.png"), str(d / f"{name}.svg")], check=True)


# ---------------------------------------------------------------- mascota
# El cos és la bafarada del logo (apps/web/brand/quinapp-symbol.svg) escalada de 64 a 512.
BUBBLE = "M45 30L397 30L397 340L434 377L360 451L291 382L45 382Z"
body = brut(f'<path d="{BUBBLE}" fill="{{fill}}" stroke="{{stroke}}" stroke-width="{SW}"/>', YEL)
write("mascota", "cos", svg(body))

EYE_X = (160, 282)
EYE_Y = 170
eyes = {
    "ulls-oberts": "".join(f'<circle cx="{x}" cy="{EYE_Y}" r="34" fill="{WHITE}" stroke="{INK}" stroke-width="{SW}"/>'
                           f'<circle cx="{x + 8}" cy="{EYE_Y + 6}" r="15" fill="{INK}"/>' for x in EYE_X),
    "ulls-tancats": "".join(f'<path d="M{x - 30} {EYE_Y}Q{x} {EYE_Y + 22} {x + 30} {EYE_Y}" fill="none" stroke="{INK}" stroke-width="{SW}"/>' for x in EYE_X),
    "ulls-contents": "".join(f'<path d="M{x - 30} {EYE_Y + 10}Q{x} {EYE_Y - 26} {x + 30} {EYE_Y + 10}" fill="none" stroke="{INK}" stroke-width="{SW}"/>' for x in EYE_X),
    "ulls-sorpresa": "".join(f'<circle cx="{x}" cy="{EYE_Y}" r="40" fill="{WHITE}" stroke="{INK}" stroke-width="{SW}"/>'
                             f'<circle cx="{x}" cy="{EYE_Y}" r="10" fill="{INK}"/>' for x in EYE_X),
}
for name, part in eyes.items():
    write("mascota", name, svg(part))

MX, MY = 221, 268
mouths = {
    "boca-somriure": f'<path d="M{MX - 52} {MY - 8}Q{MX} {MY + 46} {MX + 52} {MY - 8}Z" fill="{RED}" stroke="{INK}" stroke-width="{SW}"/>',
    "boca-cantant": f'<ellipse cx="{MX}" cy="{MY + 8}" rx="34" ry="44" fill="{RED}" stroke="{INK}" stroke-width="{SW}"/>',
    "boca-o": f'<circle cx="{MX}" cy="{MY + 4}" r="20" fill="{INK}"/>',
    "boca-plana": f'<path d="M{MX - 40} {MY}L{MX + 40} {MY}" stroke="{INK}" stroke-width="{SW}"/>',
}
for name, part in mouths.items():
    write("mascota", name, svg(part))

# Galtes i braços per celebrar (capes a part per animar-les).
write("mascota", "galtes", svg("".join(f'<ellipse cx="{x}" cy="232" rx="26" ry="15" fill="{RED}" opacity=".55"/>' for x in (112, 330))))
write("mascota", "brac-esquerre", svg(f'<path d="M60 230L-0 120" stroke="{INK}" stroke-width="{SW + 4}" fill="none" transform="translate(40 0)"/>'
                                       f'<circle cx="40" cy="120" r="24" fill="{WHITE}" stroke="{INK}" stroke-width="{SW}"/>'))
write("mascota", "brac-dret", svg(f'<path d="M397 230L470 120" stroke="{INK}" stroke-width="{SW + 4}" fill="none"/>'
                                   f'<circle cx="470" cy="120" r="24" fill="{WHITE}" stroke="{INK}" stroke-width="{SW}"/>'))
NOTE = f'<path d="M210 120L330 100L330 300" fill="none" stroke="{INK}" stroke-width="{SW + 6}"/><path d="M210 120L210 320" fill="none" stroke="{INK}" stroke-width="{SW + 6}"/>'
write("mascota", "nota", svg(brut('<ellipse cx="180" cy="330" rx="46" ry="34" transform="rotate(-20 180 330)" fill="{fill}" stroke="{stroke}" stroke-width="14"/>'
                                  '<ellipse cx="300" cy="310" rx="46" ry="34" transform="rotate(-20 300 310)" fill="{fill}" stroke="{stroke}" stroke-width="14"/>', GREEN, NOTE)))

# ---------------------------------------------------------------- icones
def grid(x, y, w, h, cols, rows, marked=()) -> str:
    cw, ch = w / cols, h / rows
    cells = []
    for r in range(rows):
        for c in range(cols):
            fill = GREEN if (r, c) in marked else WHITE
            cells.append(f'<rect x="{x + c * cw:.1f}" y="{y + r * ch:.1f}" width="{cw:.1f}" height="{ch:.1f}" fill="{fill}" stroke="{INK}" stroke-width="8"/>')
    return "".join(cells)


def qr(x, y, s) -> str:
    """QR decoratiu (no llegible): tres ulls i un patró fix."""
    m = s / 7
    eye = lambda ex, ey: (f'<rect x="{ex}" y="{ey}" width="{2 * m}" height="{2 * m}" fill="{INK}"/>'
                          f'<rect x="{ex + m * .5}" y="{ey + m * .5}" width="{m}" height="{m}" fill="{WHITE}"/>')
    dots = [(3, 0), (5, 3), (3, 3), (4, 4), (6, 5), (3, 5), (5, 6), (4, 2), (6, 3), (2, 4)]
    return (f'<rect x="{x}" y="{y}" width="{s}" height="{s}" fill="{WHITE}" stroke="{INK}" stroke-width="8"/>'
            + eye(x + m * .5, y + m * .5) + eye(x + s - m * 2.5, y + m * .5) + eye(x + m * .5, y + s - m * 2.5)
            + "".join(f'<rect x="{x + c * m * .95}" y="{y + r * m * .95}" width="{m * .8}" height="{m * .8}" fill="{INK}"/>' for c, r in dots))


ICONS = {
    # Llista de reproducció (genèric, sense el logo de Spotify).
    "playlist": brut('<circle cx="246" cy="246" r="190" fill="{fill}" stroke="{stroke}" stroke-width="14"/>', GREEN,
                     "".join(f'<path d="M{x} {246 + h}L{x} {246 - h}" stroke="{INK}" stroke-width="30"/>' for x, h in ((166, 50), (216, 95), (266, 70), (316, 35)))),
    "escriure": brut(rect(56, 120, 380, 260, 18), WHITE,
                     f'<path d="M110 200L330 200M110 260L280 260M110 320L230 320" stroke="{INK}" stroke-width="18"/>'
                     f'<rect x="250" y="300" width="22" height="46" fill="{RED}"/>'),
    "full-calcul": brut(rect(66, 66, 360, 360, 14), WHITE,
                        grid(66, 66, 360, 360, 4, 4) + f'<rect x="66" y="66" width="360" height="90" fill="{GREEN}" stroke="{INK}" stroke-width="8"/>'
                        f'<text x="246" y="128" font-family="Space Grotesk, Arial" font-weight="700" font-size="58" text-anchor="middle" fill="{INK}">CSV</text>'),
    "impressora": brut(rect(56, 170, 380, 190, 20), WHITE,
                       f'<rect x="136" y="70" width="220" height="110" fill="{YEL}" stroke="{INK}" stroke-width="{SW}"/>'
                       f'<rect x="126" y="300" width="240" height="150" fill="{WHITE}" stroke="{INK}" stroke-width="{SW}"/>'
                       f'<circle cx="380" cy="220" r="16" fill="{RED}"/>'),
    "carto-paper": brut(rect(76, 50, 340, 400, 10), WHITE, grid(106, 80, 280, 168, 5, 3) + qr(196, 290, 112)),
    "mobil": brut(rect(136, 40, 220, 420, 40), YEL,
                  grid(166, 120, 160, 210, 3, 4, marked={(0, 0), (1, 2), (2, 1), (3, 0)}) + f'<rect x="216" y="70" width="60" height="14" rx="7" fill="{INK}"/>'),
    "retolador": brut('<path d="M120 400L330 110L400 160L190 450Z" fill="{fill}" stroke="{stroke}" stroke-width="14"/>', RED,
                      f'<path d="M120 400L190 450L100 470Z" fill="{INK}"/>'),
    "qr": brut(rect(76, 76, 340, 340, 6), WHITE, qr(96, 96, 300)),
    "escaner": f'<path d="M70 150L70 70L150 70M342 70L422 70L422 150M422 342L422 422L342 422M150 422L70 422L70 342" fill="none" stroke="{INK}" stroke-width="26"/>'
               + qr(136, 136, 220) + f'<rect x="60" y="236" width="372" height="18" fill="{RED}" stroke="{INK}" stroke-width="6"/>',
    "check": brut('<circle cx="246" cy="246" r="190" fill="{fill}" stroke="{stroke}" stroke-width="14"/>', GREEN,
                  f'<path d="M150 252L220 322L350 180" fill="none" stroke="{INK}" stroke-width="40"/>'),
    "pum": brut('<path d="M256 30L300 170L440 120L350 240L470 330L320 330L310 470L240 350L120 450L160 310L30 260L170 220L110 90L230 170Z" fill="{fill}" stroke="{stroke}" stroke-width="14"/>', YEL),
    "lupa": brut('<circle cx="210" cy="210" r="140" fill="{fill}" stroke="{stroke}" stroke-width="14"/>', WHITE,
                 f'<path d="M310 310L440 440" stroke="{INK}" stroke-width="52"/><path d="M140 170Q170 130 220 130" fill="none" stroke="{INK}" stroke-width="16"/>'),
    "pin": brut(rect(46, 160, 400, 170, 12), WHITE,
                f'<text x="246" y="272" font-family="Space Grotesk, Arial" font-weight="700" font-size="92" letter-spacing="14" text-anchor="middle" fill="{INK}">4 8 9</text>'
                f'<rect x="395" y="200" width="14" height="90" fill="{RED}"/>'),
}
for name, body in ICONS.items():
    write("icones", name, svg(body))

# Confeti: peces soltes per al sistema de partícules.
for i, (fill, w, h) in enumerate([(RED, 120, 60), (YEL, 70, 130), (WHITE, 110, 70), (GREEN, 60, 110), (INK, 90, 50)]):
    write("confeti", f"peca-{i + 1}", svg(f'<rect x="{256 - w / 2}" y="{256 - h / 2}" width="{w}" height="{h}" fill="{fill}" stroke="{INK}" stroke-width="12"/>'))

print("fet:", sorted(str(p.relative_to(ROOT)) for p in OUT.glob("*/*.png")).__len__(), "PNG a", OUT)
