# A2Z DSA Sheet - Next.js + MongoDB

A complete Next.js application with MongoDB backend for tracking your progress through Striver's A2Z DSA Sheet.

## 🚀 Features

- ✅ **Real Striver's A2Z DSA Sheet** - Fetches data from GitHub
- ✅ **MongoDB Backend** - Persistent user data and progress tracking
- ✅ **JWT Authentication** - Secure sign up/sign in with bcrypt password hashing
- ✅ **All 7 Platform Links** - YouTube, LeetCode, GFG, Coding Ninjas, Articles, Editorials, TUF+
- ✅ **Brand Icons** - Proper brand colors and icons for each platform
- ✅ **Progress Tracking** - Mark topics as done, real-time progress percentage
- ✅ **Search & Filter** - Find problems by name/topic, filter by difficulty
- ✅ **Responsive Design** - iOS glass morphism with white + blue color scheme
- ✅ **Server-Side Rendering** - Next.js App Router for optimal performance

## 📁 Project Structure

```
nextjs-app/
├── app/
│   ├── api/
│   │   ├── auth/
│   │   │   ├── signup/route.ts    # POST /api/auth/signup
│   │   │   ├── login/route.ts     # POST /api/auth/login
│   │   │   └── session/route.ts   # GET /api/auth/session
│   │   └── progress/
│   │       └── [userId]/route.ts  # GET/POST /api/progress/:userId
│   ├── components/
│   │   ├── AuthModal.tsx          # Sign up/sign in modal
│   │   ├── Dashboard.tsx          # Main dashboard with all links
│   │   └── LandingPage.tsx        # Landing page
│   ├── context/
│   │   └── AuthContext.tsx        # Auth state management
│   ├── lib/
│   │   ├── mongodb.ts             # MongoDB connection
│   │   └── auth.ts                # JWT utilities
│   ├── models/
│   │   ├── User.ts                # User model
│   │   └── Progress.ts            # Progress model
│   ├── services/
│   │   └── api.ts                 # API service layer
│   ├── types/
│   │   └── index.ts               # TypeScript types
│   ├── globals.css                # Global styles
│   ├── layout.tsx                 # Root layout
│   └── page.tsx                   # Home page
├── .env.local.example             # Environment variables template
├── .gitignore
├── next.config.js
├── package.json
├── postcss.config.js
├── tailwind.config.ts
└── tsconfig.json
```

## 🛠️ Setup Instructions

### 1. Install Dependencies

```bash
cd nextjs-app
npm install
```

### 2. Set Up MongoDB

1. Create a free MongoDB Atlas account at [https://cloud.mongodb.com/](https://cloud.mongodb.com/)
2. Create a new cluster (M0 free tier is sufficient)
3. Create a database user with read/write permissions
4. Get your connection string (should look like):
   ```
   mongodb+srv://<username>:<password>@cluster.mongodb.net/a2zsheet?retryWrites=true&w=majority
   ```

### 3. Configure Environment Variables

Copy the example file and fill in your values:

```bash
cp .env.local.example .env.local
```

Edit `.env.local`:

```env
# MongoDB Connection String
MONGODB_URI=mongodb+srv://username:password@cluster.mongodb.net/a2zsheet?retryWrites=true&w=majority

# JWT Secret (generate a strong random string)
JWT_SECRET=your-super-secret-jwt-key-change-this-in-production
```

**Generate a secure JWT secret:**
```bash
node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"
```

### 4. Run Development Server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

## 🚢 Deployment

### Deploy to Vercel (Recommended)

1. Push your code to GitHub
2. Go to [vercel.com](https://vercel.com) and import your repository
3. Add environment variables in Vercel dashboard:
   - `MONGODB_URI`
   - `JWT_SECRET`
4. Deploy!

### Deploy to Other Platforms

**Build the application:**
```bash
npm run build
```

**Start the production server:**
```bash
npm start
```

## 🔐 API Endpoints

### Authentication

**POST /api/auth/signup**
```json
{
  "name": "John Doe",
  "email": "john@example.com",
  "password": "securepassword"
}
```

Response:
```json
{
  "success": true,
  "user": {
    "id": "65f1a2b3c4d5e6f7g8h9i0j1",
    "name": "John Doe",
    "email": "john@example.com"
  },
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
}
```

**POST /api/auth/login**
```json
{
  "email": "john@example.com",
  "password": "securepassword"
}
```

**GET /api/auth/session**
Headers: `Authorization: Bearer <token>`

### Progress Tracking

**GET /api/progress/:userId**
Headers: `Authorization: Bearer <token>`

Response:
```json
{
  "success": true,
  "solvedMap": {
    "srinpttpt": true,
    "dttyps": true,
    "iflssttmnts": false
  }
}
```

**POST /api/progress/:userId**
Headers: `Authorization: Bearer <token>`

```json
{
  "solvedMap": {
    "srinpttpt": true,
    "dttyps": true,
    "iflssttmnts": true
  }
}
```

## 🎨 Tech Stack

- **Framework:** Next.js 14 (App Router)
- **Database:** MongoDB with Mongoose
- **Authentication:** JWT + bcrypt
- **Styling:** Tailwind CSS
- **Icons:** Lucide React + React Icons
- **Animations:** Framer Motion
- **Language:** TypeScript

## 📝 Database Schema

### User Model
```typescript
{
  name: String,
  email: String (unique),
  password: String (hashed),
  createdAt: Date
}
```

### Progress Model
```typescript
{
  userId: String (indexed),
  solvedMap: Map<String, Boolean>,
  updatedAt: Date
}
```

## 🔒 Security Features

- ✅ Password hashing with bcrypt (10 rounds)
- ✅ JWT tokens with 7-day expiration
- ✅ Protected API routes with token verification
- ✅ CORS protection
- ✅ Input validation
- ✅ MongoDB injection prevention (via Mongoose)

## 🌐 Data Source

The app fetches Striver's A2Z DSA Sheet from:
```
https://raw.githubusercontent.com/ms-amul/a2zsheet/refs/heads/main/a2z.json
```

## 📦 Scripts

```bash
npm run dev      # Start development server
npm run build    # Build for production
npm start        # Start production server
npm run lint     # Run ESLint
```

## 🤝 Contributing

1. Fork the repository
2. Create your feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

## 📄 License

MIT License - feel free to use this project for your own learning!

## 🙏 Credits

- **Striver's A2Z DSA Sheet** - [takeuforward.org](https://takeuforward.org/strivers-a2z-dsa-course-sheet-2/)
- **Original JSON Data** - [ms-amul/a2zsheet](https://github.com/ms-amul/a2zsheet)

## 🐛 Troubleshooting

### MongoDB Connection Issues

If you get connection errors:
1. Check your MongoDB URI in `.env.local`
2. Ensure your IP is whitelisted in MongoDB Atlas
3. Verify your database user has correct permissions

### JWT Token Issues

If authentication fails:
1. Ensure `JWT_SECRET` is set in `.env.local`
2. Clear browser localStorage
3. Sign in again

### Build Errors

If you encounter build errors:
```bash
rm -rf node_modules .next
npm install
npm run build
```

## 📞 Support

For issues and questions, please open an issue on GitHub.

---

Built with ❤️ for the DSA learning community
