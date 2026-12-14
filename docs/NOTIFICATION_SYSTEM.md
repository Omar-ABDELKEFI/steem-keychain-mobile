# Notification System Architecture

**Status**: Implemented
**Priority**: Low (Not Urgent)
**Last Updated**: January 8, 2026

This document outlines the notification system for Steem Keychain Mobile.

## Implementation Status

| Component          | Status     | Location                                              |
| ------------------ | ---------- | ----------------------------------------------------- |
| Backend Server     | ✅ Created | `/steem-keychain-notifications/`                      |
| Mobile Integration | ✅ Created | `src/services/notifications/`                         |
| Settings Screen    | ✅ Created | `src/screens/Settings/NotificationSettingsScreen.tsx` |
| Hook               | ✅ Created | `src/hooks/usePushNotifications.ts`                   |

---

## Quick Start

### 1. Deploy Backend

```bash
cd steem-keychain-notifications

# Install dependencies
npm install

# Create .env file
cp .env.example .env

# Run locally
npm run dev
```

### 2. Configure Mobile App

Set the backend URL via environment variable (`.env.development` / `.env.production` or EAS secrets):

```bash
EXPO_PUBLIC_NOTIFICATION_SERVER_URL=https://notifications.example.com
```

---

This document also analyzes the SDS API capabilities and notification architecture options.

---

## Table of Contents

1. [Current SDS API Analysis](#current-sds-api-analysis)
2. [Option 1: Hybrid Polling (Recommended)](#option-1-hybrid-polling-recommended)
3. [Option 2: WebSocket Request to SDS Owner](#option-2-websocket-request-to-sds-owner)
4. [Option 3: Direct Blockchain Streaming](#option-3-direct-blockchain-streaming)
5. [Option 4: Backend Notification Service](#option-4-backend-notification-service)
6. [Transfer Notifications Implementation](#transfer-notifications-implementation)
7. [Comparison Matrix](#comparison-matrix)
8. [Recommendation](#recommendation)

---

## Current SDS API Analysis

### Base URL

```
https://sds.steemworld.org
```

### Available Notification Types

The `notifications_api` module currently supports:

| Type      | Description                  | Stored Duration |
| --------- | ---------------------------- | --------------- |
| `vote`    | Votes on your posts/comments | 180 days        |
| `reply`   | Replies to your content      | 180 days        |
| `mention` | @mentions in posts/comments  | 180 days        |
| `follow`  | New followers                | 180 days        |
| `resteem` | Resteems of your posts       | 180 days        |

### Missing Notification Types

| Type                           | Status        | Workaround                |
| ------------------------------ | ------------- | ------------------------- |
| `transfer` (incoming/outgoing) | Not available | Use `transfers_api`       |
| `power_up` / `power_down`      | Not available | Use `account_history_api` |
| `delegation` (in/out)          | Not available | Use `delegations_api`     |
| `witness_vote`                 | Not available | Use `account_history_api` |

### Key Endpoints

#### Notifications API

```
GET /notifications_api/getUnreadCount/:account
GET /notifications_api/getUnreadSummary/:account
GET /notifications_api/getNotificationsByStatus/:account/:status/:limit?/:offset?
GET /notifications_api/getNotificationsByStatusType/:account/:status/:type/:limit?/:offset?
```

#### Transfers API

```
GET /transfers_api/getTransfersByTypeTo/:type/:to/:orderBy?/:orderDir?/:limit?/:offset?
GET /transfers_api/getTransfersByTypeFrom/:type/:from/:orderBy?/:orderDir?/:limit?/:offset?
```

#### Account History API

```
GET /account_history_api/getHistoryByOpTypesTime/:account/:opTypes/:fromTime-:toTime/:limit?/:offset?
```

### Limitations

1. **No Real-Time Support**: REST API only, no WebSocket/SSE
2. **No Transfer Notifications**: Must be manually polled
3. **No Push Integration**: No FCM/APNs hooks

---

## Option 1: Hybrid Polling (Recommended)

### Overview

Combine SDS API polling with local state comparison to detect new notifications. This approach is **battery-efficient**, **reliable**, and **works without SDS API changes**.

### Architecture

```
┌─────────────────────────────────────────────────────────────────────────┐
│                         HYBRID POLLING SYSTEM                          │
├─────────────────────────────────────────────────────────────────────────┤
│                                                                         │
│   ┌───────────────────────────────────────────────────────────────┐    │
│   │                    FOREGROUND (App Active)                     │    │
│   ├───────────────────────────────────────────────────────────────┤    │
│   │                                                                │    │
│   │   ┌─────────────┐    ┌─────────────┐    ┌─────────────┐       │    │
│   │   │ Social      │    │ Transfers   │    │ History     │       │    │
│   │   │ Polling     │    │ Polling     │    │ Polling     │       │    │
│   │   │ (60s)       │    │ (30s)       │    │ (5min)      │       │    │
│   │   └──────┬──────┘    └──────┬──────┘    └──────┬──────┘       │    │
│   │          │                  │                  │               │    │
│   │          └──────────────────┼──────────────────┘               │    │
│   │                             ▼                                  │    │
│   │                 ┌───────────────────────┐                      │    │
│   │                 │   State Comparator    │                      │    │
│   │                 │   (Detect New Items)  │                      │    │
│   │                 └───────────┬───────────┘                      │    │
│   │                             │                                  │    │
│   │          ┌──────────────────┼──────────────────┐               │    │
│   │          ▼                  ▼                  ▼               │    │
│   │   ┌──────────────┐  ┌──────────────┐  ┌──────────────┐        │    │
│   │   │ In-App Toast │  │ Badge Update │  │ Redux Store  │        │    │
│   │   └──────────────┘  └──────────────┘  └──────────────┘        │    │
│   │                                                                │    │
│   └───────────────────────────────────────────────────────────────┘    │
│                                                                         │
│   ┌───────────────────────────────────────────────────────────────┐    │
│   │                   BACKGROUND (App Inactive)                    │    │
│   ├───────────────────────────────────────────────────────────────┤    │
│   │                                                                │    │
│   │   ┌─────────────────────────────────────────────────────┐     │    │
│   │   │              Background Fetch (iOS/Android)          │     │    │
│   │   │              Interval: 15-30 minutes (OS controlled) │     │    │
│   │   └──────────────────────────┬──────────────────────────┘     │    │
│   │                              │                                 │    │
│   │                              ▼                                 │    │
│   │   ┌─────────────────────────────────────────────────────┐     │    │
│   │   │              Local Push Notification                 │     │    │
│   │   │              (expo-notifications)                    │     │    │
│   │   └─────────────────────────────────────────────────────┘     │    │
│   │                                                                │    │
│   └───────────────────────────────────────────────────────────────┘    │
│                                                                         │
└─────────────────────────────────────────────────────────────────────────┘
```

### Polling Intervals

| Data Type          | Interval    | Priority | Reason                 |
| ------------------ | ----------- | -------- | ---------------------- |
| Incoming Transfers | 30 seconds  | Critical | Financial transactions |
| Votes/Replies      | 60 seconds  | High     | Social engagement      |
| Mentions           | 60 seconds  | High     | May require action     |
| Follows/Resteems   | 120 seconds | Medium   | Informational          |
| Full History Sync  | 5 minutes   | Low      | Catch missed items     |

### Implementation Steps

#### Step 1: Create Polling Service

```typescript
// src/services/notifications/PollingService.ts

interface PollingConfig {
  account: string;
  intervals: {
    transfers: number; // 30000ms
    social: number; // 60000ms
    history: number; // 300000ms
  };
}

class NotificationPollingService {
  private timers: Map<string, NodeJS.Timeout> = new Map();
  private lastPollTimes: Map<string, number> = new Map();

  start(config: PollingConfig): void;
  stop(): void;
  pollNow(type: 'transfers' | 'social' | 'history'): Promise<void>;
}
```

#### Step 2: Create State Comparator

```typescript
// src/services/notifications/StateComparator.ts

interface NotificationState {
  lastTransferId: number;
  lastNotificationId: number;
  lastHistoryId: number;
  unreadCounts: {
    vote: number;
    reply: number;
    mention: number;
    follow: number;
    resteem: number;
    transfer: number;
  };
}

class NotificationStateComparator {
  // Compare current state with previous to find new items
  detectNewItems(previous: NotificationState, current: NotificationState): NewNotification[];

  // Persist state to AsyncStorage
  saveState(state: NotificationState): Promise<void>;

  // Load state from AsyncStorage
  loadState(): Promise<NotificationState>;
}
```

#### Step 3: Create Unified Notification Manager

```typescript
// src/services/notifications/NotificationManager.ts

class NotificationManager {
  private pollingService: NotificationPollingService;
  private stateComparator: NotificationStateComparator;

  // Start monitoring for an account
  startMonitoring(account: string): void;

  // Stop all monitoring
  stopMonitoring(): void;

  // Get all notifications (merged from all sources)
  getAllNotifications(limit?: number): Promise<UnifiedNotification[]>;

  // Mark notifications as read
  markAsRead(notificationIds: string[]): Promise<void>;

  // Get unread count
  getUnreadCount(): Promise<number>;
}
```

### Pros

| Advantage         | Description                                          |
| ----------------- | ---------------------------------------------------- |
| No API Changes    | Works with current SDS API                           |
| Battery Efficient | Configurable intervals, pauses when app backgrounded |
| Reliable          | No WebSocket connection issues                       |
| Offline Support   | Can queue and sync when online                       |
| Transfer Support  | Detects transfers via `transfers_api`                |

### Cons

| Disadvantage      | Description                                  |
| ----------------- | -------------------------------------------- |
| Not Instant       | 30-60 second delay for notifications         |
| Data Usage        | Periodic HTTP requests                       |
| Background Limits | iOS/Android limit background fetch frequency |

### Battery Optimization Strategies

1. **Exponential Backoff**: Increase intervals when no new data
2. **App State Aware**: Poll frequently when active, rarely when background
3. **Network Aware**: Pause polling on metered/low connectivity
4. **Batch Requests**: Combine multiple API calls when possible

```typescript
// Example: Adaptive polling interval
const getAdaptiveInterval = (baseInterval: number, consecutiveEmpty: number): number => {
  // Double interval for each consecutive empty poll, max 4x
  const multiplier = Math.min(Math.pow(2, consecutiveEmpty), 4);
  return baseInterval * multiplier;
};
```

---

## Option 2: WebSocket Request to SDS Owner

### Overview

Contact @steemchiller to request real-time notification support via WebSocket.

### Proposed WebSocket Specification

```typescript
// Proposed WebSocket API

// Connection
const ws = new WebSocket('wss://sds.steemworld.org/ws/notifications');

// Subscribe to account notifications
ws.send(
  JSON.stringify({
    action: 'subscribe',
    account: 'username',
    types: ['vote', 'reply', 'mention', 'follow', 'resteem', 'transfer'],
  }),
);

// Receive notifications in real-time
ws.onmessage = event => {
  const notification = JSON.parse(event.data);
  // {
  //   type: 'transfer',
  //   from: 'sender',
  //   to: 'username',
  //   amount: '10.000 STEEM',
  //   memo: 'Payment',
  //   timestamp: 1704729600
  // }
};
```

### Feature Request Template

```markdown
Subject: Feature Request - Real-Time Notification WebSocket for SDS API

Dear @steemchiller,

I am developing Steem Keychain Mobile and planning to integrate the SDS API
for the notification system. The current REST API is excellent for fetching
historical data, but for a mobile wallet application, real-time notifications
are essential for:

## Use Cases

1. **Transfer Alerts**: Users need immediate notification when receiving funds
2. **Security Monitoring**: Quick alerts for suspicious account activity
3. **Battery Efficiency**: WebSocket is more efficient than HTTP polling
4. **User Experience**: Instant feedback improves engagement

## Proposed Features

### 1. WebSocket Endpoint
```

wss://sds.steemworld.org/ws/notifications/:account

```

### 2. Transfer Notifications in notifications_api
Add new notification types:
- `transfer_in` - Incoming STEEM/SBD transfers
- `transfer_out` - Outgoing STEEM/SBD transfers
- `power_up` - Received power up
- `power_down_start` - Power down initiated
- `delegation_in` - Received delegation
- `delegation_out` - Delegated to someone

### 3. Server-Sent Events (SSE) Alternative
If WebSocket is complex, SSE could be a simpler alternative:
```

GET /notifications_api/stream/:account

```

## Benefits to Community

- All Steem apps (not just Keychain) would benefit
- Reduces API server load (fewer polling requests)
- Enables new use cases (real-time dashboards, alerts)

I would be happy to discuss implementation details, help with testing,
or contribute in any way. The SDS API has been invaluable for the Steem
ecosystem, and this addition would make it even more powerful.

Best regards,
[Your Name]
Steem Keychain Mobile Developer
```

### Pros

| Advantage               | Description                       |
| ----------------------- | --------------------------------- |
| True Real-Time          | Instant notifications (<1 second) |
| Battery Efficient       | Single persistent connection      |
| Reduced API Load        | No polling overhead               |
| Native Transfer Support | Would include transfers           |
| Community Benefit       | All Steem apps benefit            |

### Cons

| Disadvantage          | Description                         |
| --------------------- | ----------------------------------- |
| Depends on Owner      | Requires @steemchiller to implement |
| Timeline Unknown      | Could take weeks/months             |
| Connection Management | WebSocket reconnection logic needed |
| Mobile Challenges     | WebSocket in background is complex  |

### Implementation If Approved

```typescript
// src/services/notifications/WebSocketService.ts

class NotificationWebSocketService {
  private ws: WebSocket | null = null;
  private reconnectAttempts = 0;
  private maxReconnectAttempts = 5;

  connect(account: string): void {
    this.ws = new WebSocket(`wss://sds.steemworld.org/ws/notifications/${account}`);

    this.ws.onopen = () => {
      this.reconnectAttempts = 0;
      this.subscribe(['vote', 'reply', 'mention', 'follow', 'resteem', 'transfer']);
    };

    this.ws.onmessage = event => {
      const notification = JSON.parse(event.data);
      this.handleNotification(notification);
    };

    this.ws.onclose = () => {
      this.attemptReconnect(account);
    };
  }

  private attemptReconnect(account: string): void {
    if (this.reconnectAttempts < this.maxReconnectAttempts) {
      const delay = Math.pow(2, this.reconnectAttempts) * 1000;
      setTimeout(() => {
        this.reconnectAttempts++;
        this.connect(account);
      }, delay);
    }
  }
}
```

---

## Option 3: Direct Blockchain Streaming

### Overview

Connect directly to a Steem node and stream blockchain operations in real-time. This bypasses SDS entirely but is more resource-intensive.

### Architecture

```
┌─────────────────────────────────────────────────────────────────────────┐
│                    DIRECT BLOCKCHAIN STREAMING                          │
├─────────────────────────────────────────────────────────────────────────┤
│                                                                         │
│   ┌───────────────────┐         ┌───────────────────────────────────┐  │
│   │   Steem Node      │         │   React Native App                │  │
│   │   (WebSocket)     │◀───────▶│                                   │  │
│   │                   │         │   ┌───────────────────────────┐   │  │
│   │   api.steemit.com │         │   │  Operation Filter         │   │  │
│   │   api.steempro.com│         │   │  - transfer to user       │   │  │
│   │                   │         │   │  - vote on user's posts   │   │  │
│   └───────────────────┘         │   │  - comment (replies)      │   │  │
│                                 │   │  - custom_json (follows)  │   │  │
│                                 │   └─────────────┬─────────────┘   │  │
│                                 │                 │                 │  │
│                                 │                 ▼                 │  │
│                                 │   ┌───────────────────────────┐   │  │
│                                 │   │  Notification Generator   │   │  │
│                                 │   └───────────────────────────┘   │  │
│                                 │                                   │  │
│                                 └───────────────────────────────────┘  │
│                                                                         │
└─────────────────────────────────────────────────────────────────────────┘
```

### Implementation

```typescript
// src/services/notifications/BlockchainStreamService.ts

import {Client} from '@steempro/dsteem';

class BlockchainStreamService {
  private client: Client;
  private account: string;
  private isStreaming = false;

  constructor(nodeUrl: string = 'https://api.steemit.com') {
    this.client = new Client(nodeUrl);
  }

  async startStreaming(account: string): Promise<void> {
    this.account = account;
    this.isStreaming = true;

    try {
      for await (const block of this.client.blockchain.getBlockNumbers()) {
        if (!this.isStreaming) break;

        const ops = await this.client.blockchain.getOperations(block);
        this.processOperations(ops);
      }
    } catch (error) {
      console.error('Streaming error:', error);
      // Attempt reconnect
      if (this.isStreaming) {
        setTimeout(() => this.startStreaming(account), 5000);
      }
    }
  }

  private processOperations(ops: any[]): void {
    for (const op of ops) {
      switch (op[0]) {
        case 'transfer':
          if (op[1].to === this.account) {
            this.emitNotification({
              type: 'transfer_in',
              from: op[1].from,
              amount: op[1].amount,
              memo: op[1].memo,
            });
          }
          break;

        case 'vote':
          if (op[1].author === this.account) {
            this.emitNotification({
              type: 'vote',
              voter: op[1].voter,
              permlink: op[1].permlink,
              weight: op[1].weight,
            });
          }
          break;

        case 'comment':
          if (op[1].parent_author === this.account) {
            this.emitNotification({
              type: 'reply',
              author: op[1].author,
              permlink: op[1].permlink,
            });
          }
          break;

        // Add more operation types...
      }
    }
  }

  stopStreaming(): void {
    this.isStreaming = false;
  }
}
```

### Pros

| Advantage       | Description                              |
| --------------- | ---------------------------------------- |
| True Real-Time  | 3-second block time = 3 second max delay |
| No Dependencies | Direct node connection                   |
| Complete Data   | Access to all blockchain operations      |
| No SDS Required | Works independently                      |

### Cons

| Disadvantage      | Description                             |
| ----------------- | --------------------------------------- |
| High Bandwidth    | Must process ALL blockchain operations  |
| Battery Drain     | Constant data processing                |
| Background Issues | Cannot run when app backgrounded        |
| Complexity        | Must handle reconnection, missed blocks |
| No History        | Only sees live operations               |

### When to Use

- Development/Testing only
- Desktop apps where battery isn't a concern
- Real-time dashboards
- NOT recommended for mobile production

---

## Option 4: Backend Notification Service

### Overview

Deploy a dedicated backend service that monitors the blockchain and sends push notifications via the Expo Push API (or APNs/FCM).

### Architecture

```
┌─────────────────────────────────────────────────────────────────────────────────┐
│                        BACKEND NOTIFICATION SERVICE                              │
├─────────────────────────────────────────────────────────────────────────────────┤
│                                                                                  │
│   ┌─────────────────────────────────────────────────────────────────────────┐   │
│   │                         BACKEND SERVER                                   │   │
│   │                         (Node.js Service)                                │   │
│   │                                                                          │   │
│   │   ┌─────────────┐    ┌─────────────────┐    ┌─────────────────────┐    │   │
│   │   │ SDS Poller  │───▶│ Notification    │───▶│ Expo Push Sender    │    │   │
│   │   │ (every 10s) │    │ Processor       │    │                     │    │   │
│   │   └─────────────┘    └─────────────────┘    └──────────┬──────────┘    │   │
│   │                                                         │               │   │
│   │   ┌─────────────────────────────────────────────────────┼─────────────┐│   │
│   │   │                    Redis / Database                 │             ││   │
│   │   │  - Registered devices per account                   │             ││   │
│   │   │  - Last notification timestamps                     ▼             ││   │
│   │   │  - Notification preferences                   ┌──────────┐       ││   │
│   │   └───────────────────────────────────────────────│ Expo     │───────┘│   │
│   │                                                    │ Push API │        │   │
│   └────────────────────────────────────────────────────┴──────────┴────────┘   │
│                                                              │                  │
│                                                              │                  │
│   ┌──────────────────────────────────────────────────────────┼──────────────┐  │
│   │                         MOBILE APP                       │              │  │
│   │                                                          ▼              │  │
│   │   ┌───────────────┐    ┌─────────────────┐    ┌─────────────────┐      │  │
│   │   │ Expo Receiver │───▶│ Notification    │───▶│ Local Display   │      │  │
│   │   │               │    │ Handler         │    │ (Push / In-App) │      │  │
│   │   └───────────────┘    └─────────────────┘    └─────────────────┘      │  │
│   │                                                                         │  │
│   │   ┌───────────────┐    ┌─────────────────┐                             │  │
│   │   │ Device        │───▶│ Backend API     │  (Register device token)    │  │
│   │   │ Registration  │    │                 │                             │  │
│   │   └───────────────┘    └─────────────────┘                             │  │
│   │                                                                         │  │
│   └─────────────────────────────────────────────────────────────────────────┘  │
│                                                                                  │
└──────────────────────────────────────────────────────────────────────────────────┘
```

### Backend Service Implementation

```typescript
// backend/src/services/NotificationService.ts

import axios from 'axios';

const SDS_BASE = 'https://sds.steemworld.org';
const EXPO_PUSH_URL = 'https://exp.host/--/api/v2/push/send';

interface RegisteredDevice {
  accountName: string;
  expoPushToken: string;
  platform: 'ios' | 'android';
  preferences: NotificationPreferences;
}

interface NotificationPreferences {
  transfers: boolean;
  votes: boolean;
  replies: boolean;
  mentions: boolean;
  follows: boolean;
  minTransferAmount: number; // Only notify for transfers >= this amount
}

class NotificationService {
  private lastPollTimes: Map<string, number> = new Map();

  async pollAndNotify(): Promise<void> {
    const accounts = await this.getRegisteredAccounts();

    for (const account of accounts) {
      await this.checkAccountNotifications(account);
    }
  }

  private async checkAccountNotifications(accountName: string): Promise<void> {
    const lastPoll = this.lastPollTimes.get(accountName) || Date.now() - 60000;

    // Check social notifications
    const notifications = await this.fetchNewNotifications(accountName, lastPoll);

    // Check transfers
    const transfers = await this.fetchNewTransfers(accountName, lastPoll);

    // Send Expo push notification for each new item
    for (const notification of [...notifications, ...transfers]) {
      await this.sendPushNotification(accountName, notification);
    }

    this.lastPollTimes.set(accountName, Date.now());
  }

  private async sendPushNotification(accountName: string, notification: any): Promise<void> {
    const devices = await this.getDevicesForAccount(accountName);

    const message = this.formatNotificationMessage(notification);

    for (const device of devices) {
      await axios.post(EXPO_PUSH_URL, {
        to: device.expoPushToken,
        sound: 'default',
        priority: 'high',
        channelId: 'steem-keychain-notifications',
        title: message.title,
        body: message.body,
        data: {
          type: notification.type,
          payload: notification,
        },
      });
    }
  }

  private formatNotificationMessage(notification: any): {title: string; body: string} {
    switch (notification.type) {
      case 'transfer_in':
        return {
          title: 'Transfer Received',
          body: `${notification.from} sent you ${notification.amount}`,
        };
      case 'vote':
        return {
          title: 'New Vote',
          body: `${notification.account} voted on your post`,
        };
      case 'reply':
        return {
          title: 'New Reply',
          body: `${notification.account} replied to you`,
        };
      case 'mention':
        return {
          title: 'You were mentioned',
          body: `${notification.account} mentioned you in a post`,
        };
      case 'follow':
        return {
          title: 'New Follower',
          body: `${notification.account} is now following you`,
        };
      default:
        return {
          title: 'New Notification',
          body: 'You have a new notification',
        };
    }
  }
}
```

### Pros

| Advantage            | Description                               |
| -------------------- | ----------------------------------------- |
| True Background Push | Works when app is completely closed       |
| Battery Optimal      | Phone only wakes for actual notifications |
| Reliable Delivery    | Expo Push Service handles retry logic     |
| Customizable         | Full control over notification logic      |
| Cross-Platform       | One backend serves iOS and Android        |

### Cons

| Disadvantage         | Description                        |
| -------------------- | ---------------------------------- |
| Server Required      | Must deploy and maintain backend   |
| Hosting Costs        | Requires always-on backend hosting |
| Privacy Concerns     | User tokens stored on server       |
| Complexity           | More moving parts to maintain      |
| Account Registration | Users must opt-in and register     |

### Deployment Options

| Platform              | Pros                            | Cons                |
| --------------------- | ------------------------------- | ------------------- |
| **Serverless / Edge** | Scales automatically            | Cold starts         |
| **Container Host**    | Simple Node.js deployment       | Ongoing server cost |
| **Self-Hosted VPS**   | Full control over polling state | Manual maintenance  |

---

## Transfer Notifications Implementation

Since transfers are NOT in the SDS notifications_api, here's how to implement them:

### Notification Types to Add

| Type               | Icon                        | Description           | Priority |
| ------------------ | --------------------------- | --------------------- | -------- |
| `transfer_in`      | `arrow-down-circle-outline` | Received STEEM/SBD    | High     |
| `transfer_out`     | `arrow-up-circle-outline`   | Sent STEEM/SBD        | Medium   |
| `power_up_in`      | `trending-up-outline`       | Received power up     | Medium   |
| `power_up_out`     | `trending-up-outline`       | Powered up to someone | Low      |
| `power_down`       | `trending-down-outline`     | Power down started    | High     |
| `delegation_in`    | `git-branch-outline`        | Received delegation   | Medium   |
| `delegation_out`   | `git-branch-outline`        | Gave delegation       | Low      |
| `savings_deposit`  | `wallet-outline`            | Deposited to savings  | Low      |
| `savings_withdraw` | `wallet-outline`            | Withdrew from savings | Medium   |

### Fetching Transfers from SDS

```typescript
// src/api/sds/transfers.api.ts

const SDS_BASE = 'https://sds.steemworld.org';

interface TransferRow {
  time: number;
  from: string;
  to: string;
  amount: number;
  unit: 'STEEM' | 'SBD';
  memo: string;
}

export const fetchIncomingTransfers = async (
  account: string,
  limit: number = 20,
): Promise<TransferRow[]> => {
  const response = await fetch(
    `${SDS_BASE}/transfers_api/getTransfersByTypeTo/transfer/${account}/time/desc/${limit}`,
  );
  const data = await response.json();

  if (data.code !== 0) {
    throw new Error('Failed to fetch transfers');
  }

  return parseTransferRows(data.result);
};

export const fetchOutgoingTransfers = async (
  account: string,
  limit: number = 20,
): Promise<TransferRow[]> => {
  const response = await fetch(
    `${SDS_BASE}/transfers_api/getTransfersByTypeFrom/transfer/${account}/time/desc/${limit}`,
  );
  const data = await response.json();

  if (data.code !== 0) {
    throw new Error('Failed to fetch transfers');
  }

  return parseTransferRows(data.result);
};

const parseTransferRows = (result: any): TransferRow[] => {
  const {cols, rows} = result;

  return rows.map((row: any[]) => ({
    time: row[cols.time],
    from: row[cols.from],
    to: row[cols.to],
    amount: row[cols.amount],
    unit: row[cols.unit],
    memo: row[cols.memo],
  }));
};
```

### Unified Notification Interface

```typescript
// src/interfaces/notification.interface.ts

export type NotificationType =
  | 'vote'
  | 'reply'
  | 'mention'
  | 'follow'
  | 'resteem'
  | 'transfer_in'
  | 'transfer_out'
  | 'power_up'
  | 'power_down'
  | 'delegation_in'
  | 'delegation_out';

export interface UnifiedNotification {
  id: string;
  type: NotificationType;
  timestamp: number;
  isRead: boolean;
  account: string; // Account that triggered the notification

  // Social notification fields
  author?: string;
  permlink?: string;
  linkDepth?: number; // 0 = post, 1+ = comment
  votedRshares?: number;

  // Transfer notification fields
  amount?: string; // "10.000 STEEM"
  memo?: string;

  // Delegation fields
  vestingShares?: string; // "1000.000000 VESTS"
}

export interface NotificationGroup {
  date: string; // "Today", "Yesterday", "Jan 5, 2026"
  notifications: UnifiedNotification[];
}
```

---

## Comparison Matrix

| Feature                 | Hybrid Polling | WebSocket (SDS) | Blockchain Stream | Backend Service |
| ----------------------- | -------------- | --------------- | ----------------- | --------------- |
| **Real-time**           | ~30-60s delay  | <1s             | ~3s               | <10s            |
| **Battery Impact**      | Low            | Low             | High              | Minimal         |
| **Background Support**  | Limited        | Limited         | None              | Full            |
| **SDS Dependency**      | Yes            | Yes (new API)   | No                | Optional        |
| **Server Required**     | No             | No              | No                | Yes             |
| **Implementation Time** | 1-2 weeks      | Depends on SDS  | 1 week            | 2-3 weeks       |
| **Maintenance**         | Low            | Low             | Medium            | High            |
| **Transfer Support**    | Yes (manual)   | Yes (if added)  | Yes               | Yes             |
| **Offline History**     | Yes            | Limited         | No                | Yes             |
| **Cost**                | Free           | Free            | Free              | $5-50/month     |

---

## Recommendation

### Phase 1: Immediate (Weeks 1-2)

**Implement Hybrid Polling**

This is the pragmatic choice:

- Works with existing SDS API
- No external dependencies
- Includes transfer detection
- Good enough for MVP (30-60 second delay is acceptable)

### Phase 2: Short-term (Weeks 3-4)

**Contact @steemchiller**

Send the feature request for:

- WebSocket support
- Transfer notifications in notifications_api

Even if not implemented immediately, it plants the seed.

### Phase 3: Medium-term (Month 2-3)

**Evaluate Backend Service**

If user base grows and real-time is critical:

- Deploy a standalone Node.js push notification backend
- Implement Expo Push API notifications
- Full background notification support

### Decision Flow

```
Start
  │
  ▼
Is real-time (<5s) critical?
  │
  ├─ NO ──▶ Use Hybrid Polling (Option 1)
  │           ✓ Simple
  │           ✓ Works today
  │           ✓ No dependencies
  │
  ├─ YES ──▶ Do you have backend resources?
  │            │
  │            ├─ YES ──▶ Backend Service (Option 4)
  │            │           ✓ True push notifications
  │            │           ✓ Works when app closed
  │            │
  │            └─ NO ──▶ Request WebSocket from SDS (Option 2)
  │                       + Use Hybrid Polling as fallback
  │
  └─ MAYBE ──▶ Start with Hybrid Polling
                Contact @steemchiller
                Re-evaluate in 1 month
```

---

## Next Steps

1. [ ] Implement Hybrid Polling service
2. [ ] Create notification UI components
3. [ ] Add transfer detection via transfers_api
4. [ ] Implement local notification storage
5. [ ] Add notification preferences screen
6. [ ] (Optional) Contact @steemchiller about WebSocket
7. [ ] (Future) Evaluate backend service need

---

_Document maintained by Steem Keychain Mobile team_
