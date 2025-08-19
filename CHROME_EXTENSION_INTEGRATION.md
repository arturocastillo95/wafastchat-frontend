# Chrome Extension Token Refresh Integration

## Overview

This frontend application provides a silent token refresh system specifically designed for Chrome extensions that need to refresh access tokens every 24 hours. The system leverages httpOnly cookies for secure refresh token storage and provides a dedicated route for silent authentication.

## How It Works

### 1. Initial Authentication
- User logs in through the main dashboard
- Backend issues:
  - **Access token** (short-lived, ~1 hour) - sent to extension
  - **Refresh token** (long-lived, ~24 hours) - stored as httpOnly cookie

### 2. Silent Token Refresh Process

When the Chrome extension needs a new access token:

1. **Extension opens silent tab**:
   ```javascript
   chrome.tabs.create({
     url: 'https://your-frontend-domain.com/?silent_refresh=true',
     active: false  // Background tab
   });
   ```

2. **Frontend detects silent refresh**:
   - URL parameter `silent_refresh=true` is detected
   - App renders `SilentRefreshPage` instead of normal login

3. **Automatic token refresh**:
   - Makes POST request to `/api/v1/auth/refresh`
   - httpOnly refresh cookie is automatically sent
   - New access token is received

4. **Token delivery**:
   - New token is sent to extension via `postMessage`
   - Page auto-closes after 2 seconds

### 3. Extension Integration Code

```javascript
// Chrome Extension Background Script
class TokenManager {
  async refreshToken() {
    return new Promise((resolve, reject) => {
      // Create silent refresh tab
      chrome.tabs.create({
        url: 'https://your-frontend-domain.com/?silent_refresh=true',
        active: false
      }, (tab) => {
        
        // Listen for messages from the refresh page
        const messageListener = (message, sender, sendResponse) => {
          if (sender.tab?.id !== tab.id) return;
          
          if (message.type === 'SILENT_REFRESH_SUCCESS') {
            // Store new token
            chrome.storage.local.set({
              accessToken: message.accessToken,
              tokenRefreshedAt: Date.now()
            });
            
            // Close tab and resolve
            chrome.tabs.remove(tab.id);
            chrome.runtime.onMessage.removeListener(messageListener);
            resolve(message.accessToken);
            
          } else if (message.type === 'SILENT_REFRESH_FAILED') {
            // Handle failure - user needs to log in again
            chrome.tabs.remove(tab.id);
            chrome.runtime.onMessage.removeListener(messageListener);
            reject(new Error(message.error));
          }
        };
        
        chrome.runtime.onMessage.addListener(messageListener);
        
        // Cleanup after timeout
        setTimeout(() => {
          chrome.tabs.remove(tab.id).catch(() => {});
          chrome.runtime.onMessage.removeListener(messageListener);
          reject(new Error('Silent refresh timeout'));
        }, 30000); // 30 second timeout
      });
    });
  }

  // Schedule automatic refresh
  scheduleTokenRefresh() {
    // Refresh every 23 hours (before 24h expiry)
    setInterval(async () => {
      try {
        await this.refreshToken();
        console.log('✅ Token refreshed automatically');
      } catch (error) {
        console.error('❌ Auto token refresh failed:', error);
        // Trigger user re-authentication
        this.handleAuthenticationRequired();
      }
    }, 23 * 60 * 60 * 1000); // 23 hours
  }
}
```

## API Endpoints

### Refresh Token Endpoint
```http
POST /api/v1/auth/refresh
Content-Type: application/json
Credentials: include

Response (Success):
{
  "access_token": "new_jwt_token_here",
  "token_type": "bearer",
  "expires_in": 3600
}

Response (Failure):
{
  "detail": "Refresh token expired"
}
```

## Frontend Routes

- **Main app**: `https://your-domain.com/` - Normal dashboard
- **Silent refresh**: `https://your-domain.com/?silent_refresh=true` - Dedicated refresh page

## Message Protocol

### Success Message
```javascript
{
  type: 'SILENT_REFRESH_SUCCESS',
  accessToken: 'new_jwt_token_here'
}
```

### Failure Message
```javascript
{
  type: 'SILENT_REFRESH_FAILED',
  error: 'Refresh token expired or invalid'
}
```

## Security Features

1. **HttpOnly cookies**: Refresh tokens can't be accessed by JavaScript
2. **Cross-origin protection**: Cookies only sent to same domain
3. **Auto-cleanup**: Failed refresh attempts close automatically
4. **No sensitive data logging**: Tokens are masked in console output

## Error Handling

### Common Scenarios

1. **Refresh token expired**: Extension receives `SILENT_REFRESH_FAILED`, user must log in again
2. **Network error**: Extension should retry with exponential backoff
3. **Page timeout**: Extension should treat as failure and prompt re-authentication

### Extension Error Recovery
```javascript
async refreshTokenWithRetry(maxRetries = 3) {
  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      return await this.refreshToken();
    } catch (error) {
      if (attempt === maxRetries) {
        // Final attempt failed - redirect to login
        chrome.tabs.create({
          url: 'https://your-frontend-domain.com/',
          active: true
        });
        throw error;
      }
      
      // Exponential backoff
      const delay = Math.pow(2, attempt) * 1000;
      await new Promise(resolve => setTimeout(resolve, delay));
    }
  }
}
```

## Testing

### Manual Testing
1. Open your dashboard and log in
2. Open browser console and run:
   ```javascript
   window.open('https://your-domain.com/?silent_refresh=true', '_blank');
   ```
3. Check console for refresh success/failure messages

### Extension Testing
Test the complete flow in your Chrome extension:
1. Initial login through dashboard
2. Wait for token to near expiry
3. Trigger silent refresh
4. Verify new token is received and stored

## Environment Configuration

Set these environment variables:

```bash
# Frontend .env
VITE_API_BASE_URL=https://your-api-domain.com
VITE_EXTENSION_ID=your-chrome-extension-id
```

## Deployment Notes

1. Ensure CORS is properly configured for your domain
2. HttpOnly cookies require HTTPS in production
3. Test cross-domain scenarios if frontend/backend are on different domains
4. Consider rate limiting on the refresh endpoint
