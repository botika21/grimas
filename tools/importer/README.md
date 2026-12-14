# One-off content importer (grimascontrol.ro → /data)

These scripts were used once to migrate the content of the existing site
(https://www.grimascontrol.ro/) into the JSON files in `/data` and the images in `src/assets`.
They are kept for traceability and for a possible re-import. **They are not part of the website build.**

> ⚠️ Re-running `build_data.py` overwrites `data/products/*.json` (deleting products added in the CMS), `data/categories.json`,
> `data/industries.json` and `data/brands.json`. Manual edits to those files would be lost.
> `data/site.json`, `services.json`, `courses.json`, `downloads.json` and `case-studies.json`
> were written by hand and are not touched.

| Step | Command | Output |
|---|---|---|
| 1. Crawl (BFS, max 600 pages) | `python crawl.py <cache-dir>` | `<cache-dir>/*.html`, `_index.json` |
| 2. Targeted crawl (skips filter combinations) | `python crawl2.py <cache-dir>` | `_index2.json` |
| 3. Parse product/category pages | `python parse.py <cache-dir> parsed.json` | `parsed.json` |
| 4. Build data files | `python build_data.py parsed.json <project-root>` | `/data/*.json` + `build_extra.json` (image list, hero ids) |
| 5. Download images | `python download_images.py build_extra.json <project-root>` | `src/assets/**` |
| 6. Downscale large images (>1600 px) | `node shrink.mjs <project-root>` | in-place |

* `i18n_maps.py` holds the hand-made mapping tables: category tree + HU/EN names and intros,
  industries, brands (only where the original site provides evidence), product-name translation
  rules, and the 21 "featured" products with HU/EN texts and specs taken from the original pages.
* `fix_ro.py` (run after `build_data.py`): conservative diacritics fixer for Romanian fields (≈1,200 fixes applied; ambiguous words left for native review).
* Romanian text clean-up: cedilla → comma-below diacritics (ş→ș, ţ→ț) and a small dictionary of
  missing-diacritic fixes (`RO_WORDS`, `DESC_WORDS`).
* Nothing is invented: missing translations are stored as `"TODO"` and the site falls back to
  Romanian or to a neutral template (category + brand).
