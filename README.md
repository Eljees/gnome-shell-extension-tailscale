# Tailscale GNOME Shell Extension

Manage Tailscale VPN from the GNOME quick settings panel.

## Features

- Quick toggle to connect/disconnect Tailscale
- Panel indicator when connected (shows VPN icon)
- Displays your Tailscale IP address
- Exit node selection with drill-down country navigation
- Pin favorite exit nodes and countries for quick access
- Toggle settings: Accept DNS, Accept Routes, Shields Up, SSH Server, and more
- Desktop notifications for state changes
- Direct link to the Tailscale admin console

## Prerequisites

1. **Tailscale** must be installed and `tailscaled` running
2. **Set your user as the operator** (avoids needing root for all operations):

```bash
sudo tailscale set --operator=$USER
```

3. **GNOME Shell 50** (Fedora 44+)

## Installation

Clone the repository and symlink into the GNOME Shell extensions directory:

```bash
git clone https://github.com/JayDoubleu/gnome-shell-extension-tailscale.git
cd gnome-shell-extension-tailscale
ln -s "$(pwd)" ~/.local/share/gnome-shell/extensions/tailscale@jaydoubleu
```

Then restart GNOME Shell (log out and back in on Wayland) and enable the extension:

```bash
gnome-extensions enable tailscale@jaydoubleu
```

## How it works

The extension communicates with `tailscaled` via the LocalAPI Unix socket at
`/var/run/tailscale/tailscaled.sock`. This is the same interface the `tailscale`
CLI uses internally. With `--operator=$USER` set, the socket is accessible
without root privileges.

## Development

### Testing with a nested Wayland session

Install the devkit package:

```bash
sudo dnf install mutter-devkit
```

Run the test script:

```bash
./test-nested.sh
```

This symlinks the extension source and launches a nested GNOME Shell session
with the extension pre-enabled. After code changes, close the nested window
and re-run the script.

### Debugging

View extension logs (from the nested session or journald):

```bash
journalctl -f /usr/bin/gnome-shell | grep -i tailscale
```

## License

GPL-2.0-or-later
