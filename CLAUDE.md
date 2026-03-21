# Tailscale GNOME Shell Extension

## Overview

GNOME Shell extension for managing Tailscale VPN. Targets GNOME 50 (GJS 1.88).

- UUID: `tailscale@jaydoubleu`
- Uses ESM modules (GNOME 45+ style)
- Communicates via tailscaled LocalAPI Unix socket (`/var/run/tailscale/tailscaled.sock`)
- No CLI subprocess spawning; direct HTTP-over-Unix-socket

## Architecture

- `extension.js` -- Entry point. QuickSettings SystemIndicator + QuickMenuToggle
- `tailscaleClient.js` -- Async HTTP client for the tailscaled LocalAPI socket
- `pinnedNodes.js` -- Persisted pin state for exit nodes/countries (`~/.config/tailscale-gnome/pinned.json`)
- `metadata.json` -- Extension metadata
- `stylesheet.css` -- Pin button styles

## LocalAPI Endpoints Used

- `GET /localapi/v0/status` -- Full status (state, self, peers, exit nodes)
- `GET /localapi/v0/prefs` -- Current preferences (all toggleable settings)
- `PATCH /localapi/v0/prefs` -- Update preferences (connect/disconnect, exit node, settings)
  - Uses MaskedPrefs format: `{"FieldName": value, "FieldNameSet": true}`

## Toggle Settings

These prefs are exposed as switches in the QuickMenuToggle dropdown:
- `CorpDNS` -- Accept DNS configuration from admin panel
- `RouteAll` -- Accept routes advertised by other nodes
- `ExitNodeAllowLANAccess` -- Allow LAN access when using exit node
- `ShieldsUp` -- Block all incoming connections
- `RunSSH` -- Run Tailscale SSH server
- `RunWebClient` -- Expose web management UI

## Exit Node UI

Exit nodes are split into three sections in the submenu:
1. **Pinned** -- individually pinned nodes + pinned countries (persisted in `~/.config/tailscale-gnome/pinned.json`)
2. **Your Nodes** -- unpinned peers with the same UserID as Self (with star pin buttons)
3. **External** -- unpinned peers with different UserID (grouped by country via `peer.Location.Country`)

Countries use drill-down navigation (no nested PopupSubMenuMenuItem, which crashes
due to `_setOpenedSubMenu` closing the parent). Country drill-down views have a
`PopupSwitchMenuItem` "Pin Country" toggle. Individual nodes use an `St.Button`
with `starred-symbolic`/`non-starred-symbolic` icons.
The exit node submenu has an inline `max-height` style (via `EXIT_NODE_MAX_HEIGHT`)
and overrides `_needsScrollbar` to force `AUTOMATIC` scroll policy.

## Notifications

Uses `MessageTray.Source` + `MessageTray.Notification` (GNOME 45+ API).
Notifications fire on: connect/disconnect, setting toggle changes, exit node changes.

## GNOME Shell Extension Rules

- Never import Gtk/Gdk/Adw in extension.js (only in prefs.js)
- All GObject subclasses must use `GObject.registerClass()`
- Everything created in `enable()` must be destroyed in `disable()`
- All I/O must be async to avoid blocking the main loop
- Use `console.error('[Tailscale]', ...)` for logging

## Testing

```bash
sudo dnf install mutter-devkit   # one-time setup
./test-nested.sh                 # launches nested GNOME Shell
```
