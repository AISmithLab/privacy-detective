#!/bin/bash

echo "Setting up Ace Privacy Detective..."

# Check if Node.js is installed
if ! command -v node &> /dev/null; then
    echo "ERROR: Node.js is not installed. Please install Node.js first."
    echo "   Visit: https://nodejs.org/"
    exit 1
fi

# Check if npm is installed
if ! command -v npm &> /dev/null; then
    echo "ERROR: npm is not installed. Please install npm first."
    exit 1
fi

echo "SUCCESS: Node.js and npm are installed"

# Install dependencies
echo "Installing dependencies..."
npm install

if [ $? -eq 0 ]; then
    echo "SUCCESS: Dependencies installed successfully"
else
    echo "ERROR: Failed to install dependencies"
    exit 1
fi

# Run type check
echo "Running type check..."
npm run type-check

if [ $? -eq 0 ]; then
    echo "SUCCESS: TypeScript compilation successful"
else
    echo "WARNING: TypeScript compilation has warnings/errors"
fi

echo ""
echo "Setup complete! You can now run:"
echo "   npm run dev    - Start development server"
echo "   npm run build  - Build for production"
echo ""
echo "The development server will open automatically at http://localhost:3000"
echo "Use the browser console to access debugging tools (window.game)"
