# Quick Start Guide

## 🚀 Get Started in 5 Minutes

### Step 1: Install Dependencies
```bash
cd nextjs-app
npm install
```

### Step 2: Set Up MongoDB Atlas

1. Go to [MongoDB Atlas](https://cloud.mongodb.com/)
2. Sign up / Log in
3. Click "Build a Database"
4. Select **M0 FREE** tier
5. Choose a cloud provider & region (closest to you)
6. Click "Create Cluster"
7. Wait for cluster to be ready (2-3 minutes)

### Step 3: Create Database User

1. In your cluster, go to "Database Access" (left sidebar)
2. Click "Add New Database User"
3. Fill in:
   - **Username:** `a2zsheet_user`
   - **Password:** (generate a strong password)
   - **Role:** Read and write to any database
4. Click "Add User"

### Step 4: Get Connection String

1. Go to "Database" → "Connect"
2. Choose "Connect your application"
3. Copy the connection string (looks like):
   ```
   mongodb+srv://a2zsheet_user:<password>@cluster0.xxxxx.mongodb.net/?retryWrites=true&w=majority
   ```
4. Replace `<password>` with your actual password
5. Add database name: `a2zsheet`
   ```
   mongodb+srv://a2zsheet_user:yourpassword@cluster0.xxxxx.mongodb.net/a2zsheet?retryWrites=true&w=majority
   ```

### Step 5: Whitelist IP Address

1. Go to "Network Access" (left sidebar)
2. Click "Add IP Address"
3. For development: Click "Allow Access from Anywhere" (0.0.0.0/0)
4. Click "Confirm"

### Step 6: Configure Environment Variables

```bash
cp .env.local.example .env.local
```

Edit `.env.local`:

```env
MONGODB_URI=mongodb+srv://a2zsheet_user:yourpassword@cluster0.xxxxx.mongodb.net/a2zsheet?retryWrites=true&w=majority

JWT_SECRET=your-super-secret-jwt-key
```

Generate a secure JWT secret:
```bash
node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"
```

Copy the output and paste it as `JWT_SECRET`

### Step 7: Run the App

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) 🎉

## ✅ Test the App

1. Click "Get Started" or "Sign In"
2. Create a new account
3. You should see the DSA sheet
4. Click the circle icon next to any problem to mark it as done
5. Refresh the page - your progress should be saved!

## 🚢 Deploy to Vercel

### Option 1: Vercel CLI

```bash
npm install -g vercel
vercel
```

Follow the prompts and add environment variables when asked.

### Option 2: Vercel Dashboard

1. Push code to GitHub
2. Go to [vercel.com](https://vercel.com)
3. Click "New Project"
4. Import your GitHub repository
5. Add environment variables:
   - `MONGODB_URI`
   - `JWT_SECRET`
6. Click "Deploy"

## 🐛 Common Issues

### Issue: "Cannot connect to MongoDB"

**Solution:**
- Check your IP is whitelisted in MongoDB Atlas
- Verify the connection string is correct
- Ensure password doesn't contain special characters (or URL-encode them)

### Issue: "Module not found"

**Solution:**
```bash
rm -rf node_modules package-lock.json
npm install
```

### Issue: "Port 3000 already in use"

**Solution:**
```bash
# Kill the process
lsof -ti:3000 | xargs kill -9

# Or use a different port
npm run dev -- -p 3001
```

## 📚 Next Steps

- Customize the UI in `app/globals.css`
- Add more features in `app/components/`
- Modify API routes in `app/api/`
- Update database models in `app/models/`

## 🎯 Features to Add

- [ ] Email verification
- [ ] Password reset
- [ ] Social login (Google, GitHub)
- [ ] Progress charts and analytics
- [ ] Export progress to PDF
- [ ] Share progress on social media
- [ ] Leaderboard
- [ ] Daily reminders

---

**Need help?** Check the main README.md or open an issue on GitHub.
