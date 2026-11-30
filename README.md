# mazahir005.github.io

Academic portfolio of Mazahir Hussain Shah (Institute of Thermomechanics, Czech Academy of Sciences). Research: electrical machines, vibration mitigation of machine frames and housings, additively manufactured gyroid lattices, electrical machine control.

Live page: https://mazahir005.github.io/

## Files

- `index.html`: single-page portfolio (About, Research, Simulations, Publications, CV, Contact). It is generated, see Updating below. No external requests, no photo by choice.
- `assets/style.css`: styles, light and dark mode, responsive layout.
- `assets/script.js`: theme toggle, mobile menu, publication filter, contact form, scroll effects, hero animation (runs only while visible).
- `assets/sims.js`: four interactive 3D sketches (cylinder shell modes, gyroid lattice, housing heat flow, switched reluctance motor). They start paused, colours are normalised with a rainbow or viridis map, and the 3D library loads only when the section nears the viewport.
- `assets/vendor/three.min.js`: three.js r160 (MIT licence) as a plain script, hosted locally so the page makes no third-party requests.
- `assets/og-image.png`: 1200x630 image for link previews. `favicon.svg` and `apple-touch-icon.png` are the icons.
- `robots.txt`, `sitemap.xml`, `404.html`: search engine files and the not-found page.
- `contact.vcf`: vCard 3.0 contact card, downloaded by the "Save contact" button.
- `.gitattributes`: keeps the vCard on CRLF line endings, as the vCard format expects.
- `.nojekyll`: tells GitHub Pages to serve the files as they are, without a Jekyll build.

## Updating

Publications come from the Google Scholar and ResearchGate profiles. The CSS and JS links carry a `?v=` number that is raised on every change so browsers never mix an old stylesheet with a new page. Current career details are kept on LinkedIn, and the CV section links there.
