import { GameApp } from './game/GameApp'
import './styles/main.css'

// Initialize the game
const app = new GameApp()
app.init()

    // Development helpers
    // Expose game instance for debugging
    ; (window as any).game = app

// Add development console
console.log('Ace Privacy Detective - Development Mode')
console.log('Use window.game to access the game instance')
