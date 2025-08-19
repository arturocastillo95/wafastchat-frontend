# FastChat Dashboard

Modern React dashboard for managing WhatsApp licenses, billing, and real-time usage analytics. Built with React 19, Vite 7, Tailwind CSS, and Recharts.

## ✨ Features

### 🔐 Authentication & Security
- **Secure login/logout** with httpOnly refresh cookies and sessionStorage access tokens
- **Multi-tab token sync** via localStorage events (seamless experience across browser tabs)
- **Chrome extension integration** for token sharing and silent refresh workflows
- **Auto token refresh** via silent background processes

### 👤 User Management
- **Real user profiles** loaded from `GET /api/v1/users/me`
- **Profile data persistence** across sessions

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
- **App.jsx**: Main application with authentication, profile management, and routing
- **SilentRefreshPage**: Background token refresh with multi-tab synchronization
- **EditSubscriptionModal**: WhatsApp number management with license assignment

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
POST /api/v1/auth/login     // Login with credentials
POST /api/v1/auth/refresh   // Silent token refresh (httpOnly cookie)
POST /api/v1/auth/logout    // Clear session
```

### User Management
```javascript
GET /api/v1/users/me        // Current user profile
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

## 📁 Project Structure

```
src/
  App.jsx                     # Main application with auth & dashboard
  main.jsx                    # Vite/React bootstrap
  index.css                   # Global Tailwind styles
  components/
    InputField.jsx            # Reusable input with validation
    DashboardCard.jsx         # Card wrapper for dashboard sections
    SubscriptionItem.jsx      # License card with billing & edit
    EditSubscriptionModal.jsx # WhatsApp number management modal
  utils/
    auth.js                   # Token storage utilities
    portalCache.js            # Billing portal cache (5-min TTL)
    phone.js                  # Phone validation helpers
```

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
