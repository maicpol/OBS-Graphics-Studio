# Manual OBS Integration Testing Checklist

*Note: Real OBS Studio integration could not be executed in the headless build sandbox. Complete this checklist on your Windows broadcast PC before going live.*

- [ ] OBS Studio 28+ WebSocket server enabled on port `4455`.
- [ ] Controller connects using the real OBS password and displays **Connected (OBS x.x.x)**.
- [ ] Scenes list matches OBS Studio exactly.
- [ ] Clicking **Add /output Browser Source** creates/updates a transparent `1920×1080` Browser Source pointing to `http://localhost:3000/output`.
- [ ] Editing a lower third in the Graphics Editor does **not** change the live OBS Browser Source until **TAKE LIVE** / **SHOW** is clicked.
- [ ] Clicking **SHOW** plays the configured Entrance animation, then starts the Show/Emphasis animation (e.g., Light Sweep or Breathing).
- [ ] Clicking **HIDE** plays the configured Exit animation completely before the graphic disappears from OBS.
- [ ] Rapidly clicking **SHOW / HIDE / SHOW** leaves the graphic visible cleanly with no flicker or stuck hidden state.
- [ ] Disconnecting or restarting OBS Studio triggers exponential backoff reconnection **without** interrupting the active Program output state.
- [ ] Binding a PowerPoint **Window Capture** source to an **OBS Frame** and clicking **Sync Transform** aligns and toggles the live PowerPoint source inside OBS.
- [ ] Refreshing the OBS Browser Source re-syncs the currently live graphic deterministically from the server.
