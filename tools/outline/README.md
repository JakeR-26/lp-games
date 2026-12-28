# The map behind Name the Country

`outline/world.json` is made in two steps from public map files. Put these in one folder outside the repo:

- `ne_10m_admin_0_countries.geojson` and `ne_10m_admin_0_countries_gbr.geojson` from
  https://github.com/nvkelso/natural-earth-vector/tree/master/geojson (public domain). The second is the British view of disputed borders.
- `osm.geo.json`: `map.geo.json` from the npm package `@geo-maps/countries-coastline-10m`, for the smallest countries.
  © OpenStreetMap contributors, under the Open Database Licence, so `world.json` is offered under that licence too.

Then, with `pip install shapely`:

    python3 tools/outline/shapes.py <folder>
    node tools/outline/build.js <folder>
    npm run build:offline
