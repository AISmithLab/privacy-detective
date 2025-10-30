# Ace Privacy Detective

A modern web-based educational game inspired by Ace Attorney where players investigate design decisions to uncover privacy violations. Built with TypeScript, Vite, and modern web development practices.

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
```

## Development

### Modern Development Stack

- **Vite** - Fast build tool and dev server
- **TypeScript** - Type-safe JavaScript
- **ESLint** - Code linting and formatting
- **Modular Architecture** - Clean, maintainable code structure

### Project Structure

```
src/
├── game/
│   ├── core/           # Core game systems
│   │   ├── EventBus.ts     # Event system
│   │   ├── ScreenManager.ts # Screen management
│   │   └── BaseScreen.ts   # Base screen class
│   ├── screens/        # Game screens
│   │   └── LandingPage.ts  # Landing page
│   └── GameApp.ts      # Main game application
├── styles/
│   └── main.css        # Global styles
├── main.ts            # Application entry point
└── index.html         # HTML template
```

### Debugging

The development build includes helpful debugging tools:

```typescript
// Access game instance in browser console
window.game

// Check available screens
window.game.getScreenManager().getAvailableScreens()

// Check registered events
window.game.getEventBus().getEventNames()
```

### Adding New Features

1. **New Screens**: Create a new class extending `BaseScreen`
2. **Game Logic**: Add to the appropriate core system
3. **Events**: Use the EventBus for communication between components
4. **Styling**: Add styles to `main.css` or create component-specific stylesheets

## Game Features

- **Clean Landing Page** - Professional, engaging introduction
- **Modular Architecture** - Easy to extend and maintain
- **Type Safety** - Full TypeScript support
- **Hot Reload** - Instant updates during development
- **Modern UI** - Clean, responsive design

## Scripts

- `npm run dev` - Start development server with hot reload
- `npm run build` - Build optimized production bundle
- `npm run preview` - Preview production build locally
- `npm run lint` - Run ESLint for code quality
- `npm run type-check` - Run TypeScript type checking

## Configuration

- **Vite**: `vite.config.ts` - Build and dev server configuration
- **TypeScript**: `tsconfig.json` - TypeScript compiler options
- **ESLint**: `.eslintrc.cjs` - Code linting rules

## Deployment

The built files in the `dist/` directory can be deployed to any static hosting service:

- Vercel
- Netlify
- GitHub Pages
- AWS S3
- Any CDN

## Next Steps

This is a clean foundation ready for iterative development. Future features can include:

- Investigation gameplay mechanics
- Case data management
- Evidence collection system
- Scoring and progression
- Multiple case studies
- User authentication
- Save/load functionality

## Development Tips

1. Use TypeScript for better code quality and IDE support
2. Leverage the EventBus for loose coupling between components
3. Follow the modular architecture for easy testing and maintenance
4. Use the browser dev tools and console for debugging
5. Hot reload makes development fast and efficient