# Bomberman-DOM Project Structure

## Recommended Folder Structure

## Technology Stack

### Frontend

- **Framework**: Custom framework (from mini-framework project)
- **WebSockets**: Native WebSocket API
- **Performance**: requestAnimationFrame for 60fps
- **Styling**: Pure CSS (no external frameworks)

### Backend

- **Runtime**: Node.js
- **WebSockets**: ws library
- **Server**: Express.js (for static files)
- **Database**: In-memory (for simplicity) or Redis for persistence

### Development Tools

- **Package Manager**: npm
- **Testing**: Jest
- **Linting**: ESLint
- **Version Control**: Git

## Key Components

### Client-Side

1. **Game Engine**: Core game loop and rendering
2. **Player System**: Movement, actions, collision detection
3. **Bomb System**: Placement, timing, explosions
4. **Map System**: Static walls, destructible blocks, spawn points
5. **PowerUp System**: Collection and effects
6. **UI System**: Lobby, game interface, chat
7. **Network Layer**: WebSocket communication with server

### Server-Side

1. **Room Management**: Player lobbies and game sessions
2. **Game State**: Authoritative game state management
3. **Message Routing**: Handle client messages
4. **Game Logic**: Server-side validation and physics
5. **Chat System**: Message broadcasting

### Shared

1. **Constants**: Game configuration values
2. **Types**: Data structures for game objects
3. **Validation**: Input validation utilities

Client Side:
├── src/game/ # Core game logic
│ ├── Game.js # Main game controller
│ ├── Player.js # Player entity
│ ├── Bomb.js # Bomb mechanics
│ ├── Map.js # Map generation
│ └── PowerUp.js # PowerUp system
├── src/ui/ # UI components
└── src/ws/ # WebSocket client
Server Side:
├── server/game/ # Server game logic
└── server/socket/ # WebSocket handling

## Data Flow

1. User Input → Game Controller → State Update → UI Re-render
2. Local State → WebSocket → Server → Broadcast to all clients
3. Server State → Client State → UI Update
