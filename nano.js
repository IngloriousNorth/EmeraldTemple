// nano.js (Unified Sovereign PEX Kernel & Decryption Engine)
import { ripemd160 } from '@noble/hashes/ripemd160';
import { bytesToHex } from '@noble/hashes/utils';

const gateWebseed = "https://raw.githubusercontent.com/IngloriousNorth/EmeraldTemple/refs/heads/main/src/Gate.bundle.enc";

console.info("[nano.js KERNEL] Initialized sovereign PEX seed & decryption engine.");

(async function() {
    try {
        console.info('[nano.js] Fetching Gate.bundle.enc...');
        const res = await fetch('./src/Gate.bundle.enc');
        if (!res.ok) throw new Error(`HTTP error! status: ${res.status}`);
        const packageData = await res.json();

        if (packageData.cipherProtocol !== 'AES-GCM') {
            throw new Error('Unsupported cipher protocol');
        }

        const iv = Uint8Array.from(matchHex(packageData.iv));
        const keyBytes = Uint8Array.from(matchHex(packageData.secretKeyMock));
        const authTag = Uint8Array.from(matchHex(packageData.authTag));
        const rawCiphertext = Uint8Array.from(atob(packageData.ciphertext), c => c.charCodeAt(0));

        // 1. Verify RIPEMD-160 integrity hash using raw ciphertext
        const computedHashDigest = ripemd160(rawCiphertext);
        const computedHashHex = bytesToHex(computedHashDigest);

        if (computedHashHex !== packageData.ripemd160Hash) {
            throw new Error(`[SECURITY ALERT] RIPEMD-160 mismatch! Expected ${packageData.ripemd160Hash}, got ${computedHashHex}`);
        }
        console.info('[nano.js KERNEL] RIPEMD-160 integrity verification passed securely.');

        // 2. Initialize or retrieve WebTorrent Client on window scope
        const client = window.client;
        if (!client) {
            throw new Error('[nano.js KERNEL ERROR] window.client is not initialized.');
        }

        // 3. Anchor swarm via magnet URI using the verified deterministic RIPEMD-160 infoHash
        const magnetURI = `magnet:?xt=urn:btih:${computedHashHex}&dn=Gate.bundle.enc`;

        const externalLANFileURL = "https://raw.githubusercontent.com/IngloriousNorth/EmeraldTemple/refs/heads/main/src/Gate.bundle.enc"

        const response = await fetch(externalLANFileURL)

        const buffer = response.arrayBuffer();
        const bufferBytes = new Uint8Array(buffer);

        async function fetchAndCreate(externalLANFileURL, fileName = "Gate.bundle.enc", client = window.client || window.webtorrentClient) {
          if (!client) {
            throw new Error("WebTorrent client not found on window.client or window.webtorrentClient.");
          }
          if (!externalLANFileURL) {
            throw new Error("externalLANURL is required.");
          }

          // 1. Fetch file from external LAN URL into a buffer
          const res = await fetch(externalLANFileURL);
          if (!res.ok) {
            throw new Error(`Failed to fetch LAN file (${res.status} ${res.statusText}) from ${externalLANFileURL}`);
          }
          const buffer = new Uint8Array(await res.arrayBuffer());

          let infoHash;
          // 2. Create .torrent buffer (torrent.torrentFile) from the buffer
          const torrentBuffer = await new Promise((resolve, reject) => {
            const onError = (err) => reject(err);
            client.once("error", onError);

            client.seed(
              buffer,
              {
                name: fileName,
                urlList: [externalLANFileURL],
                dht: false,
                tracker: false,
                announce : [],
                pex: true
              },
              (seededTorrent) => {
                console.log("[SEED]:", seededTorrent.infoHash)
                infoHash = seededTorrent.infoHash;
                client.removeListener("error", onError);
                if (!seededTorrent?.torrentFile) {
                  reject(new Error("WebTorrent did not generate torrent.torrentFile."));
                  return;
                }
                resolve(new Uint8Array(seededTorrent.torrentFile));
              }
            );
          });

          // 3. Add the .torrent buffer with the LAN webseed and PEX enabled
          const existing = client.get(torrentBuffer);
          if (existing) {
            return { torrentBuffer, torrent: existing };
          }

          client.remove(infoHash);
            client.add(
              torrentBuffer,
              {
                urlList: [externalLANFileURL],
                dht: false,
                tracker: false,
                announce : [],
                pex: true
              },
              (torrent) => {
                console.log("[LEECH]", torrent.infoHash);
                client.removeListener("error", onError);
                resolve(torrent);
                torrent.on('wire', (wire, addr) => {
                    console.info(`[IP GRAPH PEX] Connected to peer via ${wire.type} at address: ${addr}`);
                    wire.on('close', () => {
                        console.info(`[IP GRAPH PEX] Peer disconnected: ${addr}`);
                    });
                });
              }
            );
          

          return { torrentBuffer, torrent: addedTorrent };
        }

        fetchAndCreate(externalLANFileURL);

        /*client.add("a81cde6892c91adf0d1afc693b11dcc80973d6b3", {
            name: 'EmeraldTemple Academic Enclave',
            dht: true,
            announce : [],
            pex: true,
            urlList : [externalLANFileURL]
        }, (torrent) => {
            torrent.ripemd160IntegrityHash = computedHashHex;
            console.info(`[nano.js KERNEL] Swarm anchored via magnet: ${torrent.infoHash}`);

            torrent.on('wire', (wire, addr) => {
                console.info(`[IP GRAPH PEX] Connected to peer via ${wire.type} at address: ${addr}`);
                wire.on('close', () => {
                    console.info(`[IP GRAPH PEX] Peer disconnected: ${addr}`);
                });
            });
        });*/

        // 4. Decrypt via browser-native SubtleCrypto
        const encryptedData = new Uint8Array(rawCiphertext.length + authTag.length);
        encryptedData.set(rawCiphertext);
        encryptedData.set(authTag, rawCiphertext.length);

        const cryptoKey = await window.crypto.subtle.importKey(
            'raw',
            keyBytes,
            { name: 'AES-GCM' },
            false,
            ['decrypt']
        );

        const decryptedBuffer = await window.crypto.subtle.decrypt(
            { name: 'AES-GCM', iv: iv, tagLength: 128 },
            cryptoKey,
            encryptedData
        );

        const decryptedCode = new TextDecoder().decode(decryptedBuffer);
        console.info('[nano.js KERNEL SUCCESS] Gate bundle decrypted successfully.');

        // 5. Execute decrypted payload
        const executeCode = new Function(decryptedCode);
        executeCode();
        console.info('[nano.js KERNEL SUCCESS] Static AES-GCM bundle successfully compiled and executed.');

    } catch (err) {
        console.error('[nano.js KERNEL ERROR]:', err);
    }
})();

function matchHex(hexString) {
    return hexString.match(/.{1,2}/g).map(byte => parseInt(byte, 16));
}