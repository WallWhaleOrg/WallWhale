# WallWhale

<img src="docs/images/banner.png" alt="WallWhale Banner" />

[![GitHub Stars](https://img.shields.io/github/stars/MIKTHATGUY/WallWhale?style=social)](https://github.com/MIKTHATGUY/WallWhale)
[![Issues](https://img.shields.io/github/issues/MIKTHATGUY/WallWhale)](https://github.com/MIKTHATGUY/WallWhale/issues)
[![License](https://img.shields.io/github/license/MIKTHATGUY/WallWhale)](LICENSE)
[![Node Version](https://img.shields.io/badge/node-%3E%3D18.0.0-brightgreen)](https://nodejs.org/)

**Enterprise Steam Workshop downloader** - Secure, scalable API server for downloading and hosting Steam Workshop content with multi-account support, audit logging, and production-ready monitoring.

## ⚠️ Important Notices

> [!WARNING]
> **🚧 Development Status: Active**
>
> This project is under active development with an evolving API surface. Core functionality and interfaces may undergo significant changes without prior notification. Please consider this when implementing integration solutions.

> [!IMPORTANT]
> **🔒 Legal Compliance**
>
> - **No Official Affiliation**: WallWhale is an independent project with no affiliation, endorsement, or official connection to Valve Corporation or Steam.
> - **Content Ownership**: This tool requires valid Steam credentials and will only download content legitimately owned by or accessible to the provided account.
> - **User Responsibility**: Users bear sole responsibility for ensuring their legal right to use provided credentials. Project maintainers assume no liability for credential misuse.

> [!WARNING]
> **🐳 Docker Support: Experimental**
>
> The current Docker implementation is in experimental status. While Docker is supported as a deployment target, functionality has not been fully validated in all environments. Production use is not recommended as it may result in container instability or data integrity issues.

## ⚡ Quick Start

> [!TIP]
> **New to WallWhale?** Start with the [QUICK_START.md](QUICK_START.md) guide for the complete beginner's experience!

Choose your path:

### 🚀 New User (2 minutes)
```bash
git clone https://github.com/MIKTHATGUY/WallWhale.git && cd WallWhale
npm install
npm run init  # One-click setup
npm start     # Start server
```

### 🛠️ Developer
```bash
git clone https://github.com/MIKTHATGUY/WallWhale.git && cd WallWhale
npm install
cp .env.example .env
npm run dev   # Development mode
```

### 🐳 Production (Docker)
```bash
git clone https://github.com/MIKTHATGUY/WallWhale.git && cd WallWhale
npm run wizard  # Select Docker setup
npm run docker:up
```

**Need more details?** → [QUICK_START.md](QUICK_START.md) | [SETUP.md](SETUP.md)

## ✨ Key Features

| Feature | Description |
|---------|-------------|
| 🔐 **Security** | JWT + API key auth, audit logging, rate limiting |
| ⚡ **Performance** | Concurrent downloads, intelligent queuing |
| 🎮 **Steam** | Multi-account support, automated authentication |
| 📊 **Monitoring** | Health checks, metrics, structured logging |
| 🐳 **Deployment** | Docker, auto-scaling, load balancing |
| 🔧 **Developer** | TypeScript, testing, modular architecture |

## 📚 Documentation

> [!INFO]
> **Complete Documentation**: Browse the full [`docs/`](docs/) folder for comprehensive guides on all WallWhale features and capabilities.

### 🚀 **[Quick Start](QUICK_START.md)** - Get running in 2 minutes
### 🏗️ **[Setup Guide](SETUP.md)** - Detailed installation & configuration
### 📖 **[API Docs](docs/API.md)** - Complete API reference
### 🛠️ **[Development](docs/DEVELOPMENT.md)** - Contributing guidelines

**All Documentation** → [`docs/`](docs/) folder

## 🛠️ Common Tasks

### Download Content
```bash
# Via API
curl -X POST http://localhost:3000/v1/downloads \
  -H "Authorization: Bearer YOUR_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"workshopId": "123456789", "steamAccount": "username"}'

# Via CLI (no server needed)
npm run cli download direct -i "123456789" -a "username"
```

### Check Status
```bash
# Health check
curl http://localhost:3000/health

# Monitor downloads
curl http://localhost:3000/v1/downloads \
  -H "Authorization: Bearer YOUR_API_KEY"
```

### File Hosting
```bash
# Host downloaded files
npm run cli download host -i "123456789" -p 8080 --password "secret"
```

## 🔧 Troubleshooting

> [!NOTE]
> **Need More Help?** Check the comprehensive [Troubleshooting Guide](docs/TROUBLESHOOTING.md) for detailed solutions to common issues.

### Common Issues

**🚨 Setup Problems**
- **Permission denied**: Run `chmod +x scripts/**/*.sh` on Linux/macOS
- **Port in use**: Change `PORT` in `.env` or stop conflicting service
- **Docker not found**: Install [Docker Desktop](https://docs.docker.com/get-docker/)

**🎮 Steam Issues**
- **Authentication fails**: Verify Steam credentials in `.env`
- **Steam Guard**: Ensure Steam Guard is properly configured
- **Account limitations**: Check Steam account restrictions

**💾 Database Issues**
- **SQLite errors**: Ensure `data/` directory exists and is writable
- **PostgreSQL connection**: Verify connection string in `.env`

### 🆘 Getting Help
1. **Check logs**: `npm run docker:logs` (Docker) or server console output
2. **Health endpoint**: Visit `http://localhost:3000/health`
3. **Environment check**: Run `npm run check`
4. **Full documentation**: See [TROUBLESHOOTING.md](docs/TROUBLESHOOTING.md)

> [!TIP]
> **Quick Health Check**: Use `npm run health` to verify your setup is working correctly!

## 🤝 Support & Contributing

- **🐛 Issues**: [GitHub Issues](https://github.com/MIKTHATGUY/WallWhale/issues)
- **📖 Docs**: Browse the [`docs/`](docs/) folder
- **🚀 Contributing**: See [CONTRIBUTING.md](docs/CONTRIBUTING.md)

## 📝 License

MIT License - see [LICENSE](LICENSE) file for details.

---

**Built with ❤️ for the Wallpaper Engine community** 🎮✨
