# 🧪 Player Push Movement Testing Guide

## Test Map Configuration

The server is now configured with `testMode = true` which creates an empty map perfect for testing player pushing mechanics.

## Test Map Layout

```
W W W W W W W W W W W W W W W
W . . . . . . . . . . . . . W
W . . . . . . . . . . . . . W
W . . . . . . . . . . . . . W
W . . . . . . . . . . . . . W
W . . . . . . . . . . . . . W
W . . . . . . . . . . . . . W
W . . . . . . . . . . . . . W
W . . . . . . . . . . . . . W
W . . . . . . . . . . . . . W
W . . . . . . . . . . . . . W
W . . . . . . . . . . . . . W
W W W W W W W W W W W W W W W
```

- `W` = Border walls (to keep players in bounds)
- `.` = Empty spaces (players can move freely)

## Player Starting Positions

- Player 1: Position (1,1) - Top-left corner
- Player 2: Position (13,1) - Top-right corner
- Player 3: Position (1,11) - Bottom-left corner
- Player 4: Position (13,11) - Bottom-right corner

## Testing Scenarios

### 1. Basic Push Test

1. Join a game with at least 2 players
2. Move one player next to another
3. Try to move into the other player's position
4. **Expected**: The blocking player should be pushed to an adjacent empty space

### 2. Push Direction Test

Test all 4 directions:

- **Right Push**: `P1 P2 [ ]` → `[ ] P1 P2`
- **Left Push**: `[ ] P2 P1` → `P2 P1 [ ]`
- **Down Push**:
  ```
  P1    [ ]
  P2 → P1
       P2
  ```
- **Up Push**:
  ```
  P2    P2
  P1 → P1
       [ ]
  ```

### 3. Wall Blocking Test

1. Move a player close to a border wall
2. Try to push them against the wall
3. **Expected**: Push should fail, no movement occurs

### 4. Manhattan Distance Test

1. Position players in complex scenarios
2. Block direct push paths
3. **Expected**: System should find the closest valid position using Manhattan distance

### 5. Multiple Player Test

1. Test with 3-4 players
2. Create player chains and try pushing
3. **Expected**: Only the direct blocking player should move

## How to Switch Back to Normal Mode

To return to normal Bomberman gameplay with walls and blocks:

1. Open `server/GameRoom.js`
2. Change `this.testMode = true;` to `this.testMode = false;`
3. Restart the server

## Controls for Testing

- **WASD** or **Arrow Keys** for movement
- **T** key to toggle chat
- **ESC** key to close chat

## Console Debugging

Watch the server console for detailed logs:

- `🎮 MOVEMENT: Processing push movement`
- `✅ SERVER: Push movement completed`
- `🚫 SERVER: Invalid push positions`

## Expected Behavior

- ✅ Players should push each other smoothly
- ✅ Animations should work for both players
- ✅ No movement into walls
- ✅ Manhattan distance pathfinding for optimal push positions
- ✅ Server validation of all movements

Happy testing! 🎮
