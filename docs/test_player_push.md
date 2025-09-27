# Player Push Feature Test

## Overview

This feature implements player pushing using Manhattan distance calculations. When a player tries to move to a position occupied by another player, the system will attempt to push the blocking player to an adjacent position.

## How it works

### Client Side (MovementController.js)

1. **Movement Detection**: When a player moves, the system checks if the target position is occupied by another player
2. **Push Position Calculation**: Uses `findBestPushPosition()` to find the best position to push the blocking player using Manhattan distance
3. **Push Movement**: Sends a `PLAYER_PUSH` message to the server with both players' new positions

### Server Side (SocketHandlers.js & GameRoom.js)

1. **Push Validation**: Validates that both target positions are valid (not walls, within bounds)
2. **Position Update**: Updates both players' positions simultaneously
3. **Broadcast**: Sends `PLAYER_PUSH` message to all clients in the room

## Key Methods Added

### MovementController.js

- `getPlayerAtPosition(x, y, state)`: Check if there's a player at given position
- `getManhattanDistance(x1, y1, x2, y2)`: Calculate Manhattan distance between two points
- `findBestPushPosition(blockedPlayer, pushDirection, state)`: Find best position to push player
- `isPositionValid(x, y, state)`: Check if position is valid for movement
- `sendPushMovementToServer()`: Send push movement data to server
- `handlePlayerPushFromServer()`: Handle push movements from server

### GameRoom.js

- `updatePlayerPosition(playerId, newX, newY, facing)`: Update player position and facing
- `getPlayerAtPosition(x, y)`: Get player at specific position

### SocketHandlers.js

- `handlePlayerPush(socket, data)`: Handle push movement from client

## Example Scenario

```
Before: [P1] [P2] [ ] [ ]
P1 moves right ->
After:  [ ] [P1] [P2] [ ]
```

## Features

- Uses Manhattan distance to find optimal push positions
- Only pushes if there's a valid adjacent position
- Prevents pushing into walls or other players
- Updates both players' positions simultaneously
- Maintains smooth animations for both players

## Testing

1. Start the game with multiple players
2. Position players adjacent to each other
3. Try moving one player into another
4. Verify that the blocking player gets pushed to an adjacent empty space
5. If no valid push position exists, the move should be blocked
