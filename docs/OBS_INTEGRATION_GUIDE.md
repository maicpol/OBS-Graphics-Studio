# OBS Studio Integration Guide

## 1. Enable WebSocket Server in OBS Studio
1. Open **OBS Studio** (v28 or newer).
2. Go to **Tools → WebSocket Server Settings**.
3. Check **Enable WebSocket server**.
4. Keep the default port `4455` (or match it in OBS Graphics Studio).
5. Copy the **Server Password** (never share it publicly).

## 2. Add the Transparent Browser Source
1. In OBS Studio, select your Worship/Livestream scene.
2. Under **Sources**, click **+** → **Browser**.
3. Name it `OBS Graphics Studio Output`.
4. Set:
   - **URL:** `http://localhost:3000/output`
   - **Width:** `1920` (or match your configured resolution: `1280×720`, `2560×1440`, `3840×2160`)
   - **Height:** `1080`
   - **Custom CSS:** leave default or use `body { background-color: rgba(0, 0, 0, 0); margin: 0 auto; overflow: hidden; }`
   - Keep **Shutdown source when not visible** unchecked so animations stay warm and instant.
5. Click **OK**.

*Tip:* Once connected via WebSocket, you can also click **Add /output Browser Source** directly inside **OBS Connection** in the app.

## 3. Live Presentation Capture (PowerPoint / Display Capture)
Because web browsers cannot silently capture arbitrary desktop windows, OBS Graphics Studio uses real **OBS Window Capture** or **Display Capture** sources:

1. In OBS Studio, add a **Window Capture** source targeting your PowerPoint Slide Show window (or a **Display Capture** source targeting your second monitor).
2. Place that source **below** `OBS Graphics Studio Output` in the OBS Sources list so lower thirds and logos render on top.
3. In OBS Graphics Studio, open **Graphics Editor** and click **OBS Frame**.
4. Open **OBS Connection**, select your OBS Scene and the PowerPoint Window/Display source, then click **Sync Transform**.
5. When you trigger **SHOW** or **HIDE** on the Presentation Frame, the app synchronizes the OBS source's position, size, crop, and visibility via OBS WebSocket.

### Important Difference Between Editor Preview and OBS Output
- In the **Graphics Editor** and **Preview Monitor**, the Presentation Frame shows a clean placeholder card displaying the bound OBS source name.
- On the live **`/output`** transparent Browser Source, the frame interior is transparent so the real live PowerPoint slideshow (including animations, transitions, and embedded videos) shines cleanly through from OBS underneath.
