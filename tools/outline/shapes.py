"""Step 1 of the map: one clean shape for every country and territory, written to shapes.json for build.js.

python3 shapes.py <folder with the source files> . Needs shapely. Sources are listed in README.md.
"""
import json, sys
from pathlib import Path
from shapely import make_valid, set_precision, unary_union
from shapely.affinity import translate
from shapely.geometry import MultiPolygon, Polygon, box, shape, mapping

src = Path(sys.argv[1])
GRID = 1e-5   # degrees, about a metre

def code(p):
    return p['ISO_A2_EH'] if p['ISO_A2_EH'] != '-99' else p['ISO_A2'] if p['ISO_A2'] != '-99' else 'XK' if p['NAME'] == 'Kosovo' else '-' + p['NAME']

def polys(g):
    if g.geom_type == 'Polygon': return [g]
    return [p for part in getattr(g, 'geoms', []) for p in polys(part)]

def clean(g): return MultiPolygon(polys(make_valid(g)))

def read(name):
    # Some countries come in several parts, such as Georgia with South Ossetia.
    parts = {}
    for f in json.loads((src / name).read_text())['features']: parts.setdefault(code(f['properties']), []).append(clean(shape(f['geometry'])))
    return {c: clean(unary_union(g)) if len(g) > 1 else g[0] for c, g in parts.items()}

# The British view of the world's borders. It has Kosovo inside Serbia, so those two come from the standard file.
world = read('ne_10m_admin_0_countries_gbr.geojson')
standard = read('ne_10m_admin_0_countries.geojson')
world['RS'], world['XK'] = standard['RS'], standard['XK']
# Antarctica is only there for the globe. Its shape runs down to the pole along the date line; without those points it
# closes across the date line, as it does on a real globe. The dash means it is not a country.
antarctica = [[[x, y] for x, y in p.exterior.coords if y > -89.9 and abs(x) < 179.99] for p in polys(world.pop('AQ'))]
for gone in ('-Bir Tawil', '-Spratly Is.', '-Scarborough Reef'): world.pop(gone, None)
# Bases that would leave notches in an island's outline.
world['CY'] = clean(unary_union([world['CY'], world.pop('-Akrotiri'), world.pop('-Dhekelia')]))
world['CU'] = clean(unary_union([world['CU'], world.pop('-Guantanamo Bay USNB')]))

# Countries that cross the date line are joined up on one side of it, so no seam shows.
def east(g, seam):
    parts = [translate(p, 360) if p.bounds[2] <= 0 else p for p in polys(g)]
    return clean(unary_union(parts)) if seam else MultiPolygon(parts)
for c in ('RU', 'FJ'):
    near = [p for p in polys(world[c]) if p.bounds[2] >= 179.999 or p.bounds[0] <= -179.999]
    rest = [p for p in polys(world[c]) if p not in near]
    joined = polys(east(MultiPolygon(near), True))
    # The big mainland piece keeps its exact border points: only the seam itself is replaced.
    world[c] = MultiPolygon(polys(east(MultiPolygon(rest), False)) + joined)
for c in ('KI', 'NZ'): world[c] = east(world[c], False)
world['US'] = MultiPolygon([translate(p, -360) if p.bounds[0] > 0 else p for p in polys(world['US'])])

# The smallest countries are only a few points in Natural Earth, so they come from OpenStreetMap.
osm = {f['properties']['A3']: clean(shape(f['geometry'])) for f in json.loads((src / 'osm.geo.json').read_text())['features'] if f['properties'].get('A3')}
ISLANDS = dict(TV='TUV', MT='MLT', MV='MDV', MH='MHL', FM='FSM', PW='PLW', BB='BRB', GD='GRD', KN='KNA', AG='ATG', VC='VCT', LC='LCA',
               DM='DMA', ST='STP', SC='SYC', KM='COM', TO='TON', WS='WSM', MU='MUS', CV='CPV', BH='BHR')
for a2, a3 in ISLANDS.items(): world[a2] = osm[a3]
# Those with neighbours are replaced together with everything around them.
AROUND = dict(VA=('VAT', 'IT'), SM=('SMR', 'IT'), MC=('MCO', 'FR IT'), LI=('LIE', 'CH AT'), AD=('AND', 'FR ES'), SG=('SGP', 'MY ID'))
A3 = dict(IT='ITA', FR='FRA', CH='CHE', AT='AUT', ES='ESP', MY='MYS', ID='IDN')
for a2, (a3, near) in AROUND.items():
    x0, y0, x1, y1 = osm[a3].bounds
    m = max(x1 - x0, y1 - y0) * (3 if a2 in ('VA', 'MC') else 1.2)
    b = box(x0 - m, y0 - m, x1 + m, y1 + m)
    for n in near.split(): world[n] = clean(world[n].difference(b).union(osm[A3[n]].intersection(b)))
    world[a2] = osm[a3]

out = {}
for c, g in sorted(world.items()):
    g = clean(set_precision(g, GRID))
    out[c] = [[list(map(list, r.coords)) for r in (p.exterior, *p.interiors)] for p in sorted(polys(g), key=lambda p: -p.area)]
# Land that no country has on this map, such as Abyei and Bir Tawil, shows as holes. It is drawn as separate land,
# belonging to nobody. The one real hole is the Caspian Sea.
whole = unary_union([Polygon(p[0], p[1:]) for ps in out.values() for p in ps])
gaps = [Polygon(r) for p in polys(whole) for r in p.interiors]
out['-gaps'] = [[list(map(list, g.exterior.coords))] for g in gaps if 5e-4 < g.area < 10]
out['-antarctica'] = [[r + [r[0]] if r[0] != r[-1] else r] for r in sorted(antarctica, key=len, reverse=True) if len(r) > 3]
print([[round(v, 1) for v in p[0][0]] for p in out['-gaps']])
(src / 'shapes.json').write_text(json.dumps(out))
print(len(out), 'shapes', sum(len(r) for c in out.values() for p in c for r in p), 'points')
