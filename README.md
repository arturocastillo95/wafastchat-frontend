# FastChat Dashboard

Modern React dashboard for managing WhatsApp licenses, billing, and real-time usage analytics. Built with React 19, Vite 7, Tailwind CSS, and Recharts.

## 🏗️ Recent Architecture Improvements (September 2025)

This project has been significantly refactored from a monolithic 1791-line `App.jsx` into a clean, modular architecture:

### **80% Code Reduction Achievement:**
- **Before**: 1791 lines in single file
- **After**: 334 lines in App.jsx + organized components
- **Benefit**: Better maintainability, easier debugging, improved team collaboration

### **Production-Ready Logging (September 2025):**
- **Debug Cleanup**: Removed verbose emoji-prefixed debug logs (🚀📊💾📡✅🗑️etc.)
- **Error Preservation**: Maintained essential error handling (`console.error`, `console.warn`)
- **Debug Tools**: Kept explicit debug functions (`debugCacheState`) for troubleshooting
- **Performance**: Cleaner console output and reduced logging overhead

### **Smart Caching System:**
- **Historical Data**: 24-hour cache for usage statistics from previous dates
- **Live Data**: 3-minute auto-refresh for today's usage activity only
- **Performance**: Reduced API calls by ~70% while maintaining real-time UX
- **Storage**: localStorage with UTC timezone handling
- **Cache Validation**: Multi-layer validation with automatic stale cache cleanup

## ✨ Features

### 🔐 Authentication & Security
- **Secure login/logout** with httpOnly refresh cookies and sessionStorage access tokens
- **Multi-tab token sync** via localStorage events (seamless experience across browser tabs)
- **Chrome extension integration** for token sharing and silent refresh workflows
- **Auto token refresh** via silent background processes

### 👤 User Management
- **Token-based registration** via `/complete-registration?token=<token>` links
- **Email verification required** before account activation
- **Real user profiles** loaded from `GET /api/v1/users/me`
- **Profile data persistence** across sessions
- **Secure password reset** workflow

### 📊 License & Subscription Management
- **Real-time license listing** with WhatsApp number associations
- **Smart billing portal integration** with 5-minute caching
- **Subscription status tracking** (active, expired, canceled)
- **Usage limits monitoring** (max vs used WhatsApp numbers)

### 📱 WhatsApp Number Management
- **Create new WhatsApp numbers** with automatic license linking
- **Safe number replacement** (unlink old → create new → link new)
- **Display name updates** without changing phone numbers
- **Premium license filtering** for active numbers

### 📈 Real-Time Usage Analytics
- **Live message statistics** from `GET /api/v1/whatsapp/{id}/stats/detailed?days=7`
- **7-day rolling charts** with UTC timezone alignment
- **Multi-number aggregation** across all active WhatsApp numbers
- **Interactive data visualization** with Recharts
- **🆕 Smart caching system**: 24h cache for historical data, 3min refresh for today
- **🆕 Reduced API calls**: ~70% fewer requests while maintaining real-time UX
- **🆕 Cache validation**: Automatic detection and cleanup of incomplete/stale cache data

### 🔧 Advanced Features
- **Intelligent caching** for billing portal URLs (5-minute TTL)
- **Graceful error handling** with user-friendly messages
- **Loading states** and skeleton screens
- **Responsive design** for desktop and mobile

## Prerequisites

- Node.js 18+ and npm
- FastChat backend server running

## 🚀 Quick Start

### Prerequisites
- Node.js 18+ and npm
- FastChat backend server running

### Environment Setup
Create `.env` file in the project root:
```bash
VITE_API_BASE_URL=http://localhost:8000
VITE_EXTENSION_ID=your-chrome-extension-id
```

### Installation & Development
```bash
npm install
npm run dev  # Runs on http://localhost:5173
```

### Production Build
```bash
npm run build
npm run preview
```

## 🏗️ Architecture

### Core Components
- **App.jsx** (334 lines): Routing, authentication flow, and multi-tab token sync
- **pages/DashboardPage.jsx**: Main dashboard with usage stats and subscription management
- **pages/LoginPage.jsx**: Authentication with Chrome extension integration
- **pages/RegisterPage.jsx**: User registration with validation
- **pages/SilentRefreshPage.jsx**: Background token refresh with multi-tab synchronization
- **components/UsageActivityChart.jsx**: 🆕 Dedicated usage statistics component with smart caching
- **components/EditSubscriptionModal.jsx**: WhatsApp number management with license assignment

### Business Logic Layer
- **utils/usageCache.js**: Smart caching for usage statistics (24h historical, 3min live) with cache validation
- **utils/subscriptionHelpers.js**: License-to-subscription data transformations
- **utils/auth.js**: Token management and storage
- **utils/portalCache.js**: Billing portal URL caching (5-min TTL)
- **data/mockData.js**: Initial data for new users

### State Management
- **Access Tokens**: `sessionStorage` with `localStorage` multi-tab sync
- **Refresh Tokens**: `httpOnly` cookies for security
- **User Profile**: React state with API caching
- **Usage Statistics**: Real-time aggregation with UTC timezone handling

### Authentication Flow
1. User logs in → receives access token (sessionStorage) + refresh cookie
2. Token expires → silent refresh via `POST /api/v1/auth/refresh`
3. Chrome extension integration for token sharing (optional)
4. Multi-tab sync via storage event listeners

### Multi-Tab Synchronization
```javascript
// Optimistic token adoption across tabs
window.addEventListener('storage', (e) => {
  if (e.key === 'access_token' && e.newValue && !getAccessToken()) {
    setAccessToken(e.newValue);
    window.location.reload();
  }
});
```

## 🔌 API Integration

### Authentication Endpoints
```javascript
POST /api/v1/auth/login                    // Login with credentials
POST /api/v1/auth/refresh                  // Silent token refresh (httpOnly cookie)  
POST /api/v1/auth/logout                   // Clear session
POST /api/v1/auth/validate-registration-token  // Validate registration token
POST /api/v1/auth/complete-registration    // Complete token-based registration
```

### User Management
```javascript
GET /api/v1/users/me        // Current user profile
```

### Token-Based Registration Flow
```javascript
// 1. Validate registration token from email link
POST /api/v1/auth/validate-registration-token
{
  "token": "registration-token-from-url"
}

// Response on success (200):
{
  "valid": true,
  "email": "user@example.com",
  "full_name": "John Doe", 
  "expires_in_days": 7
}

// 2. Complete registration with user data
POST /api/v1/auth/complete-registration
{
  "token": "registration-token-from-url",
  "full_name": "John Doe",
  "password": "securepassword123",
  "whatsapp_number": "+1234567890"
}
```

### License & Subscription Management
```javascript
GET /api/v1/licenses                           // User's licenses
POST /api/v1/licenses/{id}/customer-portal     // Billing portal URL
```

### WhatsApp Number Management
```javascript
// Create new WhatsApp number
POST /api/v1/whatsapp/
{
  "phone_number": "+1234567890",
  "display_name": "Business Name",
  "license_id": "license-uuid"  // Optional: auto-link to license
}

// Update existing WhatsApp number
PUT /api/v1/whatsapp/{id}
{
  "display_name": "Updated Name",
  "license_id": "new-license-uuid"
}

// Safely unlink license before reassignment
POST /api/v1/whatsapp/{id}/unlink-license
```

### Real-Time Usage Statistics
```javascript
// 7-day message statistics with UTC timezone
GET /api/v1/whatsapp/{whatsapp_id}/stats/detailed?days=7

// Response format:
{
  "stats": [
    {
      "date": "2024-01-15T00:00:00Z",  // UTC timestamp
      "messages_sent": 145,
      "messages_received": 89
    }
  ]
}
```

### Request Configuration
All API requests include:
```javascript
headers: {
  'Authorization': `Bearer ${accessToken}`,
  'Content-Type': 'application/json'
},
credentials: 'include'  // For httpOnly refresh cookies
```

## 💾 Smart Usage Caching System

**🆕 Intelligent Performance Optimization (September 2025)**

Our usage statistics now use a sophisticated caching strategy that dramatically reduces API calls while maintaining real-time user experience:

### **Cache Strategy:**
```javascript
// Historical data (yesterday and before): 24-hour cache
// Today's data: 3-minute refresh for real-time updates
const CACHE_DURATION = 24 * 60 * 60 * 1000; // 24 hours for historical data
const TODAY_REFRESH_INTERVAL = 3 * 60 * 1000; // 3 minutes for today's data
```

### **Implementation Details:**
- **Storage**: localStorage with UTC timezone handling  
- **Background Refresh**: Auto-refresh every 3 minutes for today's data
- **Cache Validation**: Multi-layer validation ensures data integrity
- **Day Transition**: Automatic cache invalidation on UTC day change
- **Performance**: ~70% reduction in API calls
- **UX**: Seamless real-time feel with cached historical context

### **Cache Management:**
```javascript
// From utils/usageCache.js
export const getCachedUsageData = () => { ... }    // Get cached data with validation
export const cacheUsageData = (data, todayOnly) => { ... }  // Store data with timestamps
export const clearUsageCache = () => { ... }       // Manual cache clearing
export const debugCacheState = () => { ... }       // Debug tool for troubleshooting
```

### **Cache Validation Features:**
- **Data Integrity**: Validates cache contains exactly 7 days of data
- **Date Range**: Ensures cache covers the correct 7-day rolling window
- **Day Transition**: Automatic cleanup when UTC day changes
- **Incomplete Data**: Detects and clears caches with missing days

## 📁 Project Structure

**🆕 Modular Architecture (Refactored September 2025)**

```
src/
├── App.jsx                        # 334 lines - Main routing & auth (80% smaller!)
├── main.jsx                       # Vite/React bootstrap  
├── index.css                      # Global Tailwind styles
├── pages/                         # 🆕 Page-level components
│   ├── RegisterPage.jsx           # Complete registration with validation
│   ├── LoginPage.jsx              # Authentication & Chrome extension integration
│   ├── ForgotPasswordPage.jsx     # Password reset functionality
│   ├── SilentRefreshPage.jsx      # Chrome extension silent refresh
│   └── DashboardPage.jsx          # Main dashboard with usage stats
├── components/                    # Reusable UI components
│   ├── InputField.jsx             # Input with validation
│   ├── DashboardCard.jsx          # Card wrapper for dashboard sections
│   ├── SubscriptionItem.jsx       # License card with billing & edit
│   ├── UsageActivityChart.jsx     # 🆕 Usage statistics with smart caching
│   └── EditSubscriptionModal.jsx  # WhatsApp number management
├── utils/                         # Business logic utilities
│   ├── auth.js                    # Token storage utilities
│   ├── portalCache.js             # Billing portal cache (5-min TTL)
│   ├── phone.js                   # Phone validation helpers
│   ├── subscriptionHelpers.js     # 🆕 License-to-subscription transforms
│   └── usageCache.js              # 🆕 Smart usage data caching with validation
└── data/                          # 🆕 Mock data and constants
    └── mockData.js                # Initial usage data for new users
```

### **Key Architectural Improvements:**
- **Separation of Concerns**: Each file has a single responsibility
- **Component Modularity**: Usage activity extracted to dedicated component
- **Page-based Organization**: Complex pages isolated into separate components
- **Utility Layer**: Reusable business logic extracted from components
- **Production Logging**: Clean console output with essential error handling
- **Data Layer**: Mock data and constants centralized
- **Import Optimization**: Clean dependency management

## 💾 Billing Portal Caching

- **Cache Duration**: 5 minutes in `localStorage`
- **Cache Key**: `billing_portal_url_license-{id}`
- **Auto-refresh**: Generates new portal URL when cache expires
- **Manual refresh**: Dashboard → Account Settings → Clear Cache

## 🛠️ Troubleshooting

### Authentication Issues
- **Login works but requests fail**: Verify backend CORS allows `credentials: 'include'`
- **Cookies not visible**: Ensure API and frontend use same host (localhost vs 127.0.0.1)
- **Multi-tab logout**: Check storage event synchronization is working

### API Integration
- **WhatsApp creation fails (400)**: Phone number may be linked to active license
- **Usage charts empty**: Verify WhatsApp numbers have active licenses
- **Timezone display wrong**: Check server returns UTC timestamps

### Development
- **React StrictMode duplicates**: Components may mount twice in dev mode
- **Token refresh loops**: Check hasAttemptedRef guards prevent duplicate calls

## 🧪 Tech Stack

- **Frontend**: React 19, Vite 7, Tailwind CSS 4
- **Charts**: Recharts with ResponsiveContainer
- **Linting**: ESLint 9 with modern configuration
- **Build**: Vite with `@tailwindcss/vite` plugin

---

For questions or follow-ups, see inline comments in `src/App.jsx` and utilities under `src/utils`.
