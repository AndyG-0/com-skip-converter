#!/bin/bash
# Quick setup script for Docker development
# Usage: bash setup-docker.sh

set -e

echo "🐳 Setting up com-skip-converter Docker environment..."

# Create directories
mkdir -p input output logs

echo "✓ Created directories: input/, output/, logs/"

# Copy .env.example to .env if it doesn't exist
if [ ! -f .env ]; then
    cp .env.example .env
    echo "✓ Created .env from .env.example"
    echo "  ⚠️  Please review .env and customize settings as needed"
else
    echo "ℹ️  .env already exists (not overwriting)"
fi

echo ""
echo "✓ Setup complete!"
echo ""
echo "📖 Next steps:"
echo "  1. Review and customize .env settings"
echo "  2. Add .cut or .edl files to the input/ directory"
echo "  3. Run: docker-compose build"
echo "  4. Run: docker-compose up -d"
echo "  5. Check logs: docker-compose logs -f com-skip-converter"
echo ""
echo "📚 For detailed documentation, see DOCKER.md"
