# mazahir005.github.io

Academic portfolio of Mazahir Hussain Shah (Institute of Thermomechanics, Czech Academy of Sciences). Research: electrical machines, vibration mitigation of machine frames and housings, additively manufactured gyroid lattices, electrical machine control.

Live page: https://mazahir005.github.io/

## Files

- `index.html`: single-page portfolio (About, Research, Publications, Projects, CV, News, Contact). No external requests, no photo by choice.
- `assets/style.css`: styles, light and dark mode, responsive layout.
- `assets/script.js`: theme toggle, mobile menu, publication filter, scroll effects, hero animation (respects reduced motion).
- `assets/sims.js`: four interactive 3D simulations (cylinder shell modes, gyroid lattice, housing heat flow, switched reluctance motor). Loads the 3D library only when the section nears the viewport. Results use a blue-to-red rainbow colour map, and bodies rotate only when dragged. Colours use a blue-to-red rainbow map. Bodies rotate only when dragged.
- `assets/vendor/three.min.js`: three.js r160 (MIT licence) as a plain script, hosted locally so the page makes no third-party requests.
- `contact.vcf`: vCard 3.0 contact card, downloaded by the "Save contact" button.
- `.gitattributes`: keeps the vCard on CRLF line endings, as the vCard format expects.
- `.nojekyll`: tells GitHub Pages to serve the files as they are, without a Jekyll build.

## Updating

Publications and CV entries are plain HTML in `index.html`. Current career details are kept on LinkedIn, and the CV section links there.
