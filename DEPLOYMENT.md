# Deployment Guide

## Deploy Realtime Chat on Vercel

Vercel Functions support WebSockets in public beta. This app uses `upgradeWebSocket()` from `@vercel/functions`. MongoDB stores seven-day message history and short-lived presence records; each WebSocket checks MongoDB periodically for new messages and presence changes so separate function instances can coordinate without Redis.

1. Enable **Fluid Compute** in Vercel project settings if the project predates April 23, 2025.
2. Configure `MONGODB_URI` and `JWT_SECRET` in Vercel.
3. Redeploy. Production builds automatically use the Vercel WebSocket transport; no chat transport environment variable is required.
4. Test with two accounts. Check `/api/chat/realtime` through the browser WebSocket connection; the client reconnects when a function reaches its duration limit.

Admin visit details also record Vercel's IP-derived latitude and longitude. The network organization is looked up through IPinfo and cached with the visit records for up to 30 days. `IPINFO_TOKEN` is optional but recommended to use your own lookup quota; set it as a private Vercel environment variable. Organization lookup failures do not prevent visit tracking.

WebSockets are currently in public beta. Connections are capped by the function duration (300 seconds on Hobby; 800 seconds by default on Pro/Enterprise), so reconnects are normal. MongoDB is used for cross-instance presence and message delivery polling; this avoids a separate Redis service but adds periodic database reads. Chat history expires after seven days.

For local testing of Vercel's WebSocket route, use Vercel CLI 54.14.2 or newer with `npx vercel dev`, and provide `MONGODB_URI`, `JWT_SECRET`, and `NEXT_PUBLIC_CHAT_TRANSPORT=vercel`.

## Other Hosting

For a persistent Node host, `npm run build` followed by `npm start` starts the Next.js app and the local Socket.IO server together. Its presence is process-local, so run one instance unless you configure a shared Socket.IO adapter.

## 🌐 Deploy to Other Platforms

### Railway

1. Go to [railway.app](https://railway.app)
2. Create a new project
3. Deploy from GitHub
4. Add environment variables in Railway dashboard
5. Deploy!

### Render

1. Go to [render.com](https://render.com)
2. Create a new Web Service
3. Connect your GitHub repository
4. Configure:
   - Build Command: `npm run build`
   - Start Command: `npm start`
5. Add environment variables
6. Deploy!

### Fly.io

```bash
# Install Fly CLI
curl -L https://fly.io/install.sh | sh

# Login
fly auth login

# Launch app
fly launch

# Set secrets
fly secrets set MONGODB_URI="your-mongodb-uri"
fly secrets set JWT_SECRET="your-jwt-secret"

# Deploy
fly deploy
```

### AWS Amplify

1. Go to AWS Amplify Console
2. Create a new app
3. Connect your GitHub repository
4. Configure build settings:
   ```yaml
   version: 1
   frontend:
     phases:
       preBuild:
         commands:
           - npm ci
       build:
         commands:
           - npm run build
     artifacts:
       baseDirectory: .next
       files:
         - '**/*'
     cache:
       paths:
         - node_modules/**/*
   ```
5. Add environment variables
6. Deploy!

## 🗄️ MongoDB Atlas Setup

### Step 1: Create Account

1. Go to [MongoDB Atlas](https://cloud.mongodb.com/)
2. Sign up for free account
3. Verify your email

### Step 2: Create Cluster

1. Click "Build a Database"
2. Select **M0 FREE** tier
3. Choose cloud provider (AWS, GCP, or Azure)
4. Choose region (closest to you)
5. Click "Create Cluster"
6. Wait 2-3 minutes

### Step 3: Create Database User

1. Go to "Database Access" (left sidebar)
2. Click "Add New Database User"
3. Fill in:
   - **Username:** `a2zsheet_user`
   - **Password:** (generate strong password)
   - **Role:** Read and write to any database
4. Click "Add User"

### Step 4: Whitelist IP

1. Go to "Network Access" (left sidebar)
2. Click "Add IP Address"
3. For development:
   - Click "Allow Access from Anywhere" (0.0.0.0/0)
4. For production (Vercel):
   - Click "Add IP Address"
   - Add Vercel's IP ranges or use 0.0.0.0/0
5. Click "Confirm"

### Step 5: Get Connection String

1. Go to "Database" → "Connect"
2. Choose "Connect your application"
3. Copy connection string:
   ```
   mongodb+srv://a2zsheet_user:<password>@cluster0.xxxxx.mongodb.net/?retryWrites=true&w=majority
   ```
4. Replace `<password>` with your actual password
5. Add database name:
   ```
   mongodb+srv://a2zsheet_user:yourpassword@cluster0.xxxxx.mongodb.net/a2zsheet?retryWrites=true&w=majority
   ```

### Step 6: Test Connection

```bash
# Install MongoDB Compass or use mongosh
mongosh "mongodb+srv://a2zsheet_user:yourpassword@cluster0.xxxxx.mongodb.net/a2zsheet"
```

## 🔐 Environment Variables

### Required Variables

```env
# MongoDB Connection String
MONGODB_URI=mongodb+srv://username:password@cluster.mongodb.net/a2zsheet?retryWrites=true&w=majority

# JWT Secret (generate with: node -e "console.log(require('crypto').randomBytes(64).toString('hex'))")
JWT_SECRET=your-super-secret-jwt-key-change-this-in-production
```

### Optional Variables

```env
# GitHub Token (for higher rate limits)
GITHUB_TOKEN=your_github_token_here

# Node Environment
NODE_ENV=production
```

### Generate JWT Secret

```bash
node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"
```

Copy the output and use it as `JWT_SECRET`.

## 📊 Monitoring & Analytics

### Vercel Analytics

Vercel provides built-in analytics:
- Go to your project → Analytics
- View real-time metrics
- Track page views, performance, etc.

### MongoDB Atlas Monitoring

- Go to your cluster → Metrics
- View connection count
- Monitor query performance
- Track storage usage

### Error Tracking

Consider adding:
- [Sentry](https://sentry.io/) for error tracking
- [LogRocket](https://logrocket.com/) for session replay
- [PostHog](https://posthog.com/) for product analytics

## 🔄 CI/CD Pipeline

### GitHub Actions

Create `.github/workflows/deploy.yml`:

```yaml
name: Deploy to Vercel

on:
  push:
    branches: [main]
  pull_request:
    branches: [main]

jobs:
  deploy:
    runs-on: ubuntu-latest
    
    steps:
      - uses: actions/checkout@v3
      
      - name: Setup Node.js
        uses: actions/setup-node@v3
        with:
          node-version: '18'
          cache: 'npm'
      
      - name: Install dependencies
        run: npm ci
      
      - name: Run tests
        run: npm test
      
      - name: Build
        run: npm run build
      
      - name: Deploy to Vercel
        uses: amondnet/vercel-action@v20
        with:
          vercel-token: ${{ secrets.VERCEL_TOKEN }}
          vercel-org-id: ${{ secrets.VERCEL_ORG_ID }}
          vercel-project-id: ${{ secrets.VERCEL_PROJECT_ID }}
          github-token: ${{ secrets.GITHUB_TOKEN }}
```

## 🚨 Production Checklist

Before deploying to production:

### Security
- [ ] Change JWT_SECRET to a strong random string
- [ ] Restrict MongoDB IP whitelist (if possible)
- [ ] Enable HTTPS (automatic on Vercel)
- [ ] Add rate limiting to API routes
- [ ] Implement CORS properly
- [ ] Add input sanitization

### Performance
- [ ] Enable compression
- [ ] Optimize images
- [ ] Add caching headers
- [ ] Use CDN for static assets
- [ ] Minimize bundle size

### Monitoring
- [ ] Set up error tracking (Sentry)
- [ ] Configure logging
- [ ] Set up uptime monitoring
- [ ] Add analytics

### Database
- [ ] Create backups
- [ ] Set up monitoring alerts
- [ ] Optimize queries
- [ ] Add indexes

### Environment
- [ ] Set NODE_ENV=production
- [ ] Configure all environment variables
- [ ] Test all features in production
- [ ] Verify API endpoints

## 🐛 Troubleshooting Deployment

### Issue: "Cannot connect to MongoDB"

**Solution:**
1. Check MongoDB IP whitelist includes Vercel's IPs
2. Verify connection string is correct
3. Check MongoDB user permissions
4. Ensure cluster is not paused (free tier pauses after inactivity)

### Issue: "Module not found"

**Solution:**
```bash
# Clear cache and reinstall
rm -rf node_modules .next package-lock.json
npm install
npm run build
```

### Issue: "Environment variables not loading"

**Solution:**
1. Check variable names are correct (no spaces)
2. Restart the server after adding variables
3. In Vercel, redeploy after adding variables

### Issue: "Build failed"

**Solution:**
1. Check build logs in Vercel dashboard
2. Run `npm run build` locally to see errors
3. Check TypeScript errors
4. Verify all dependencies are in package.json

## 📈 Scaling

### Horizontal Scaling

Next.js on Vercel automatically scales:
- Serverless functions scale automatically
- No configuration needed
- Pay only for what you use

### Database Scaling

MongoDB Atlas:
- Start with M0 (free)
- Upgrade to M10+ for production
- Enable auto-scaling
- Add read replicas

### CDN

Vercel includes:
- Global CDN
- Edge network
- Automatic image optimization
- Brotli compression

## 💰 Cost Estimation

### Vercel (Free Tier)
- ✅ 100 GB bandwidth/month
- ✅ 100 serverless function executions/day
- ✅ Unlimited builds
- ✅ Free SSL

### MongoDB Atlas (Free Tier)
- ✅ 512 MB storage
- ✅ Shared RAM
- ✅ Shared vCPU
- ✅ Enough for development

### Production Costs (Estimated)
- Vercel Pro: $20/month (if needed)
- MongoDB M10: $57/month
- Total: ~$77/month for production

## 🎯 Post-Deployment

After successful deployment:

1. **Test all features**
   - Sign up
   - Sign in
   - Mark problems as solved
   - Check progress persistence

2. **Monitor performance**
   - Check page load times
   - Monitor API response times
   - Track error rates

3. **Set up alerts**
   - MongoDB alerts for high usage
   - Vercel alerts for errors
   - Uptime monitoring

4. **Share your app**
   - Update README with live URL
   - Share on social media
   - Submit to directories

---

**Need help?** Check the main README.md or open an issue on GitHub.
