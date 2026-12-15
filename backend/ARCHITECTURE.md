# GuardianShield — Backend Architecture & API Wiring Matrix

## 1. Real-Time Pipeline & Database Models
- **MongoDB Models (`/backend/models/`)**:
  1. `ParentUser` (`googleId`, `email`, `name`, `avatarUrl`, `passwordHash`, `fcmTokens`, `refreshTokenHash`)
  2. `ChildGroup` (`parentId`, `name`, `masterPairingCode`, `keywordDictionary`, `blockedDomains`)
  3. `ChildDevice` (`parentId`, `groupId`, `deviceId`, `status`, `batteryPercent`, `isCharging`, `networkType`, `activeApp`, `isLocked`, `ringingAlarm`, `parentPinHash`, `lastLocation`, `tamperStatus`)
  4. `LocationLog` (`parentId`, `deviceId`, `lat`, `lng`, `accuracy`, `speed`, `batteryPercent`, `isCharging`, `zoneStatus`, `timestamp`)
  5. `NotificationAlert` (`parentId`, `deviceId`, `sourceType`, `appName`, `category`, `severity`, `matchedKeyword`, `snippet`, `acknowledged`, `timestamp`)
  6. `AppUsageLog` (`parentId`, `deviceId`, `packageName`, `appName`, `blocked`, `dailyLimitMinutes`, `usedMinutesToday`, `dateKey`)
  7. `GeofenceRule` (`parentId`, `groupId`, `deviceIds`, `name`, `zoneType`, `center`, `radiusMeters`)

- **Real-Time Socket.io Pipeline (`/backend/sockets/index.js`)**:
  - `telemetry:update` (Child -> Server): Verifies Child JWT, inserts `LocationLog`, updates `ChildDevice` (`batteryPercent`, `isCharging`, `networkType`, `activeApp`, `lastLocation`), evaluates `GeofenceRule` breaches (`NotificationAlert` + FCM), and emits `telemetry:broadcast` to `parent_<parentId>`.
  - `parent:command` & `POST /api/devices/:deviceId/commands`: Emits `device:lock`, `device:ring`, or `app:block` to `child_<deviceId>` with `.timeout(8000).emitWithAck(...)`, persisting confirmed state to MongoDB only after the Child device returns `ACK`.

## 2. Parent UI Action -> REST Endpoint -> MongoDB Query Wiring
- **Google Sign-In**: `POST /api/auth/google` -> `ParentUser.findOne` / `ParentUser.create` + `verifyIdToken`
- **Fleet Grid/Table & Search**: `GET /api/fleet?search=&filter=&groupId=&page=` -> `ChildDevice.find` + `ChildDevice.aggregate`
- **Single Child Profile**: `GET /api/fleet/:deviceId` -> `ChildDevice.findOne` + `AppUsageLog.find` + `NotificationAlert.find` + `GeofenceRule.find`
- **Lock Device / Ring Alarm (ACK)**: `POST /api/devices/:deviceId/commands` -> Socket `emitWithAck` -> `ChildDevice.save()`
- **Block App / Screen Time Limit**: `PUT /api/devices/:deviceId/apps/:packageName` -> `AppUsageLog.findOneAndUpdate` + Socket `app:block` ACK
- **Create/Edit/Delete Safe Zone**: `POST /api/geofences`, `PUT /api/geofences/:id`, `DELETE /api/geofences/:id` -> `GeofenceRule`
- **Safety Alert Feed & Acknowledge**: `GET /api/alerts`, `PATCH /api/alerts/:alertId/ack` -> `NotificationAlert.findOneAndUpdate` + `ChildDevice.updateOne`
- **Route History Playback**: `GET /api/alerts/locations/:deviceId?cursor=` -> `LocationLog.find`
- **Bulk Group Policy Apply**: `POST /api/policies/bulk-apply` -> `ChildDevice.updateMany` + `AppUsageLog.bulkWrite` + `group_<groupId>` broadcast
