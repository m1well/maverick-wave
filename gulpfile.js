const gulp = require('gulp');
const fileinclude = require('gulp-file-include');
const sass = require('gulp-sass')(require('sass'));
const postcss = require('gulp-postcss');
const autoprefixer = require('autoprefixer');
// clean-css 4 is the last release gulp-clean-css pins, and it predates
// @container, @layer and @starting-style: it drops those blocks or eats their
// selectors without an error. cssnano runs in the postcss pass that is already
// here and understands them.
const cssnano = require('cssnano');
const terser = require('gulp-terser');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const rename = require('gulp-rename');
const { Transform } = require('stream');

// Paths
const paths = {
  root: '.',
  src: 'src',
  dist: 'dist',
  scss: 'src/scss/**/*.scss',
  // Not the glob: main-lean.scss is an entry for consumers, not a bundle
  scssEntries: ['src/scss/main.scss', 'src/scss/occasions.scss'],
  html: '*.html',
  decks: 'src/decks/*.html',
  examples: 'src/examples/*.html',
  js: ['src/js/main.js', 'src/js/occasions.js'],
  assets: 'src/assets/**/*',
};

// main -> maverick-wave.min.css, occasions -> maverick-wave-occasions.min.css
function bundleName(file) {
  const suffix = file.basename === 'main' ? '' : `-${file.basename}`;
  file.basename = `maverick-wave${suffix}.min`;
}

function convertDateFormat(dateStr) {
  // Use regex to match day, month, and year
  const regex = /(\d{2})\/(\d{2})\/(\d{4})/;
  // Replace with year-month-day format
  return dateStr.replace(regex, '$3-$2-$1');
}

// Process HTML files
gulp.task('html', function () {
  return (
    gulp
      .src([paths.html, paths.decks, paths.examples], { base: paths.root })
      .pipe(
        fileinclude({
          prefix: '@@',
          basepath: '@file',
        })
      )
      // The demo decks and example pages live in src/decks and src/examples
      // and are served from decks/ and examples/ next to the showcase that
      // embeds them
      .pipe(
        rename((file) => {
          file.dirname = file.dirname.replace(/^src[\\/]?/, '');
        })
      )
      .pipe(gulp.dest(paths.dist))
  );
});

// Process SCSS files
const buildCss = (target) => () =>
  gulp
    .src(paths.scssEntries)
    .pipe(sass().on('error', sass.logError))
    .pipe(postcss([autoprefixer(), cssnano()]))
    .pipe(rename(bundleName))
    .pipe(gulp.dest(target));
gulp.task('scss-build', buildCss(paths.dist));
gulp.task('scss-release', buildCss(paths.root));

// Copy JavaScript files
const buildJs = (target) => () =>
  gulp
    .src(paths.js)
    .pipe(terser())
    .pipe(rename(bundleName))
    .pipe(gulp.dest(target));
gulp.task('js-build', buildJs(paths.dist));
gulp.task('js-release', buildJs(paths.root));

// Copy assets
gulp.task('assets', function () {
  return gulp
    .src(paths.assets, { encoding: false })
    .pipe(gulp.dest(path.join(paths.dist)));
});

// Inject build info into HTML
gulp.task('inject-build-info', function () {
  // Get package.json data
  const packageJson = JSON.parse(fs.readFileSync('./package.json', 'utf8'));

  // The version alone missed every build between two releases: a browser kept
  // the script of the last release and a new component did nothing
  const hash = crypto.createHash('sha256');
  for (const file of [
    'maverick-wave.min.css',
    'maverick-wave.min.js',
    'maverick-wave-occasions.min.css',
    'maverick-wave-occasions.min.js',
    'showcase.css',
    'showcase.js',
  ]) {
    hash.update(fs.readFileSync(path.join(paths.dist, file)));
  }
  const assetHash = hash.digest('hex').slice(0, 10);

  // Create build info object
  const buildInfo = {
    name: packageJson.name,
    version: packageJson.version,
    buildDate: convertDateFormat(new Date().toLocaleDateString('en-DE')),
  };

  // Create a custom transform stream to inject build info
  const injectBuildInfo = new Transform({
    objectMode: true,
    transform(file, enc, cb) {
      if (file.isBuffer()) {
        const contents = file.contents
          .toString()
          .replaceAll('{{ASSET_HASH}}', assetHash)
          .replaceAll('{{VERSION}}', buildInfo.version)
          .replaceAll('{{LAST_BUILD_DATE}}', buildInfo.buildDate)
          .replaceAll('{{LAST_BUILD_YEAR}}', buildInfo.buildDate.slice(0, 4));

        file.contents = Buffer.from(contents);
      }

      cb(null, file);
    },
  });

  return gulp
    .src(path.join(paths.dist, '**/*.html'), { base: paths.dist })
    .pipe(injectBuildInfo)
    .pipe(gulp.dest(paths.dist));
});

// clean - remove dist only. The root maverick-wave.min.* files are committed
// release artifacts - deleting them here once shipped a broken npm package
// (4.22.0) because a plain build before publish wiped them.
gulp.task('clean', async function () {
  fs.rmSync(paths.dist, { recursive: true, force: true });
});

// Watch for changes
gulp.task('watch', function () {
  // The pages carry a hash of the built files, so they follow every rebuild
  gulp.watch(
    paths.scss,
    gulp.series('scss-build', 'html', 'inject-build-info')
  );
  gulp.watch('*.html', gulp.series('html', 'inject-build-info'));
  gulp.watch('src/partials/*.html', gulp.series('html', 'inject-build-info'));
  gulp.watch(
    [paths.decks, paths.examples],
    gulp.series('html', 'inject-build-info')
  );
  gulp.watch(paths.js, gulp.series('js-build', 'html', 'inject-build-info'));
  gulp.watch(paths.assets, gulp.series('assets', 'html', 'inject-build-info'));
});

// Build task
gulp.task(
  'build',
  gulp.series(
    gulp.parallel('scss-build', 'js-build', 'assets', 'html'),
    'inject-build-info'
  )
);

// Release task
gulp.task('release', gulp.series(gulp.parallel('scss-release', 'js-release')));

// Default task
gulp.task('default', gulp.series('build', 'watch'));
