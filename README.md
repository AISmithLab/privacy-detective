# Ace Privacy Detective

A modern web-based educational game inspired by Ace Attorney where players investigate design decisions to uncover privacy violations.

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

# Deploy to vercel (make sure to run `npm run build` first)
vercel --prod
```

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
