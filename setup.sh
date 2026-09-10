#!/bin/bash

# A2Z DSA Sheet - Setup Script
# This script helps you set up the Next.js project

echo "🚀 A2Z DSA Sheet - Setup Script"
echo "================================"
echo ""

# Check if Node.js is installed
if ! command -v node &> /dev/null; then
    echo "❌ Node.js is not installed. Please install Node.js first."
    echo "   Download from: https://nodejs.org/"
    exit 1
fi

echo "✅ Node.js version: $(node -v)"
echo "✅ npm version: $(npm -v)"
echo ""

# Install dependencies
echo "📦 Installing dependencies..."
npm install

if [ $? -ne 0 ]; then
    echo "❌ Failed to install dependencies"
    exit 1
fi

echo "✅ Dependencies installed successfully"
echo ""

# Check if .env.local exists
if [ ! -f .env.local ]; then
    echo "📝 Creating .env.local file..."
    cp .env.local.example .env.local
    echo "✅ .env.local created"
    echo ""
    echo "⚠️  IMPORTANT: You need to configure .env.local with your MongoDB credentials"
    echo "   1. Go to https://cloud.mongodb.com/"
    echo "   2. Create a cluster (free tier is fine)"
    echo "   3. Get your connection string"
    echo "   4. Edit .env.local and add your MONGODB_URI"
    echo "   5. Generate a JWT_SECRET using:"
    echo "      node -e \"console.log(require('crypto').randomBytes(64).toString('hex'))\""
    echo ""
else
    echo "✅ .env.local already exists"
    echo ""
fi

# Ask if user wants to run the dev server
read -p "🎯 Do you want to start the development server now? (y/n) " -n 1 -r
echo ""

if [[ $REPLY =~ ^[Yy]$ ]]; then
    echo ""
    echo "🚀 Starting development server..."
    echo "   Open http://localhost:3000 in your browser"
    echo ""
    npm run dev
else
    echo ""
    echo "✅ Setup complete!"
    echo ""
    echo "📚 Next steps:"
    echo "   1. Configure .env.local with your MongoDB credentials"
    echo "   2. Run: npm run dev"
    echo "   3. Open http://localhost:3000"
    echo ""
    echo "📖 For detailed instructions, see:"
    echo "   - README.md (full documentation)"
    echo "   - QUICKSTART.md (quick start guide)"
    echo "   - PROJECT_SUMMARY.md (project overview)"
    echo ""
fi
