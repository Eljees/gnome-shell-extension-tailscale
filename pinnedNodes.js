import GLib from 'gi://GLib';

const PINNED_FILE = GLib.build_filenamev([
    GLib.get_user_config_dir(), 'tailscale-gnome', 'pinned.json',
]);

export class PinnedNodes {
    constructor() {
        this._nodes = new Set();
        this._countries = new Set();
        this._load();
    }

    _load() {
        try {
            const [ok, contents] = GLib.file_get_contents(PINNED_FILE);
            if (ok) {
                const data = JSON.parse(new TextDecoder().decode(contents));
                this._nodes = new Set(data.nodes ?? []);
                this._countries = new Set(data.countries ?? []);
            }
        } catch (e) {
            if (!e.matches?.(GLib.FileError, GLib.FileError.NOENT))
                console.error('[Tailscale] Failed to load pinned nodes:', e);
        }
    }

    _save() {
        try {
            const dir = GLib.path_get_dirname(PINNED_FILE);
            GLib.mkdir_with_parents(dir, 0o700);
            const data = JSON.stringify({
                nodes: [...this._nodes],
                countries: [...this._countries],
            }, null, 2);
            GLib.file_set_contents(PINNED_FILE, data);
        } catch (e) {
            console.error('[Tailscale] Failed to save pinned nodes:', e);
        }
    }

    isNodePinned(nodeId) {
        return this._nodes.has(nodeId);
    }

    isCountryPinned(country) {
        return this._countries.has(country);
    }

    toggleNode(nodeId) {
        if (this._nodes.has(nodeId))
            this._nodes.delete(nodeId);
        else
            this._nodes.add(nodeId);
        this._save();
        return this._nodes.has(nodeId);
    }

    toggleCountry(country) {
        if (this._countries.has(country))
            this._countries.delete(country);
        else
            this._countries.add(country);
        this._save();
        return this._countries.has(country);
    }
}
