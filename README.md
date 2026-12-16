# Privacy Detective

An educational game inspired by Ace Attorney where players investigate design decisions to uncover privacy violations.

## Quick Start

```bash
# Install dependencies
npm install

# Start development server
npm run dev

# Build for production
npm run build

# Preview production build
npm run preview

# Run tests
npm test
```

## Deployment

Pushing to `main` runs `.github/workflows/deploy.yml`, which tests, builds, and deploys the site to GitHub Pages at https://privacy-detective.aismithlab.com. The build copies `index.html` to `404.html` so that direct links such as `/faq` load the app.

The site is fully static and doesn't log gameplay. Google Analytics (`src/game/services/Analytics.ts`) loads only on the live site, and only after a visitor accepts the cookie banner. The earlier version that logged submissions to a Postgres database is kept on the `with-logging` branch.

## Development

### Development Stack

- **Vite** - Fast build tool and dev server
- **TypeScript** - Type-safe JavaScript
- **ESLint** - Code linting and formatting


## Configuration

- **Vite**: `vite.config.ts` - Build and dev server configuration
- **TypeScript**: `tsconfig.json` - TypeScript compiler options
- **ESLint**: `.eslintrc.cjs` - Code linting rules

## Debug Mode

When running in development mode (`npm run dev`), debug mode is automatically enabled. You can also enable it manually by adding `?debug=true` to the URL.

**Debug Mode Features:**
- Faster navigation: Click or press Space/Enter during character-by-character rendering to end the animation
