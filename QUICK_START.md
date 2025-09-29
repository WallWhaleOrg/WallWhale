# 🚀 WallWhale Quick Start Guide

Get WallWhale up and running in under 2 minutes with these simplified commands!

## 🎯 New User? Start Here!

### Option 1: One-Click Setup (Recommended for Beginners)
```bash
npm run init
```
This command will:
- ✅ Check your system automatically
- ✅ Create smart default configuration
- ✅ Set up SQLite database (no external dependencies)
- ✅ Build DepotDownloader if needed
- ✅ Get you ready to download in under 2 minutes!

### Option 2: Interactive Wizard
```bash
npm run wizard
```
Choose from guided setup options:
- 🚀 Quick setup (same as `npm run init`)
- 🛠️ Full setup wizard (advanced configuration)
- 🐳 Docker deployment setup
- 🔧 Just build DepotDownloader
- 📋 Check current setup

## 🏃‍♂️ Start Using WallWhale

After setup, start the server:
```bash
npm start
```

Check if everything is working:
```bash
npm run health
```

Monitor your server in real-time:
```bash
npm run status
```

## 🎮 Your First Download

1. **Start the server**:
   ```bash
   npm start
   ```

2. **Add your Steam account** (via web interface):
   - Open http://localhost:3000/admin
   - Add your Steam credentials

3. **Download a Workshop item**:
   ```bash
   curl -X POST http://localhost:3000/api/v1/downloads \
     -H "Content-Type: application/json" \
     -H "x-api-key: YOUR_API_KEY" \
     -d '{
       "urlOrId": "123456789",
       "accountName": "your_steam_account"
     }'
   ```

## 🔧 Development Mode

For development with live reload and enhanced logging:
```bash
npm run dev
```

Disable zipping and cleanup for faster development:
```bash
npm run dev:nozip-nocleanup
```

## 🐳 Production Deployment

Quick Docker setup:
```bash
npm run wizard
# Select "Docker deployment setup"

# Then start services:
npm run docker:up
```

## 🆘 Need Help?

- **Check system status**: `npm run check`
- **View real-time dashboard**: `npm run status`
- **Full documentation**: Check `/docs` endpoint when server is running
- **Troubleshooting**: See `SETUP.md` for detailed guides

## 🎉 That's It!

WallWhale is now ready to download Steam Workshop content with enterprise-grade features!

---

*Made easy with ❤️ by the WallWhale team*