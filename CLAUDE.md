# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

MaverickWave is a lightweight, modern CSS framework providing a grid system, 70 UI components, utility classes, and light/dark mode support. The repo also contains the showcase/documentation website bundled into the distribution.

## Commands

```bash
npm start          # Build + watch for changes (development)
npm run build      # Clean dist, then full build
npm run showcase   # Serve built dist on http://localhost:8888
npm run clean      # Remove dist/ (never touches the root release files)
npm run format     # Check formatting of SCSS, JS, JSON, HTML, MD (used by CI)
npm run format:fix # Format all files with Prettier
npm run verify     # Consistency checks between built CSS, markup and docs
npm run prepack    # Build minified maverick-wave.min.{css,js} in project root
                   # (runs automatically before npm pack / npm publish)
```

There are no test or lint scripts.

## Architecture

**Build pipeline** - `gulpfile.js` orchestrates everything: SCSS compilation (autoprefixed, minified), JS minification via Terser, HTML templating via `gulp-file-include`, asset copying, and build-info injection (`{{VERSION}}`, `{{LAST_BUILD_DATE}}`, `{{LAST_BUILD_YEAR}}` placeholders replaced in HTML at build time).

**SCSS layers** (`src/scss/`) follow an ITCSS-inspired structure:

- `abstracts/` - CSS custom properties, mixins, SCSS functions (color variant generation)
- `base/` - Reset, element defaults, typography
- `components/` - Self-contained component styles (70 files, one per component)
- `form-elements/` - Form input/select/checkbox-specific styles
- `layout/` - Grid, container, header/footer, section
- `utilities/` - Spacing, flex, display utility classes
- `main.scss` - Entry point using `@use`/`@forward` (not `@import`)

**Mobile-first** - The unprefixed block is the phone layout; `media-up($bp)` adds
to it. `media-down($bp)` only for rules that set what the base never sets, or
where the narrow layout costs more properties than the wide one.

**JavaScript** (`src/js/main.js`) - Everything except the occasions. All components auto-initialize on `DOMContentLoaded`. Includes: gallery and image sliders, theme toggle (persisted to localStorage, transitions suppressed during the flip), accordion, mobile nav, progress bar (IntersectionObserver), scroll spy, tabs (which also get their ARIA and arrow-key handling here), alerts/toasts, announcement close, modals (native `<dialog>`), app shell (sidebar, aside, remembered state), compare slider, range inputs, dropdowns, language switcher, checkbox lists, kanban board, calendar, portrait gallery, mosaic, lightbox, story reels.

**Occasions** - A second bundle, `src/scss/occasions.scss` and `src/js/occasions.js`, built to `maverick-wave-occasions.min.{css,js}`. The script picks today's occasion in the `<head>` and plays intro, particles and arrivals. Nothing of it belongs in `main.scss` or `main.js`.

**HTML showcase** (`*.html` + `src/partials/`) - One top-level page per section (`index.html`, `foundations.html`, `layout.html`, `components.html`, `forms.html`, `data-display.html`, `specials.html`), each pulling its partials from `src/partials/` with `@@include()`. Head, header and footer with the palette panel come from `site-head.html`, `site-top.html` and `site-bottom.html`; showcase-only CSS and JS live in `src/assets/showcase.css` and `showcase.js`. `npm run verify` checks that every link between the pages lands on an id.

## Naming Conventions

- **CSS classes**: `mw-` prefix for all framework classes (`.mw-btn`, `.mw-card`, `.mw-modal`)
- **State classes**: `.mw-active`, `.mw-selected`
- **CSS custom properties**: `--mw-` prefix (`--mw-primary-color`, `--mw-font-family-base`)
- **Theme control**: `--mw-internal-theme-mode` CSS var controls whether theme is switchable/fixed-light/fixed-dark; class `mw-theme-light` / `mw-theme-dark` on `<html>` pins a theme, without it the page follows the OS

## Code Formatting

Prettier is the single formatter. Config (`.prettierrc.json`): single quotes, 80-char print width, 2-space tabs, semicolons, trailing commas (ES5). Run `npm run format:fix` before committing.

## Commit Convention

Follows Conventional Commits: `feat:`, `fix:`, `release:`, etc.
