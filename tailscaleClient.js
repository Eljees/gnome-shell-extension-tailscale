import Gio from 'gi://Gio';
import GLib from 'gi://GLib';

const SOCKET_PATH = '/var/run/tailscale/tailscaled.sock';

Gio._promisify(Gio.SocketClient.prototype, 'connect_async', 'connect_finish');
Gio._promisify(Gio.OutputStream.prototype, 'write_bytes_async', 'write_bytes_finish');
Gio._promisify(Gio.InputStream.prototype, 'read_bytes_async', 'read_bytes_finish');

export class TailscaleClient {
    constructor() {
        this._cancellable = new Gio.Cancellable();
    }

    /**
     * Send an HTTP request to the tailscaled LocalAPI Unix socket.
     * Uses HTTP/1.0 so the server closes the connection after responding,
     * allowing us to read until EOF without parsing Content-Length or chunks.
     */
    async _request(method, path, body = null) {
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
                // already closed
            }
        }
    }

    _parseResponse(raw) {
        const headerEnd = raw.indexOf('\r\n\r\n');
        if (headerEnd === -1)
            throw new Error('Invalid HTTP response from tailscaled');

        const statusLine = raw.substring(0, raw.indexOf('\r\n'));
        const statusCode = parseInt(statusLine.split(' ')[1]);
        const body = raw.substring(headerEnd + 4);

        if (statusCode >= 400)
            throw new Error(`Tailscale API error ${statusCode}: ${body}`);

        return body.length > 0 ? JSON.parse(body) : null;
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
