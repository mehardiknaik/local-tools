/**
 * Minimal MQTT 3.1.1 client over WebSocket: connect, subscribe and publish at
 * QoS 0. Used only to exchange encrypted WebRTC connection setup messages
 * through a public broker; file data never goes through it.
 */

/** Public brokers with WebSocket (TLS) endpoints, tried in order. */
export const MQTT_BROKERS = [
  'wss://broker.emqx.io:8084/mqtt',
  'wss://broker.hivemq.com:8884/mqtt',
  'wss://test.mosquitto.org:8081/mqtt'
];

const KEEP_ALIVE_S = 30;
const CONNECT_TIMEOUT_MS = 6000;

const enc = new TextEncoder();
const dec = new TextDecoder();

const CONNECT = 0x10;
const CONNACK = 0x20;
const PUBLISH = 0x30;
const SUBSCRIBE = 0x82;
const PINGREQ = 0xc0;
const DISCONNECT = 0xe0;

function varLength(n: number): number[] {
  const out: number[] = [];
  do {
    let byte = n % 128;
    n = Math.floor(n / 128);
    if (n > 0) byte |= 0x80;
    out.push(byte);
  } while (n > 0);
  return out;
}

const str = (s: string) => {
  const bytes = enc.encode(s);
  return [bytes.length >> 8, bytes.length & 0xff, ...bytes];
};

const packet = (header: number, body: number[]) =>
  new Uint8Array([header, ...varLength(body.length), ...body]);

export interface MqttClient {
  subscribe: (topic: string) => void;
  publish: (topic: string, payload: string) => void;
  close: () => void;
}

/** Connect to one broker. Rejects if it doesn't accept the connection in time. */
function connectTo(
  url: string,
  onMessage: (topic: string, payload: string) => void,
  onClose: () => void
): Promise<MqttClient> {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(url, 'mqtt');
    ws.binaryType = 'arraybuffer';
    let buffer = new Uint8Array(0);
    let ready = false;
    let packetId = 1;
    let ping: ReturnType<typeof setInterval> | undefined;

    const send = (data: Uint8Array) => {
      if (ws.readyState === WebSocket.OPEN) ws.send(data as Uint8Array<ArrayBuffer>);
    };

    const fail = (reason: string) => {
      clearTimeout(timer);
      if (!ready) reject(new Error(reason));
      try {
        ws.close();
      } catch {
        // Already closed.
      }
    };
    const timer = setTimeout(() => fail(`No answer from ${url}`), CONNECT_TIMEOUT_MS);

    ws.addEventListener('open', () => {
      const clientId = `lt-${Math.random().toString(36).slice(2, 12)}`;
      send(
        packet(CONNECT, [
          ...str('MQTT'),
          4, // protocol level 3.1.1
          0x02, // clean session
          KEEP_ALIVE_S >> 8,
          KEEP_ALIVE_S & 0xff,
          ...str(clientId)
        ])
      );
    });

    ws.addEventListener('error', () => fail(`Couldn't reach ${url}`));
    ws.addEventListener('close', () => {
      clearInterval(ping);
      clearTimeout(timer);
      if (ready) onClose();
      else reject(new Error(`${url} closed the connection`));
    });

    ws.addEventListener('message', (e: MessageEvent<ArrayBuffer>) => {
      const incoming = new Uint8Array(e.data);
      const merged = new Uint8Array(buffer.length + incoming.length);
      merged.set(buffer);
      merged.set(incoming, buffer.length);
      buffer = merged;

      // Read every complete packet in the buffer.
      for (;;) {
        if (buffer.length < 2) return;
        let length = 0;
        let multiplier = 1;
        let i = 1;
        let byte: number;
        do {
          if (i >= buffer.length) return;
          byte = buffer[i++];
          length += (byte & 0x7f) * multiplier;
          multiplier *= 128;
        } while (byte & 0x80);
        if (buffer.length < i + length) return;
        const header = buffer[0];
        const type = header & 0xf0;
        const body = buffer.subarray(i, i + length);
        buffer = buffer.slice(i + length);

        if (type === CONNACK) {
          if (body[1] !== 0) return fail(`${url} refused the connection`);
          ready = true;
          clearTimeout(timer);
          ping = setInterval(() => send(new Uint8Array([PINGREQ, 0])), (KEEP_ALIVE_S * 1000) / 2);
          resolve({
            subscribe: (topic) => {
              packetId = (packetId % 65535) + 1;
              const id = packetId;
              send(packet(SUBSCRIBE, [id >> 8, id & 0xff, ...str(topic), 0]));
            },
            publish: (topic, payload) =>
              send(packet(PUBLISH, [...str(topic), ...enc.encode(payload)])),
            close: () => {
              ready = false;
              clearInterval(ping);
              send(new Uint8Array([DISCONNECT, 0]));
              ws.close();
            }
          });
        } else if (type === PUBLISH) {
          const topicLength = (body[0] << 8) | body[1];
          const topic = dec.decode(body.subarray(2, 2 + topicLength));
          // QoS 1 and 2 messages carry a 2-byte packet id after the topic.
          const idBytes = (header >> 1) & 3 ? 2 : 0;
          onMessage(topic, dec.decode(body.subarray(2 + topicLength + idBytes)));
        }
      }
    });
  });
}

/** Connect to the first broker that answers. */
export async function connectMqtt(
  onMessage: (topic: string, payload: string) => void,
  onClose: () => void,
  brokers = MQTT_BROKERS
): Promise<MqttClient> {
  let lastError: unknown;
  for (const url of brokers) {
    try {
      return await connectTo(url, onMessage, onClose);
    } catch (e) {
      lastError = e;
    }
  }
  throw lastError instanceof Error ? lastError : new Error("Couldn't reach a signalling server.");
}
