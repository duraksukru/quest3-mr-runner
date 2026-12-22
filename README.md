# Santa's Tabletop MR (Meta Quest 3)

A cozy, snowy Christmas **tabletop mixed reality** runner built with **WebXR + Three.js** for Meta Quest 3.

## Features
- **Board-Game Scale**: Plays like a living miniature wooden board game sitting right on your table with falling snow and clipping edges.
- **Hand-Locked Controls**: Santa runs automatically—move your hand left/right to steer smoothly across the 3 lanes and lift your hand up to jump.
- **Reliable MR Game Over & Restart**: Shows a crisp **3D floating Game Over board** right above the tabletop diorama. Poke the **PLAY AGAIN** button, pinch, or raise your hand to restart instantly.
- **Snowy Holiday World**: Snow-capped low-poly cottages, decorated pine trees, reindeer with glowing red noses, candy-cane barriers, Santa's sleigh, and collectible wrapped gifts.
- **Background Music**: Built-in Web Audio **Jingle Bells** music-box loop with `Music: ON / OFF` toggle.

## Play on Meta Quest 3
Open the live HTTPS page in **Meta Quest Browser**:
- `https://duraksukru.github.io/quest3-mr-runner/`

Make sure **Hand Tracking** is enabled in Quest settings (`Settings → Movement Tracking → Hand and Body Tracking`), then tap **Play in MR (Quest 3)**.

## Local Preview
```bash
python3 -m http.server 8080
```
Use `←` / `→` (or `A` / `D`) to steer and `Space` / `↑` to jump.
