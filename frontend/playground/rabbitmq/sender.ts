// Publishes fake scan requests.
//
//   bun playground/rabbitmq/sender.ts          # 3 messages
//   bun playground/rabbitmq/sender.ts 20       # 20 messages
import type { ConfirmChannel } from 'amqplib';
import { EXCHANGE, declareTopology, openConnection, routingKey, type Runtime } from './topology';

const count = Number(process.argv[2] ?? 3);

// A *confirm* channel makes the broker acknowledge each publish. On a plain
// channel, publish() is fire-and-forget: it returns true even if the broker
// never got the message. This is one of the three things you need to not lose
// messages (the others: durable queue, persistent message).
const publish = (ch: ConfirmChannel, key: string, body: unknown) =>
    new Promise<void>((resolve, reject) => {
        ch.publish(
            EXCHANGE,
            key,
            Buffer.from(JSON.stringify(body)),
            {
                persistent: true, // write to disk, so a broker restart keeps it
                mandatory: true, // tell us if no queue is bound to this key
                contentType: 'application/json',
            },
            (err) => (err ? reject(err) : resolve()),
        );
    });

const main = async () => {
    const conn = await openConnection();
    const ch = await conn.createConfirmChannel();
    await declareTopology(ch);

    // With mandatory: true, a message nothing is bound to comes back here
    // instead of being silently dropped. Try it: change a routing key below.
    ch.on('return', (msg) => console.error(`[UNROUTABLE] key=${msg.fields.routingKey}`));

    for (let i = 1; i <= count; i++) {
        // every third one goes to the browser fleet, to show topic routing
        const runtime: Runtime = i % 3 === 0 ? 'browser' : 'http';
        const slug = runtime === 'browser' ? 'axe-a11y' : 'security-headers';
        const key = routingKey(runtime, slug);

        // the message carries an id, not a payload: real state lives in Postgres
        const body = { scanId: crypto.randomUUID(), n: i };

        await publish(ch, key, body);
        console.log(`sent  n=${i}  key=${key}`);
    }

    await ch.close();
    await conn.close();
};

await main();
