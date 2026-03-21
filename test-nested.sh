#!/bin/sh -e
# Launch a nested GNOME Shell session for extension testing.
# Requires: sudo dnf install mutter-devkit

EXTENSION_UUID="tailscale-manager@jaydoubleu.github.io"
SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"

# Create isolated XDG environment so we can pre-enable the extension
XDG_HOME=$(mktemp -d "/tmp/tailscale-ext-test.XXXXXX")
trap 'rm -rf "$XDG_HOME"' EXIT

export XDG_DATA_HOME="$XDG_HOME/data"
export XDG_CONFIG_HOME="$XDG_HOME/config"
export XDG_CACHE_HOME="$XDG_HOME/cache"
export GSETTINGS_BACKEND=keyfile

# Symlink extension source into the isolated data dir
EXTENSION_DIR="$XDG_DATA_HOME/gnome-shell/extensions/$EXTENSION_UUID"
mkdir -p "$(dirname "$EXTENSION_DIR")"
ln -sfn "$SCRIPT_DIR" "$EXTENSION_DIR"
echo "Linked $SCRIPT_DIR -> $EXTENSION_DIR"

# Pre-enable the extension via gsettings keyfile
SETTINGS_DIR="$XDG_CONFIG_HOME/glib-2.0/settings"
mkdir -p "$SETTINGS_DIR"
cat > "$SETTINGS_DIR/keyfile" <<EOF
[org/gnome/shell]
enabled-extensions=['${EXTENSION_UUID}']
EOF

# Launch nested session
export G_MESSAGES_DEBUG="Tailscale"
export SHELL_DEBUG=all
echo "Starting nested GNOME Shell session (extension auto-enabled)..."
dbus-run-session gnome-shell --devkit --wayland
