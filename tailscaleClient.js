import Gio from 'gi://Gio';
import GLib from 'gi://GLib';

const SOCKET_PATH = '/var/run/tailscale/tailscaled.sock';
const MAX_RESPONSE_SIZE = 10 * 1024 * 1024; // 10 MB

Gio._promisify(Gio.SocketClient.prototype, 'connect_async', 'connect_finish');
Gio._promisify(Gio.OutputStream.prototype, 'write_bytes_async', 'write_bytes_finish');
Gio._promisify(Gio.InputStream.prototype, 'read_bytes_async', 'read_bytes_finish');

export class TailscaleClient {
    constructor() {
        this._cancellable = new Gio.Cancellable();
    }

    async _request(method, path, body = null) {
        if (/[\r\n]/.test(method) || /[\r\n]/.test(path))
            throw new Error('Invalid characters in HTTP method or path');

        const client = new Gio.SocketClient();
        const addr = Gio.UnixSocketAddress.new(SOCKET_PATH);
        const conn = await client.connect_async(addr, this._cancellable);

        try {
            let request = `${method} ${path} HTTP/1.0\r\nHost: local-tailscaled.sock\r\n`;
            if (body !== null) {
                const payload = JSON.stringify(body);
                const payloadBytes = new TextEncoder().encode(payload);
                request += `Content-Type: application/json\r\nContent-Length: ${payloadBytes.length}\r\n\r\n${payload}`;
            } else {
                request += '\r\n';
            }

            const out = conn.get_output_stream();
            const requestBytes = new GLib.Bytes(new TextEncoder().encode(request));
            await out.write_bytes_async(requestBytes, GLib.PRIORITY_DEFAULT, this._cancellable);

            const inStream = conn.get_input_stream();
            const chunks = [];
            let totalSize = 0;

            for (;;) {
                const chunk = await inStream.read_bytes_async(
                    8192, GLib.PRIORITY_DEFAULT, this._cancellable);
                if (chunk.get_size() === 0)
                    break;
                chunks.push(chunk.get_data());
                totalSize += chunk.get_size();
                if (totalSize > MAX_RESPONSE_SIZE)
                    throw new Error('Tailscale API response too large');
            }

            const responseBytes = new Uint8Array(totalSize);
            let offset = 0;
            for (const chunk of chunks) {
                responseBytes.set(chunk, offset);
                offset += chunk.length;
            }

            return this._parseResponse(new TextDecoder().decode(responseBytes));
        } finally {
            try {
                conn.close(null);
            } catch (_e) {
                // ignored
            }
        }
    }

    _parseResponse(raw) {
        const headerEnd = raw.indexOf('\r\n\r\n');
        if (headerEnd === -1)
            throw new Error('Invalid HTTP response from tailscaled');

        const statusLine = raw.substring(0, raw.indexOf('\r\n'));
        const statusCode = parseInt(statusLine.split(' ')[1]);
        if (isNaN(statusCode))
            throw new Error(`Malformed HTTP status line: ${statusLine}`);

        const body = raw.substring(headerEnd + 4);

        if (statusCode >= 400)
            throw new Error(`Tailscale API error ${statusCode}: ${body}`);

        if (body.length === 0)
            return null;

        try {
            return JSON.parse(body);
        } catch (_e) {
            throw new Error(
                `Failed to parse tailscaled response: ${body.substring(0, 200)}`);
        }
    }

    async getStatus() {
        return this._request('GET', '/localapi/v0/status');
    }

    async getPrefs() {
        return this._request('GET', '/localapi/v0/prefs');
    }

    async connect() {
        return this._request('PATCH', '/localapi/v0/prefs', {
            WantRunning: true,
            WantRunningSet: true,
        });
    }

    async disconnect() {
        return this._request('PATCH', '/localapi/v0/prefs', {
            WantRunning: false,
            WantRunningSet: true,
        });
    }

    async setPref(key, value) {
        return this._request('PATCH', '/localapi/v0/prefs', {
            [key]: value,
            [`${key}Set`]: true,
        });
    }

    async setExitNode(nodeId) {
        return this._request('PATCH', '/localapi/v0/prefs', {
            ExitNodeID: nodeId,
            ExitNodeIDSet: true,
        });
    }

    async clearExitNode() {
        return this.setExitNode('');
    }

    destroy() {
        this._cancellable.cancel();
    }
}
